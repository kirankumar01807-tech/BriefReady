import assert from 'node:assert/strict';
import http from 'node:http';
import { describe, it } from 'node:test';
import { createApp } from '../src/app.js';
import {
  parseAndVerifyUpdatedBrief,
  updateBriefWithGemini,
} from '../src/services/briefUpdateService.js';
import {
  buildClientReplyPayload,
  createReplyRecord,
  getReplyProgress,
  reopenReplyRecord,
  validateReplyText,
} from '../../client/src/utils/clientReplyHelpers.js';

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

const BASE_REQUEST =
  'I need a website for my clothing business with a shopping cart. I want it completed quickly.';

const BASE_BRIEF = {
  overview: {
    projectName: 'User-Edited Clothing Store Name',
    projectNameIsProvisional: false,
    purpose: 'Sell clothes online.',
    statedObjective: 'Launch a clothing website with a shopping cart.',
    shortDescription: 'Clothing website with cart.',
  },
  requirementsByCategory: [
    {
      category: 'Functional requirements',
      items: [
        {
          id: '1',
          title: 'Shopping cart',
          description: 'Customers can add items to their cart.',
          status: 'CONFIRMED',
          evidence: 'shopping cart',
          source: 'original_request',
        },
        {
          id: '2',
          title: 'Payment gateway',
          description: 'Payment processor not specified.',
          status: 'MISSING',
          evidence: '',
          source: 'original_request',
        },
      ],
    },
  ],
  deliverables: [
    {
      id: 'd1',
      title: 'Shopping Cart UI',
      description: 'Cart interface.',
      evidence: 'shopping cart',
      status: 'Confirmed',
      completed: true,
      isCustom: false,
    },
    {
      id: 'manual-1',
      title: 'Manual SEO Audit',
      description: 'User-added deliverable.',
      evidence: '',
      status: 'To be confirmed',
      completed: false,
      isCustom: true,
    },
  ],
  scope: {
    included: ['Shopping cart'],
    excluded: [],
    unresolved: ['Payment gateway', 'Deadline', 'Budget'],
  },
  clientResponsibilities: [],
  timelineAndBudget: {
    deadline: 'To be confirmed',
    deadlineEvidence: '',
    deadlineSource: 'unstated',
    budget: 'To be confirmed',
    budgetEvidence: '',
    budgetSource: 'unstated',
    milestones: [],
  },
  clarificationQuestions: [
    {
      number: 1,
      question: 'Which payment gateway should be integrated?',
      reason: 'Online payment processor is missing.',
      relatedRequirement: 'Payment gateway',
      priority: 'Critical',
      classification: 'MISSING',
    },
    {
      number: 2,
      question: 'What exact deadline constitutes "quickly"?',
      reason: 'Timeline is vague.',
      relatedRequirement: 'Deadline',
      priority: 'High',
      classification: 'UNCLEAR',
    },
    {
      number: 3,
      question: 'What is your project budget?',
      reason: 'Budget is unstated.',
      relatedRequirement: 'Budget',
      priority: 'High',
      classification: 'MISSING',
    },
  ],
};

const REPLIES = [
  {
    questionNumber: 1,
    question: 'Which payment gateway should be integrated?',
    relatedRequirement: 'Payment gateway',
    classification: 'MISSING',
    answer: 'We will use Razorpay.',
    status: 'answered',
  },
  {
    questionNumber: 2,
    question: 'What exact deadline constitutes "quickly"?',
    relatedRequirement: 'Deadline',
    classification: 'UNCLEAR',
    answer: 'Target launch is 15 March 2027.',
    status: 'answered',
  },
  {
    questionNumber: 3,
    question: 'What is your project budget?',
    relatedRequirement: 'Budget',
    classification: 'MISSING',
    answer: '',
    status: 'pending',
  },
];

