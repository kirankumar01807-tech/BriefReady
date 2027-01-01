import assert from 'node:assert/strict';
import http from 'node:http';
import { describe, it } from 'node:test';
import { createApp } from '../src/app.js';
import {
  analyzeWithGemini,
  parseAndVerifyAnalysis,
} from '../src/services/geminiService.js';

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
  'We need a modern booking website for our dental clinic with appointment reminders ASAP. Hosting and budget are open.';

const VALID_AI_PAYLOAD = JSON.stringify({
  projectOverview: 'Booking website for a dental clinic with appointment reminders.',
  requirements: [
    {
      id: '1',
      title: 'Online booking website',
      description: 'Website enabling dental clinic patients to book appointments.',
      status: 'CONFIRMED',
      evidence: 'booking website for our dental clinic',
      reason: 'Explicitly requested by the client.',
      category: 'feature',
    },
    {
      id: '2',
      title: 'Visual style direction',
      description: 'Client asked for a modern appearance without specifics.',
      status: 'UNCLEAR',
      evidence: 'modern booking website',
      reason: 'The term "modern" is subjective and undefined.',
      category: 'design',
    },
    {
      id: '3',
      title: 'Reminder delivery channel',
      description: 'Email, SMS, or WhatsApp reminder channel is not specified.',
      status: 'MISSING',
      evidence: 'SHOULD BE STRIPPED',
      reason: 'Not addressed in the original request.',
      category: 'technical',
    },
  ],
  vagueTerms: ['modern', 'ASAP', 'modern'],
  missingDecisions: ['Exact launch deadline', 'Reminder delivery channel'],
  overallSummary: 'Core concept is stated, but design, deadline, and technical details need clarification.',
});

describe('Stage 2: Gemini service reliability & honesty safeguards', () => {
  it('parses valid structured output, strips quote on MISSING items, and deduplicates vague terms', () => {
    const result = parseAndVerifyAnalysis(VALID_AI_PAYLOAD, SAMPLE_REQUEST);

    assert.equal(result.requirements.length, 3);
    assert.equal(result.requirements[0].status, 'CONFIRMED');
    assert.equal(result.requirements[0].evidence, 'booking website for our dental clinic');
    assert.equal(result.requirements[0].evidenceVerified, true);

    assert.equal(result.requirements[1].status, 'UNCLEAR');
    assert.equal(result.requirements[1].evidenceVerified, true);

    // MISSING must never keep a fabricated quotation
    assert.equal(result.requirements[2].status, 'MISSING');
    assert.equal(result.requirements[2].evidence, '');

    assert.deepEqual(
      result.vagueTerms.map((v) => v.term),
      ['modern', 'ASAP'],
    );
    assert.deepEqual(result.meta.counts, { CONFIRMED: 1, UNCLEAR: 1, MISSING: 1 });
    assert.equal(result.meta.unverifiedQuoteDowngrades, 0);
  });

  it('downgrades CONFIRMED requirement to UNCLEAR if supporting quote is not verbatim in source text', () => {
    const hallucinated = JSON.stringify({
      projectOverview: 'Booking website.',
      requirements: [
        {
          id: '1',
          title: 'Payment integration',
          description: 'Accept credit cards via Stripe.',
          status: 'CONFIRMED',
          evidence: 'clients will pay with Stripe checkout',
          reason: 'Claimed as stated.',
          category: 'technical',
        },
      ],
      vagueTerms: [],
      missingDecisions: [],
      overallSummary: 'Summary.',
    });

    const result = parseAndVerifyAnalysis(hallucinated, SAMPLE_REQUEST);
    assert.equal(result.requirements[0].status, 'UNCLEAR');
    assert.equal(result.requirements[0].evidence, '');
    assert.equal(result.requirements[0].evidenceVerified, false);
    assert.equal(result.meta.unverifiedQuoteDowngrades, 1);
    assert.match(result.requirements[0].reason, /could not be matched verbatim/i);
  });

  it('handles malformed JSON safely with 502 AI_MALFORMED_RESPONSE', () => {
    assert.throws(
      () => parseAndVerifyAnalysis('{not valid json', SAMPLE_REQUEST),
      (err) => err.status === 502 && err.code === 'AI_MALFORMED_RESPONSE',
    );
  });

  it('handles incomplete AI response safely with 502 AI_INCOMPLETE_RESPONSE', () => {
    assert.throws(
      () => parseAndVerifyAnalysis(JSON.stringify({ projectOverview: 'Only overview' }), SAMPLE_REQUEST),
      (err) => err.status === 502 && err.code === 'AI_INCOMPLETE_RESPONSE',
    );
  });

  it('maps missing API key to 503 GEMINI_NOT_CONFIGURED', async () => {
    await assert.rejects(
      () => analyzeWithGemini(SAMPLE_REQUEST, { apiKey: '' }),
      (err) => err.status === 503 && err.code === 'GEMINI_NOT_CONFIGURED',
    );
  });

  it('maps auth error to 502 AI_AUTH_ERROR', async () => {
    const client = {
      models: {
        generateContent: async () => {
          const e = new Error('API_KEY_INVALID: API key not valid');
          e.status = 403;
          throw e;
        },
      },
    };
    await assert.rejects(
      () => analyzeWithGemini(SAMPLE_REQUEST, { client }),
      (err) => err.status === 502 && err.code === 'AI_AUTH_ERROR',
    );
  });

  it('maps quota error to 429 AI_QUOTA_EXCEEDED', async () => {
    const client = {
      models: {
        generateContent: async () => {
          const e = new Error('RESOURCE_EXHAUSTED: Quota exceeded');
          e.status = 429;
          throw e;
        },
      },
    };
    await assert.rejects(
      () => analyzeWithGemini(SAMPLE_REQUEST, { client }),
      (err) => err.status === 429 && err.code === 'AI_QUOTA_EXCEEDED',
    );
  });

  it('maps timeout / abort to 504 AI_TIMEOUT', async () => {
    const client = {
      models: {
        generateContent: async () => {
          const e = new Error('The operation was aborted');
          e.name = 'AbortError';
          throw e;
        },
      },
    };
    await assert.rejects(
      () => analyzeWithGemini(SAMPLE_REQUEST, { client, timeoutMs: 25 }),
      (err) => err.status === 504 && err.code === 'AI_TIMEOUT',
    );
  });

  it('handles markdown-fenced JSON returned by Gemini', () => {
    const fenced = '```json\n' + VALID_AI_PAYLOAD + '\n```';
    const result = parseAndVerifyAnalysis(fenced, SAMPLE_REQUEST);
    assert.equal(result.requirements.length, 3);
  });
});

