import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { analyzeWithGemini } from '../src/services/geminiService.js';
import {
  executeWithRetry,
  extractRetryAfterMs,
  isTransientGeminiError,
  redactSecret,
} from '../src/utils/geminiRetry.js';

const SAMPLE_REQUEST =
  'We need an e-commerce website for selling clothes with shopping cart and online checkout.';

const VALID_RESPONSE_TEXT = JSON.stringify({
  projectOverview: 'Clothing e-commerce website.',
  requirements: [
    {
      id: '1',
      title: 'Shopping cart',
      description: 'Customers can use a shopping cart.',
      status: 'CONFIRMED',
      evidence: 'shopping cart',
      reason: 'Explicitly stated.',
      category: 'feature',
    },
  ],
  vagueTerms: [],
  missingDecisions: ['Budget'],
  overallSummary: 'Core scope stated; budget missing.',
});

describe('Safe Gemini retry with exponential backoff', () => {
  it('retries transient 503 UNAVAILABLE and succeeds on a later attempt', async () => {
    const delays = [];
    let calls = 0;

    const stubClient = {
      models: {
        generateContent: async () => {
          calls += 1;
          if (calls === 1) {
            const err = new Error('This model is currently experiencing high demand.');
            err.status = 503;
            throw err;
          }
          return { text: VALID_RESPONSE_TEXT };
        },
      },
    };

    const result = await analyzeWithGemini(SAMPLE_REQUEST, {
      client: stubClient,
      maxRetries: 2,
      baseDelayMs: 500,
      sleepFn: async (ms) => delays.push(ms),
      randomFn: () => 0,
    });

    assert.equal(calls, 2);
    assert.deepEqual(delays, [500]);
    assert.equal(result.requirements[0].status, 'CONFIRMED');
  });

  it('throws 503 AI_SERVICE_UNAVAILABLE after exhausting retries on persistent 503', async () => {
    const delays = [];
    let calls = 0;

    const stubClient = {
      models: {
        generateContent: async () => {
          calls += 1;
          const err = new Error('UNAVAILABLE: high demand');
          err.status = 503;
          throw err;
        },
      },
    };

    await assert.rejects(
      () =>
        analyzeWithGemini(SAMPLE_REQUEST, {
          client: stubClient,
          maxRetries: 2,
          baseDelayMs: 400,
          sleepFn: async (ms) => delays.push(ms),
          randomFn: () => 0,
        }),
      (err) => err.status === 503 && err.code === 'AI_SERVICE_UNAVAILABLE',
    );

    assert.equal(calls, 3);
    assert.deepEqual(delays, [400, 800]);
  });

  it('respects Retry-After header for 429 rate-limit errors', async () => {
    const delays = [];
    let calls = 0;

    const result = await executeWithRetry(
      async () => {
        calls += 1;
        if (calls === 1) {
          const err = new Error('RESOURCE_EXHAUSTED');
          err.status = 429;
          err.headers = { 'retry-after': '2' };
          throw err;
        }
        return 'ok';
      },
      {
        maxRetries: 2,
        baseDelayMs: 500,
        maxRetryAfterMs: 5000,
        sleepFn: async (ms) => delays.push(ms),
        randomFn: () => 0,
      },
    );

    assert.equal(result, 'ok');
    assert.equal(calls, 2);
    assert.deepEqual(delays, [2000]);
  });

  it('fails fast with retryAfterSeconds when Retry-After exceeds interactive cap', async () => {
    let calls = 0;
    const err = new Error('RESOURCE_EXHAUSTED');
    err.status = 429;
    err.headers = { 'retry-after': '60' };

    await assert.rejects(
      () =>
        executeWithRetry(
          async () => {
            calls += 1;
            throw err;
          },
          {
            maxRetries: 2,
            maxRetryAfterMs: 5000,
            sleepFn: async () => {
              throw new Error('Should not sleep on long retry-after');
            },
          },
        ),
      (caught) => caught.retryAfterSeconds === 60,
    );

    assert.equal(calls, 1);
  });

  it('extracts retryDelay from Google JSON message text', () => {
    const err = new Error('Quota exceeded. "retryDelay":"3.5s"');
    assert.equal(extractRetryAfterMs(err), 3500);
  });

  it('NEVER retries 400, 401, 403, 404, or AbortError timeouts', async () => {
    const nonRetryableCases = [
      Object.assign(new Error('Invalid argument'), { status: 400 }),
      Object.assign(new Error('Unauthenticated'), { status: 401 }),
      Object.assign(new Error('API_KEY_INVALID'), { status: 403 }),
      Object.assign(new Error('Model NOT_FOUND'), { status: 404 }),
      Object.assign(new Error('Aborted'), { name: 'AbortError' }),
    ];

    for (const err of nonRetryableCases) {
      let calls = 0;
      assert.equal(isTransientGeminiError(err), false);
      await assert.rejects(() =>
        executeWithRetry(
          async () => {
            calls += 1;
            throw err;
          },
          { maxRetries: 2, sleepFn: async () => {} },
        ),
      );
      assert.equal(calls, 1);
    }
  });

  it('retries transient network failures (fetch failed / ECONNRESET)', async () => {
    let calls = 0;
    const result = await executeWithRetry(
      async () => {
        calls += 1;
        if (calls === 1) {
          throw Object.assign(new TypeError('fetch failed'), {
            code: 'ECONNRESET',
          });
        }
        return 'recovered';
      },
      { maxRetries: 2, baseDelayMs: 200, sleepFn: async () => {}, randomFn: () => 0 },
    );

    assert.equal(result, 'recovered');
    assert.equal(calls, 2);
  });

  it('redacts API secrets in diagnostic logs', () => {
    const fakeKey = 'SECRET_TEST_KEY_123456';
    const msg = `Upstream failed using key ${fakeKey}`;
    assert.equal(redactSecret(msg, fakeKey).includes(fakeKey), false);
    assert.match(redactSecret(msg, fakeKey), /\[REDACTED\]/);
  });
});