const AI_UPDATED_JSON = JSON.stringify({
  overview: {
    projectName: 'AI Overwritten Name Should Be Ignored',
    projectNameIsProvisional: false,
    purpose: 'Updated purpose.',
    statedObjective: 'Updated objective.',
    shortDescription: 'Updated desc.',
  },
  requirementsByCategory: [
    {
      category: 'Functional requirements',
      items: [
        {
          id: '1',
          title: 'Shopping cart',
          description: 'Customers can add items to their cart.',
          status: 'CONFIRMED',
          evidence: 'shopping cart',
          source: 'original_request',
          replyQuote: '',
        },
        // Duplicate title must be deduplicated
        {
          id: '1b',
          title: 'Shopping Cart',
          description: 'Duplicate entry.',
          status: 'CONFIRMED',
          evidence: 'shopping cart',
          source: 'original_request',
          replyQuote: '',
        },
        {
          id: '2',
          title: 'Payment gateway',
          description: 'Integrate Razorpay for online payments.',
          status: 'CONFIRMED',
          evidence: '',
          source: 'client_reply',
          replyQuote: 'We will use Razorpay.',
          questionNumber: 1,
        },
      ],
    },
  ],
  deliverables: [
    {
      id: 'd1',
      title: 'Shopping Cart UI',
      description: 'Cart interface.',
      evidence: 'shopping cart',
      status: 'Confirmed',
      source: 'original_request',
      replyQuote: '',
    },
    {
      id: 'd2',
      title: 'Razorpay Payment Integration',
      description: 'Accept payments with Razorpay.',
      evidence: '',
      status: 'Confirmed',
      source: 'client_reply',
      replyQuote: 'We will use Razorpay.',
    },
  ],
  scope: {
    included: ['Shopping cart', 'Razorpay payments', 'Shopping Cart'],
    excluded: [],
    unresolved: ['Budget'],
  },
  clientResponsibilities: [
    {
      id: 'r-fake',
      title: 'Fake invented responsibility',
      description: 'Never stated by client.',
      evidence: 'client promised to write docs',
      source: 'client_reply',
      replyQuote: 'I will write all documentation',
    },
  ],
  timelineAndBudget: {
    deadline: '15 March 2027',
    deadlineEvidence: 'Target launch is 15 March 2027.',
    deadlineSource: 'client_reply',
    // Invented budget not in replies or request -> forced back to "To be confirmed"
    budget: '$15,000',
    budgetEvidence: 'budget is $15k',
    budgetSource: 'client_reply',
    milestones: [],
  },
  clarificationQuestions: [
    // Even if AI drops Q3, server must preserve ALL original clarificationQuestions
    BASE_BRIEF.clarificationQuestions[0],
  ],
  changeLog: [
    {
      id: 'c1',
      field: 'Payment gateway',
      relatedQuestionNumber: 1,
      question: 'Which payment gateway should be integrated?',
      before: 'To be confirmed',
      clientReply: 'We will use Razorpay.',
      after: 'Razorpay',
    },
    {
      id: 'c2',
      field: 'Target deadline',
      relatedQuestionNumber: 2,
      question: 'What exact deadline constitutes "quickly"?',
      before: 'To be confirmed (requested "quickly")',
      clientReply: 'Target launch is 15 March 2027.',
      after: '15 March 2027',
    },
    {
      id: 'c-fake',
      field: 'Budget',
      relatedQuestionNumber: 3,
      question: 'What is your project budget?',
      before: 'To be confirmed',
      clientReply: 'Our budget is $15,000.',
      after: '$15,000',
    },
  ],
});

describe('Stage 5: Client reply helpers & progress tracking', () => {
  it('saves, validates, edits, reopens replies and calculates progress accurately', () => {
    assert.equal(validateReplyText('   ').ok, false);

    const saved = createReplyRecord(undefined, 'We will use Razorpay.');
    assert.equal(saved.ok, true);
    assert.equal(saved.record.status, 'answered');
    assert.equal(saved.record.edited, false);

    const edited = createReplyRecord(saved.record, 'We will use Razorpay and UPI.');
    assert.equal(edited.ok, true);
    assert.equal(edited.record.edited, true);
    assert.equal(edited.record.answer, 'We will use Razorpay and UPI.');

    const reopened = reopenReplyRecord(edited.record);
    assert.equal(reopened.status, 'reopened');
    assert.equal(reopened.answer, 'We will use Razorpay and UPI.');

    const progress = getReplyProgress(BASE_BRIEF.clarificationQuestions, {
      1: edited.record,
      2: reopened,
    });
    assert.deepEqual(progress, {
      total: 3,
      answered: 1,
      pending: 1,
      reopened: 1,
      percent: 33,
    });

    const payload = buildClientReplyPayload(BASE_BRIEF.clarificationQuestions, {
      1: edited.record,
      2: reopened,
    });
    assert.equal(payload[0].status, 'answered');
    assert.equal(payload[1].status, 'reopened');
    assert.equal(payload[2].status, 'pending');
  });
});

