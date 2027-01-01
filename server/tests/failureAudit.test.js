import assert from 'node:assert/strict';
import http from 'node:http';
import { describe, it } from 'node:test';
import { createApp } from '../src/app.js';
import { analyzeWithGemini } from '../src/services/geminiService.js';
import { generateBriefWithGemini } from '../src/services/briefService.js';
import { updateBriefWithGemini } from '../src/services/briefUpdateService.js';
import { redactSecret } from '../src/utils/geminiRetry.js';

function startTestServer(app) {
  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

function closeTestServer(server) {
  return new Promise((resolve) => server.close(resolve));
}

const SAMPLE_REQUEST =
  'I need a clothing website with product listings, a shopping cart, and a contact page.';

const VALID_ANALYZE_JSON = JSON.stringify({
  projectOverview: 'Clothing website with listings, cart, and contact page.',
  requirements: [
    {
      id: '1',
      title: 'Shopping cart',
      description: 'Customers can add items to a cart.',
      status: 'CONFIRMED',
      evidence: 'shopping cart',
      reason: 'Explicitly stated.',
      category: 'feature',
    },
  ],
  vagueTerms: [],
  missingDecisions: ['Budget'],
  overallSummary: 'Core features stated; budget unstated.',
});

const SAMPLE_BRIEF_PAYLOAD = {
  requestText: SAMPLE_REQUEST,
  analysis: {
    projectOverview: 'Clothing site.',
    requirements: [
      {
        id: '1',
        title: 'Shopping cart',
        description: 'Cart.',
        status: 'CONFIRMED',
        evidence: 'shopping cart',
        category: 'feature',
      },
    ],
    missingDecisions: ['Budget'],
  },
};

const VALID_BRIEF_JSON = JSON.stringify({
  overview: {
    projectName: 'Untitled Clothing Website',
    projectNameIsProvisional: true,
    purpose: 'Sell clothes online.',
    statedObjective: 'Launch a clothing website.',
    shortDescription: 'Clothing website with listings and cart.',
  },
  requirementsByCategory: [
    {
      category: 'Functional requirements',
      items: [
        {
          id: '1',
          title: 'Shopping cart',
          description: 'Cart feature.',
          status: 'CONFIRMED',
          evidence: 'shopping cart',
        },
      ],
    },
  ],
  deliverables: [
    {
      id: 'd1',
      title: 'Shopping Cart UI',
      description: 'Cart page.',
      evidence: 'shopping cart',
      status: 'Confirmed',
    },
  ],
  scope: { included: ['Shopping cart'], excluded: [], unresolved: ['Budget'] },
  clientResponsibilities: [],
  timelineAndBudget: {
    deadline: 'To be confirmed',
    deadlineEvidence: '',
    budget: 'To be confirmed',
    budgetEvidence: '',
    milestones: [],
  },
  clarificationQuestions: [
    {
      number: 1,
      question: 'What is your budget?',
      reason: 'Unstated.',
      relatedRequirement: 'Budget',
      priority: 'High',
      classification: 'MISSING',
    },
  ],
});

const FAST_RETRY_OPTS = {
  maxRetries: 2,
  baseDelayMs: 5,
  sleepFn: async () => {},
  randomFn: () => 0,
};

describe('Final QA Audit: Gemini API Failure Matrix (All 8 Scenarios + Recovery)', () => {
  it('Scenario 1: HTTP 503 retries and recovers on attempt 2 without losing data', async () => {
    let attempts = 0;
    const client = {
      models: {
        generateContent: async () => {
          attempts += 1;
          if (attempts === 1) {
            throw Object.assign(new Error('503 UNAVAILABLE: high demand'), { status: 503 });
          }
          return { text: VALID_ANALYZE_JSON };
        },
      },
    };

    const result = await analyzeWithGemini(SAMPLE_REQUEST, { client, ...FAST_RETRY_OPTS });
    assert.equal(attempts, 2);
    assert.equal(result.requirements[0].title, 'Shopping cart');
  });

  it('Scenario 2: HTTP 429 retries honoring Retry-After and surfaces 429 AI_QUOTA_EXCEEDED if exhausted', async () => {
    const delays = [];
    let attempts = 0;
    const client = {
      models: {
        generateContent: async () => {
          attempts += 1;
          throw Object.assign(new Error('RESOURCE_EXHAUSTED: rate limit'), {
            status: 429,
            headers: { 'retry-after': '1' },
          });
        },
      },
    };

    await assert.rejects(
      () =>
        analyzeWithGemini(SAMPLE_REQUEST, {
          client,
          maxRetries: 2,
          baseDelayMs: 100,
          sleepFn: async (ms) => delays.push(ms),
          randomFn: () => 0,
        }),
      (err) => err.status === 429 && err.code === 'AI_QUOTA_EXCEEDED' && err.retryAfterSeconds === 1,
    );
    assert.equal(attempts, 3);
    assert.deepEqual(delays, [1000, 1000]);
  });

  it('Scenario 3: HTTP 500 and HTTP 502 retry transiently and map to clean 502 AI_SERVICE_ERROR', async () => {
    for (const statusCode of [500, 502]) {
      let attempts = 0;
      const client = {
        models: {
          generateContent: async () => {
            attempts += 1;
            throw Object.assign(new Error(`Upstream error ${statusCode}`), {
              status: statusCode,
            });
          },
        },
      };

      await assert.rejects(
        () => analyzeWithGemini(SAMPLE_REQUEST, { client, ...FAST_RETRY_OPTS }),
        (err) =>
          err.status === 502 &&
          err.code === 'AI_SERVICE_ERROR' &&
          /preserved/i.test(err.message),
      );
      assert.equal(attempts, 3);
    }
  });

  it('Scenario 4: Missing GEMINI_API_KEY fails immediately with 503 GEMINI_NOT_CONFIGURED (all 3 services)', async () => {
    await assert.rejects(
      () => analyzeWithGemini(SAMPLE_REQUEST, { apiKey: '' }),
      (err) => err.status === 503 && err.code === 'GEMINI_NOT_CONFIGURED',
    );
    await assert.rejects(
      () =>
        generateBriefWithGemini(SAMPLE_REQUEST, SAMPLE_BRIEF_PAYLOAD.analysis, {
          apiKey: '',
        }),
      (err) => err.status === 503 && err.code === 'GEMINI_NOT_CONFIGURED',
    );
    await assert.rejects(
      () =>
        updateBriefWithGemini(
          {
            requestText: SAMPLE_REQUEST,
            analysis: SAMPLE_BRIEF_PAYLOAD.analysis,
            currentBrief: JSON.parse(VALID_BRIEF_JSON),
            clientReplies: [
              {
                questionNumber: 1,
                question: 'Budget?',
                answer: '$5,000',
                status: 'answered',
              },
            ],
          },
          { apiKey: '' },
        ),
      (err) => err.status === 503 && err.code === 'GEMINI_NOT_CONFIGURED',
    );
  });

  it('Scenario 5: Invalid API key (401/403) does NOT retry and never leaks key in error message', async () => {
    const fakeKey = 'AQ.Ab8FAKE_SECRET_KEY_VALUE_FOR_AUDIT_999';
    for (const statusCode of [401, 403]) {
      let attempts = 0;
      const client = {
        models: {
          generateContent: async () => {
            attempts += 1;
            throw Object.assign(
              new Error(`API_KEY_INVALID for key ${fakeKey}`),
              { status: statusCode },
            );
          },
        },
      };

      await assert.rejects(
        () =>
          analyzeWithGemini(SAMPLE_REQUEST, {
            client,
            apiKey: fakeKey,
            ...FAST_RETRY_OPTS,
          }),
        (err) =>
          err.status === 502 &&
          err.code === 'AI_AUTH_ERROR' &&
          !err.message.includes(fakeKey),
      );
      assert.equal(attempts, 1);
    }

    // Verify pattern redaction even when secret isn't explicitly passed
    const redacted = redactSecret(
      'Request failed: https://example.com?key=AIzaSyTESTFAKEKEY1234567890&token=AQ.Ab8TESTSECRET12345',
    );
    assert.equal(redacted.includes('AIzaSyTESTFAKEKEY1234567890'), false);
    assert.equal(redacted.includes('AQ.Ab8TESTSECRET12345'), false);
  });

  it('Scenario 6: Timeout (AbortError, TimeoutError, and custom abort reason) does NOT retry and returns 504 AI_TIMEOUT', async () => {
    const timeoutErrors = [
      Object.assign(new Error('Aborted'), { name: 'AbortError' }),
      Object.assign(new Error('Timed out'), { name: 'TimeoutError' }),
      new Error('Gemini request timed out.'),
    ];

    for (const timeoutErr of timeoutErrors) {
      let attempts = 0;
      const client = {
        models: {
          generateContent: async () => {
            attempts += 1;
            throw timeoutErr;
          },
        },
      };

      await assert.rejects(
        () => analyzeWithGemini(SAMPLE_REQUEST, { client, ...FAST_RETRY_OPTS }),
        (err) => err.status === 504 && err.code === 'AI_TIMEOUT',
      );
      assert.equal(attempts, 1);
    }
  });

  it('Scenario 7: Malformed or incomplete JSON does NOT retry and returns safe 502 errors', async () => {
    for (const [badOutput, expectedCode] of [
      ['{broken json', 'AI_MALFORMED_RESPONSE'],
      ['', 'AI_INCOMPLETE_RESPONSE'],
      ['{"projectOverview":"missing rest"}', 'AI_INCOMPLETE_RESPONSE'],
    ]) {
      let attempts = 0;
      const client = {
        models: {
          generateContent: async () => {
            attempts += 1;
            return { text: badOutput };
          },
        },
      };

      await assert.rejects(
        () => analyzeWithGemini(SAMPLE_REQUEST, { client, ...FAST_RETRY_OPTS }),
        (err) => err.status === 502 && err.code === expectedCode,
      );
      assert.equal(attempts, 1);
    }
  });

  it('Scenario 8: Persistent 503 after all retries returns 503 AI_SERVICE_UNAVAILABLE, then subsequent Retry recovers cleanly over HTTP', async () => {
    let callBatch = 0;
    const client = {
      models: {
        generateContent: async () => {
          callBatch += 1;
          // First 3 attempts fail (initial + 2 retries), 4th attempt succeeds on user Retry!
          if (callBatch <= 3) {
            throw Object.assign(
              new Error('This model is currently experiencing high demand.'),
              { status: 503 },
            );
          }
          return { text: VALID_ANALYZE_JSON };
        },
      },
    };

    const app = createApp({
      analyzeFn: (text) => analyzeWithGemini(text, { client, ...FAST_RETRY_OPTS }),
      generateBriefFn: (text, analysis) =>
        generateBriefWithGemini(text, analysis, {
          client: {
            models: { generateContent: async () => ({ text: VALID_BRIEF_JSON }) },
          },
          ...FAST_RETRY_OPTS,
        }),
    });

    const { server, baseUrl } = await startTestServer(app);
    try {
      // Request #1: exhausts retries -> HTTP 503 AI_SERVICE_UNAVAILABLE
      const failRes = await fetch(`${baseUrl}/api/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestText: SAMPLE_REQUEST }),
      });
      assert.equal(failRes.status, 503);
      const failBody = await failRes.json();
      assert.equal(failBody.error, 'AI_SERVICE_UNAVAILABLE');
      assert.match(failBody.message, /preserved/i);
      assert.equal(callBatch, 3);

      // Request #2 (user Retry): recovers cleanly -> HTTP 200
      const okRes = await fetch(`${baseUrl}/api/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestText: SAMPLE_REQUEST }),
      });
      assert.equal(okRes.status, 200);
      const okBody = await okRes.json();
      assert.equal(okBody.requirements.length, 1);
      assert.equal(callBatch, 4);

      // Brief endpoint also healthy
      const briefRes = await fetch(`${baseUrl}/api/brief`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(SAMPLE_BRIEF_PAYLOAD),
      });
      assert.equal(briefRes.status, 200);
    } finally {
      await closeTestServer(server);
    }
  });
});
