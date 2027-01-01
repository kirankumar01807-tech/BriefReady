import assert from 'node:assert/strict';
import http from 'node:http';
import { describe, it } from 'node:test';
import { createApp } from '../src/app.js';
import {
  generateBriefWithGemini,
  parseAndVerifyBrief,
} from '../src/services/briefService.js';
import {
  formatBriefAsText,
  formatDeliverablesAsText,
  formatQuestionsAsText,
} from '../../client/src/utils/briefFormatters.js';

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
  'I need an e-commerce website for selling clothes. Customers should browse products and add items to their cart. Product photos will be provided by our marketing team.';

const SAMPLE_ANALYSIS = {
  projectOverview: 'Clothing e-commerce website with product browsing and cart.',
  requirements: [
    {
      id: '1',
      title: 'Product browsing',
      description: 'Customers browse clothing products.',
      status: 'CONFIRMED',
      evidence: 'browse products',
      category: 'feature',
    },
    {
      id: '2',
      title: 'Online payment',
      description: 'Payment processor not specified.',
      status: 'MISSING',
      evidence: '',
      category: 'technical',
    },
  ],
  missingDecisions: ['Payment gateway', 'Budget', 'Deadline'],
  vagueTerms: [],
};

const VALID_BRIEF_JSON = JSON.stringify({
  overview: {
    projectName: 'Untitled Clothing E-commerce Store',
    projectNameIsProvisional: true,
    purpose: 'Sell clothing online.',
    statedObjective: 'Allow customers to browse products and add items to their cart.',
    shortDescription: 'An e-commerce website for selling clothes with product browsing and shopping cart.',
  },
  requirementsByCategory: [
    {
      category: 'Functional requirements',
      items: [
        {
          id: '1',
          title: 'Product browsing',
          description: 'Browse clothing products.',
          status: 'CONFIRMED',
          evidence: 'browse products',
        },
      ],
    },
    {
      // Empty category must be stripped
      category: 'Content and assets',
      items: [],
    },
  ],
  deliverables: [
    {
      id: 'd1',
      title: 'Product Catalog UI',
      description: 'Interface to browse clothing items.',
      evidence: 'browse products',
      status: 'Confirmed',
    },
    {
      id: 'd2',
      title: 'Invented Mobile App',
      description: 'Native iOS/Android app.',
      evidence: 'build an iOS app',
      status: 'Confirmed',
    },
  ],
  scope: {
    included: ['Product browsing', 'Shopping cart', 'Product browsing'],
    excluded: [],
    unresolved: ['Payment gateway', 'Budget', 'Deadline'],
  },
  clientResponsibilities: [
    {
      id: 'r1',
      title: 'Product photography',
      description: 'Marketing team will supply product photos.',
      evidence: 'Product photos will be provided by our marketing team.',
    },
    {
      id: 'r2',
      title: 'Invented copywriting responsibility',
      description: 'Should be dropped because quote does not exist.',
      evidence: 'client will write all legal terms',
    },
  ],
  timelineAndBudget: {
    deadline: 'Next month', // unverified evidence -> forced to "To be confirmed"
    deadlineEvidence: '',
    budget: '$10,000', // unverified evidence -> forced to "To be confirmed"
    budgetEvidence: 'budget is $10k',
    milestones: [
      {
        title: 'Fake milestone',
        timing: 'Week 2',
        evidence: 'wireframes in week 2',
      },
    ],
  },
  clarificationQuestions: [
    {
      number: 1,
      question: 'What is the target launch deadline?',
      reason: 'No timeline is given.',
      relatedRequirement: 'Deadline',
      priority: 'Medium',
      classification: 'MISSING',
    },
    {
      number: 2,
      question: 'Should customers pay directly online, and which payment gateway should be used?',
      reason: 'Cart exists but online payment flow is unstated.',
      relatedRequirement: 'Online payment',
      priority: 'Critical',
      classification: 'MISSING',
    },
    {
      number: 3,
      question: 'Should customers pay directly online, and which payment gateway should be used?!',
      reason: 'Duplicate question should be removed.',
      relatedRequirement: 'Online payment',
      priority: 'Critical',
      classification: 'MISSING',
    },
    {
      number: 4,
      question: 'What is the available project budget?',
      reason: 'Budget shapes scope and architecture.',
      relatedRequirement: 'Budget',
      priority: 'High',
      classification: 'MISSING',
    },
    {
      number: 5,
      question: 'Do customers need user accounts or guest checkout?',
      reason: 'Affects authentication complexity.',
      relatedRequirement: 'Checkout',
      priority: 'High',
      classification: 'MISSING',
    },
    {
      number: 6,
      question: 'Where should the website be hosted?',
      reason: 'Deployment target is unstated.',
      relatedRequirement: 'Hosting',
      priority: 'Medium',
      classification: 'MISSING',
    },
    {
      number: 7,
      question: 'Should the site support multiple currencies?',
      reason: 'Affects pricing logic.',
      relatedRequirement: 'Commerce',
      priority: 'Medium',
      classification: 'MISSING',
    },
  ],
});

