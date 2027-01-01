import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseAndVerifyUpdatedBrief } from '../src/services/briefUpdateService.js';
import {
  assessReplyAssociation,
  detectTopics,
} from '../src/utils/replyAssociation.js';

const QUESTIONS = [
  {
    number: 1,
    question: 'Which payment gateway should be integrated?',
    reason: 'Payment processor is not stated in the request.',
    relatedRequirement: 'Payment gateway',
    priority: 'Critical',
    classification: 'MISSING',
  },
  {
    number: 2,
    question: 'Do you have a preferred technology stack, platform, or CMS (e.g. Shopify, WooCommerce, custom build)?',
    reason: 'Platform choice shapes architecture and timeline.',
    relatedRequirement: 'Platform / Tech stack',
    priority: 'High',
    classification: 'MISSING',
  },
  {
    number: 3,
    question: 'What exact target launch date do you mean by "quickly"?',
    reason: 'Timeline is vague and lacks a concrete date.',
    relatedRequirement: 'Deadline',
    priority: 'High',
    classification: 'UNCLEAR',
  },
];

describe('Stage 6: Question-to-Reply Association Safeguards', () => {
  it('1. accepts matching question-answer association without warning', () => {
    const res = assessReplyAssociation(
      {
        questionNumber: QUESTIONS[0].number,
        question: QUESTIONS[0].question,
        relatedRequirement: QUESTIONS[0].relatedRequirement,
        answer: 'We will use Razorpay for online payments.',
        status: 'answered',
      },
      QUESTIONS,
    );

    assert.equal(res.status, 'matched');
    assert.ok(res.answerTopics.includes('payment'));
    assert.equal(res.suggestedQuestionNumber, null);
  });

  it('2. detects unrelated deadline reply placed under a tech-stack question and suggests Q3', () => {
    const res = assessReplyAssociation(
      {
        questionNumber: QUESTIONS[1].number,
        question: QUESTIONS[1].question,
        relatedRequirement: QUESTIONS[1].relatedRequirement,
        answer: 'Target launch is 30 April 2027.',
        status: 'answered',
      },
      QUESTIONS,
    );

    assert.equal(res.status, 'mismatch');
    assert.ok(res.answerTopics.includes('timeline'));
    assert.ok(res.questionTopics.includes('tech_stack'));
    assert.equal(res.suggestedQuestionNumber, 3);
    assert.match(res.reason, /Timeline \/ Deadline/i);
    assert.match(res.reason, /Q3/);
  });

  it('3. respects manual reviewer confirmation overriding a flagged mismatch', () => {
    const res = assessReplyAssociation(
      {
        questionNumber: QUESTIONS[1].number,
        question: QUESTIONS[1].question,
        relatedRequirement: QUESTIONS[1].relatedRequirement,
        answer: 'Target launch is 30 April 2027.',
        status: 'answered',
        associationConfirmed: true,
      },
      QUESTIONS,
    );

    assert.equal(res.status, 'confirmed');
  });

  it('4. avoids false positives on short generic replies ("No preference", "TBD", "Yes")', () => {
    const res = assessReplyAssociation(
      {
        questionNumber: QUESTIONS[1].number,
        question: QUESTIONS[1].question,
        relatedRequirement: QUESTIONS[1].relatedRequirement,
        answer: 'No preference yet',
        status: 'answered',
      },
      QUESTIONS,
    );
    assert.equal(res.status, 'matched');
  });

  it('5. preserves mismatched client answer in briefUpdateService and flags changeLog entry instead of silently misattributing', () => {
    const requestText =
      'I need a clothing website with shopping cart. Launch quickly.';
    const currentBrief = {
      overview: {
        projectName: 'Store',
        projectNameIsProvisional: true,
        purpose: 'Sell clothes.',
        statedObjective: 'Online store.',
        shortDescription: 'Clothing site.',
      },
      requirementsByCategory: [],
      deliverables: [],
      scope: { included: ['Shopping cart'], excluded: [], unresolved: ['Deadline', 'Tech stack'] },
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
      clarificationQuestions: QUESTIONS,
    };

    const replies = [
      {
        questionNumber: QUESTIONS[1].number,
        question: QUESTIONS[1].question,
        relatedRequirement: QUESTIONS[1].relatedRequirement,
        classification: QUESTIONS[1].classification,
        answer: 'Target launch is 30 April 2027.',
        status: 'answered',
      },
    ];

    const aiJson = JSON.stringify({
      ...currentBrief,
      timelineAndBudget: {
        deadline: '30 April 2027',
        deadlineEvidence: 'Target launch is 30 April 2027.',
        deadlineSource: 'client_reply',
        budget: 'To be confirmed',
        budgetEvidence: '',
        budgetSource: 'unstated',
        milestones: [],
      },
      changeLog: [
        {
          id: 'c1',
          field: 'Target deadline',
          relatedQuestionNumber: 2,
          question: QUESTIONS[1].question,
          before: 'To be confirmed',
          clientReply: 'Target launch is 30 April 2027.',
          after: '30 April 2027',
        },
      ],
    });

    const updated = parseAndVerifyUpdatedBrief(aiJson, {
      requestText,
      currentBrief,
      editedSections: {},
      clientReplies: replies,
    });

    // Client answer is NEVER discarded!
    assert.equal(updated.timelineAndBudget.deadline, '30 April 2027');
    assert.equal(updated.changeLog.length, 1);
    // Explicitly flagged as mismatch with suggestion Q3!
    assert.equal(updated.changeLog[0].associationStatus, 'mismatch');
    assert.equal(updated.changeLog[0].suggestedQuestionNumber, 3);
    assert.match(updated.changeLog[0].question, /Unmatched reply recorded under Q2/i);
    assert.equal(updated.meta.mismatchedReplyCount, 1);
    assert.equal(updated.replyAssociations[0].status, 'mismatch');
    assert.ok(detectTopics('Shopify custom build').includes('tech_stack'));
  });
});