describe('Stage 2: POST /api/analyze & GET /api/health HTTP behavior', () => {
  it('validates empty, short, invalid, valid, failed, and repeated requests', async () => {
    let callCount = 0;
    const stubClient = {
      models: {
        generateContent: async () => {
          callCount += 1;
          return { text: VALID_AI_PAYLOAD };
        },
      },
    };

    const app = createApp({
      analyzeFn: (text) => analyzeWithGemini(text, { client: stubClient }),
    });
    const { server, baseUrl } = await startTestServer(app);

    try {
      // Health endpoint preserved
      const healthRes = await fetch(`${baseUrl}/api/health`);
      assert.equal(healthRes.status, 200);
      const healthBody = await healthRes.json();
      assert.equal(healthBody.status, 'ok');
      assert.equal(healthBody.stage, 6);

      // Empty input
      const emptyRes = await fetch(`${baseUrl}/api/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestText: '   ' }),
      });
      assert.equal(emptyRes.status, 400);
      const emptyBody = await emptyRes.json();
      assert.equal(emptyBody.error, 'VALIDATION_ERROR');

      // Very short input
      const shortRes = await fetch(`${baseUrl}/api/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestText: 'hi there' }),
      });
      assert.equal(shortRes.status, 400);

      // Invalid input type
      const invalidTypeRes = await fetch(`${baseUrl}/api/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestText: 12345 }),
      });
      assert.equal(invalidTypeRes.status, 400);

      // Malformed HTTP JSON body
      const badJsonRes = await fetch(`${baseUrl}/api/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{bad json',
      });
      assert.equal(badJsonRes.status, 400);
      const badJsonBody = await badJsonRes.json();
      assert.equal(badJsonBody.error, 'INVALID_JSON');

      // Valid request #1
      const okRes1 = await fetch(`${baseUrl}/api/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestText: SAMPLE_REQUEST }),
      });
      assert.equal(okRes1.status, 200);
      const okBody1 = await okRes1.json();
      assert.equal(okBody1.requirements.length, 3);
      assert.equal(okBody1.requirements[0].status, 'CONFIRMED');

      // Repeated analysis #2
      const okRes2 = await fetch(`${baseUrl}/api/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestText: SAMPLE_REQUEST }),
      });
      assert.equal(okRes2.status, 200);
      assert.equal(callCount, 2);
    } finally {
      await closeTestServer(server);
    }
  });
});