describe('Stage 4: Project Brief generation & honesty safeguards', () => {
  it('verifies sections, strips empty categories, enforces To be confirmed, filters fake responsibilities, and caps/prioritizes questions to max 5', () => {
    const brief = parseAndVerifyBrief(VALID_BRIEF_JSON, SAMPLE_REQUEST);

    // Empty category stripped
    assert.equal(brief.requirementsByCategory.length, 1);
    assert.equal(brief.requirementsByCategory[0].category, 'Functional requirements');

    // Deliverables: never auto-completed; unverified Confirmed downgraded
    assert.equal(brief.deliverables.length, 2);
    assert.equal(brief.deliverables[0].completed, false);
    assert.equal(brief.deliverables[0].status, 'Confirmed');
    assert.equal(brief.deliverables[1].completed, false);
    assert.equal(brief.deliverables[1].status, 'Needs clarification');
    assert.equal(brief.deliverables[1].evidence, '');

    // Scope deduplication & no invented exclusions
    assert.deepEqual(brief.scope.included, ['Product browsing', 'Shopping cart']);
    assert.deepEqual(brief.scope.excluded, []);

    // Client responsibilities: keeps verified quote, drops invented responsibility
    assert.equal(brief.clientResponsibilities.length, 1);
    assert.equal(brief.clientResponsibilities[0].title, 'Product photography');

    // Unstated / unverified timeline & budget forced to "To be confirmed"
    assert.equal(brief.timelineAndBudget.deadline, 'To be confirmed');
    assert.equal(brief.timelineAndBudget.deadlineEvidence, '');
    assert.equal(brief.timelineAndBudget.budget, 'To be confirmed');
    assert.equal(brief.timelineAndBudget.budgetEvidence, '');
    assert.deepEqual(brief.timelineAndBudget.milestones, []);

    // Max 5 unique clarification questions, prioritized Critical -> High -> Medium, renumbered 1..5
    assert.equal(brief.clarificationQuestions.length, 5);
    assert.equal(brief.clarificationQuestions[0].priority, 'Critical');
    assert.equal(brief.clarificationQuestions[0].number, 1);
    assert.equal(brief.clarificationQuestions[1].priority, 'High');
    assert.equal(brief.clarificationQuestions[2].priority, 'High');
    assert.equal(brief.clarificationQuestions[3].priority, 'Medium');
    assert.equal(brief.clarificationQuestions[4].priority, 'Medium');
    assert.equal(brief.clarificationQuestions[4].number, 5);
  });

  it('handles malformed and incomplete brief JSON safely', () => {
    assert.throws(
      () => parseAndVerifyBrief('{bad json', SAMPLE_REQUEST),
      (err) => err.status === 502 && err.code === 'AI_MALFORMED_RESPONSE',
    );
    assert.throws(
      () => parseAndVerifyBrief(JSON.stringify({ overview: {} }), SAMPLE_REQUEST),
      (err) => err.status === 502 && err.code === 'AI_INCOMPLETE_RESPONSE',
    );
  });

  it('formats complete brief, deliverables checklist, and questions cleanly for clipboard export', () => {
    const brief = parseAndVerifyBrief(VALID_BRIEF_JSON, SAMPLE_REQUEST);
    const fullText = formatBriefAsText(brief);
    const delText = formatDeliverablesAsText(brief.deliverables);
    const qText = formatQuestionsAsText(brief.clarificationQuestions);

    assert.match(fullText, /PROJECT BRIEF: Untitled Clothing E-commerce Store \(Provisional\)/);
    assert.match(fullText, /Deadline: To be confirmed/);
    assert.match(fullText, /Budget: To be confirmed/);
    assert.match(fullText, /Product photography/);
    assert.match(delText, /\[ \] Product Catalog UI \(Confirmed\)/);
    assert.match(qText, /1\. \[Critical \| MISSING \| Pending\]/);
    assert.doesNotMatch(qText, /6\./);
  });

  it('serves POST /api/brief with Zod validation and valid generation', async () => {
    const stubClient = {
      models: {
        generateContent: async () => ({ text: VALID_BRIEF_JSON }),
      },
    };
    const app = createApp({
      generateBriefFn: (text, analysis) =>
        generateBriefWithGemini(text, analysis, { client: stubClient }),
    });
    const { server, baseUrl } = await startTestServer(app);

    try {
      const badRes = await fetch(`${baseUrl}/api/brief`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestText: 'short' }),
      });
      assert.equal(badRes.status, 400);

      const okRes = await fetch(`${baseUrl}/api/brief`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestText: SAMPLE_REQUEST,
          analysis: SAMPLE_ANALYSIS,
        }),
      });
      assert.equal(okRes.status, 200);
      const body = await okRes.json();
      assert.equal(body.clarificationQuestions.length, 5);
      assert.equal(body.timelineAndBudget.budget, 'To be confirmed');
    } finally {
      await closeTestServer(server);
    }
  });
});