describe('Stage 5: Brief update safeguards & honesty verification', () => {
  it('updates resolved requirements/deadline, preserves user-edited sections, preserves unanswered questions, prevents duplicates & invented facts', () => {
    const updated = parseAndVerifyUpdatedBrief(AI_UPDATED_JSON, {
      requestText: BASE_REQUEST,
      currentBrief: BASE_BRIEF,
      editedSections: { overview: true },
      clientReplies: REPLIES,
    });

    // User-edited overview preserved untouched!
    assert.equal(updated.overview.projectName, 'User-Edited Clothing Store Name');
    assert.deepEqual(updated.meta.preservedUserSections, ['overview']);

    // Duplicate requirement prevented; missing requirement resolved with client_reply provenance
    const items = updated.requirementsByCategory[0].items;
    assert.equal(items.length, 2);
    assert.equal(items[1].title, 'Payment gateway');
    assert.equal(items[1].status, 'CONFIRMED');
    assert.equal(items[1].source, 'client_reply');
    assert.equal(items[1].replyQuote, 'We will use Razorpay.');

    // Deliverables: manual deliverable preserved, existing completed state preserved
    assert.equal(updated.deliverables.length, 3);
    assert.equal(updated.deliverables[0].completed, true);
    assert.equal(updated.deliverables[1].source, 'client_reply');
    assert.equal(updated.deliverables[2].isCustom, true);

    // Fake client responsibility dropped
    assert.equal(updated.clientResponsibilities.length, 0);

    // Deadline resolved via client reply; invented budget rejected back to "To be confirmed"
    assert.equal(updated.timelineAndBudget.deadline, '15 March 2027');
    assert.equal(updated.timelineAndBudget.deadlineSource, 'client_reply');
    assert.equal(updated.timelineAndBudget.budget, 'To be confirmed');
    assert.equal(updated.timelineAndBudget.budgetSource, 'unstated');

    // ALL 3 clarification questions preserved (unanswered Q3 not deleted!)
    assert.equal(updated.clarificationQuestions.length, 3);

    // ChangeLog keeps 2 verified entries and drops fabricated Q3 budget entry
    assert.equal(updated.changeLog.length, 2);
    assert.equal(updated.changeLog[0].field, 'Payment gateway');
    assert.equal(updated.changeLog[0].clientReply, 'We will use Razorpay.');
    assert.equal(updated.changeLog[1].field, 'Target deadline');
  });

  it('rejects requests with zero answered replies and handles Gemini failures safely', async () => {
    await assert.rejects(
      () =>
        updateBriefWithGemini({
          requestText: BASE_REQUEST,
          analysis: { requirements: [{ id: '1' }] },
          currentBrief: BASE_BRIEF,
          clientReplies: [REPLIES[2]], // pending only
        }),
      (err) => err.status === 400 && err.code === 'NO_ANSWERED_REPLIES',
    );

    const failingClient = {
      models: {
        generateContent: async () => {
          const e = new Error('UNAVAILABLE');
          e.status = 503;
          throw e;
        },
      },
    };
    await assert.rejects(
      () =>
        updateBriefWithGemini(
          {
            requestText: BASE_REQUEST,
            analysis: { requirements: [{ id: '1' }] },
            currentBrief: BASE_BRIEF,
            clientReplies: REPLIES,
          },
          {
            client: failingClient,
            maxRetries: 1,
            baseDelayMs: 10,
            sleepFn: async () => {},
            randomFn: () => 0,
          },
        ),
      (err) => err.status === 503 && err.code === 'AI_SERVICE_UNAVAILABLE',
    );
  });

  it('serves POST /api/brief/update with Zod validation and valid updated brief', async () => {
    const stubClient = {
      models: {
        generateContent: async () => ({ text: AI_UPDATED_JSON }),
      },
    };
    const app = createApp({
      updateBriefFn: (payload) =>
        updateBriefWithGemini(payload, { client: stubClient }),
    });
    const { server, baseUrl } = await startTestServer(app);

    try {
      const badRes = await fetch(`${baseUrl}/api/brief/update`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestText: 'short' }),
      });
      assert.equal(badRes.status, 400);

      const okRes = await fetch(`${baseUrl}/api/brief/update`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestText: BASE_REQUEST,
          analysis: { requirements: [{ id: '1', title: 'Shopping cart', description: 'Cart', status: 'CONFIRMED' }] },
          currentBrief: BASE_BRIEF,
          editedSections: { overview: true },
          clientReplies: REPLIES,
        }),
      });
      assert.equal(okRes.status, 200);
      const body = await okRes.json();
      assert.equal(body.overview.projectName, 'User-Edited Clothing Store Name');
      assert.equal(body.changeLog.length, 2);
      assert.equal(body.timelineAndBudget.deadline, '15 March 2027');
      assert.equal(body.timelineAndBudget.budget, 'To be confirmed');
    } finally {
      await closeTestServer(server);
    }
  });
});
