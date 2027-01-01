import { z } from 'zod';
import { Type } from '@google/genai';
import {
  BRIEF_REQUIREMENT_CATEGORIES,
  DELIVERABLE_STATUSES,
  QUESTION_PRIORITIES,
  briefSchema,
} from './briefSchema.js';
import {
  MAX_REQUEST_LENGTH,
  MIN_REQUEST_LENGTH,
} from './analysisSchema.js';

export const clientReplyInputSchema = z.object({
  questionNumber: z.number().int().positive(),
  question: z.string().trim().min(1),
  relatedRequirement: z.string().trim().optional().default(''),
  classification: z.enum(['MISSING', 'UNCLEAR']).optional().default('MISSING'),
  answer: z.string().trim().optional().default(''),
  status: z.enum(['answered', 'pending', 'reopened']).default('pending'),
  associationConfirmed: z.boolean().optional().default(false),
});

export const updateBriefRequestSchema = z.object({
  requestText: z
    .string({ required_error: 'Original client request text is required.' })
    .trim()
    .min(
      MIN_REQUEST_LENGTH,
      `Please enter at least ${MIN_REQUEST_LENGTH} characters describing the client request.`,
    )
    .max(
      MAX_REQUEST_LENGTH,
      `Client request must be ${MAX_REQUEST_LENGTH.toLocaleString()} characters or fewer.`,
    ),
  analysis: z.object({
    projectOverview: z.string().optional().default(''),
    requirements: z.array(z.any()).min(1),
    missingDecisions: z.array(z.string()).optional().default([]),
    vagueTerms: z.array(z.any()).optional().default([]),
  }),
  currentBrief: z.object({
    overview: z.any(),
    requirementsByCategory: z.array(z.any()).default([]),
    deliverables: z.array(z.any()).default([]),
    scope: z.any(),
    clientResponsibilities: z.array(z.any()).default([]),
    timelineAndBudget: z.any(),
    clarificationQuestions: z.array(z.any()).default([]),
  }),
  editedSections: z.record(z.boolean()).optional().default({}),
  clientReplies: z
    .array(clientReplyInputSchema)
    .min(1, 'Please save at least one client reply before updating the brief.'),
});

export const changeLogItemSchema = z.object({
  id: z.string().trim().optional().default(''),
  field: z.string().trim().min(1),
  relatedQuestionNumber: z.number().int().positive(),
  question: z.string().trim().optional().default(''),
  before: z.string().trim().min(1),
  clientReply: z.string().trim().min(1),
  after: z.string().trim().min(1),
});

export const updatedBriefAiSchema = briefSchema.extend({
  requirementsByCategory: z
    .array(
      z.object({
        category: z.enum(BRIEF_REQUIREMENT_CATEGORIES),
        items: z.array(
          z.object({
            id: z.string().trim().min(1),
            title: z.string().trim().min(1),
            description: z.string().trim().min(1),
            status: z.enum(['CONFIRMED', 'UNCLEAR', 'MISSING']),
            evidence: z.string().optional().default(''),
            source: z
              .enum(['original_request', 'client_reply'])
              .optional()
              .default('original_request'),
            replyQuote: z.string().optional().default(''),
            questionNumber: z.number().int().positive().nullable().optional(),
          }),
        ),
      }),
    )
    .default([]),
  deliverables: z
    .array(
      z.object({
        id: z.string().trim().min(1),
        title: z.string().trim().min(1),
        description: z.string().trim().min(1),
        evidence: z.string().optional().default(''),
        status: z.enum(DELIVERABLE_STATUSES),
        source: z
          .enum(['original_request', 'client_reply'])
          .optional()
          .default('original_request'),
        replyQuote: z.string().optional().default(''),
      }),
    )
    .default([]),
  clientResponsibilities: z
    .array(
      z.object({
        id: z.string().trim().min(1),
        title: z.string().trim().min(1),
        description: z.string().trim().min(1),
        evidence: z.string().optional().default(''),
        source: z
          .enum(['original_request', 'client_reply'])
          .optional()
          .default('original_request'),
        replyQuote: z.string().optional().default(''),
      }),
    )
    .default([]),
  timelineAndBudget: z.object({
    deadline: z.string().trim().optional().default('To be confirmed'),
    deadlineEvidence: z.string().optional().default(''),
    deadlineSource: z
      .enum(['original_request', 'client_reply', 'unstated'])
      .optional()
      .default('unstated'),
    budget: z.string().trim().optional().default('To be confirmed'),
    budgetEvidence: z.string().optional().default(''),
    budgetSource: z
      .enum(['original_request', 'client_reply', 'unstated'])
      .optional()
      .default('unstated'),
    milestones: z
      .array(
        z.object({
          title: z.string().trim().min(1),
          timing: z.string().trim().min(1),
          evidence: z.string().optional().default(''),
          source: z
            .enum(['original_request', 'client_reply'])
            .optional()
            .default('original_request'),
        }),
      )
      .default([]),
  }),
  changeLog: z.array(changeLogItemSchema).default([]),
});

export const updateBriefGeminiResponseSchema = {
  type: Type.OBJECT,
  properties: {
    overview: {
      type: Type.OBJECT,
      properties: {
        projectName: { type: Type.STRING },
        projectNameIsProvisional: { type: Type.BOOLEAN },
        purpose: { type: Type.STRING },
        statedObjective: { type: Type.STRING },
        shortDescription: { type: Type.STRING },
      },
      required: [
        'projectName',
        'projectNameIsProvisional',
        'purpose',
        'statedObjective',
        'shortDescription',
      ],
    },
    requirementsByCategory: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          category: { type: Type.STRING, enum: BRIEF_REQUIREMENT_CATEGORIES },
          items: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                title: { type: Type.STRING },
                description: { type: Type.STRING },
                status: {
                  type: Type.STRING,
                  enum: ['CONFIRMED', 'UNCLEAR', 'MISSING'],
                },
                evidence: { type: Type.STRING },
                source: {
                  type: Type.STRING,
                  enum: ['original_request', 'client_reply'],
                },
                replyQuote: { type: Type.STRING },
                questionNumber: { type: Type.INTEGER, nullable: true },
              },
              required: [
                'id',
                'title',
                'description',
                'status',
                'evidence',
                'source',
                'replyQuote',
              ],
            },
          },
        },
        required: ['category', 'items'],
      },
    },
    deliverables: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          title: { type: Type.STRING },
          description: { type: Type.STRING },
          evidence: { type: Type.STRING },
          status: { type: Type.STRING, enum: DELIVERABLE_STATUSES },
          source: {
            type: Type.STRING,
            enum: ['original_request', 'client_reply'],
          },
          replyQuote: { type: Type.STRING },
        },
        required: [
          'id',
          'title',
          'description',
          'evidence',
          'status',
          'source',
          'replyQuote',
        ],
      },
    },
    scope: {
      type: Type.OBJECT,
      properties: {
        included: { type: Type.ARRAY, items: { type: Type.STRING } },
        excluded: { type: Type.ARRAY, items: { type: Type.STRING } },
        unresolved: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
      required: ['included', 'excluded', 'unresolved'],
    },
    clientResponsibilities: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          title: { type: Type.STRING },
          description: { type: Type.STRING },
          evidence: { type: Type.STRING },
          source: {
            type: Type.STRING,
            enum: ['original_request', 'client_reply'],
          },
          replyQuote: { type: Type.STRING },
        },
        required: ['id', 'title', 'description', 'evidence', 'source', 'replyQuote'],
      },
    },
    timelineAndBudget: {
      type: Type.OBJECT,
      properties: {
        deadline: { type: Type.STRING },
        deadlineEvidence: { type: Type.STRING },
        deadlineSource: {
          type: Type.STRING,
          enum: ['original_request', 'client_reply', 'unstated'],
        },
        budget: { type: Type.STRING },
        budgetEvidence: { type: Type.STRING },
        budgetSource: {
          type: Type.STRING,
          enum: ['original_request', 'client_reply', 'unstated'],
        },
        milestones: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              timing: { type: Type.STRING },
              evidence: { type: Type.STRING },
              source: {
                type: Type.STRING,
                enum: ['original_request', 'client_reply'],
              },
            },
            required: ['title', 'timing', 'evidence', 'source'],
          },
        },
      },
      required: [
        'deadline',
        'deadlineEvidence',
        'deadlineSource',
        'budget',
        'budgetEvidence',
        'budgetSource',
        'milestones',
      ],
    },
    clarificationQuestions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          number: { type: Type.INTEGER },
          question: { type: Type.STRING },
          reason: { type: Type.STRING },
          relatedRequirement: { type: Type.STRING },
          priority: { type: Type.STRING, enum: QUESTION_PRIORITIES },
          classification: { type: Type.STRING, enum: ['MISSING', 'UNCLEAR'] },
        },
        required: [
          'number',
          'question',
          'reason',
          'relatedRequirement',
          'priority',
          'classification',
        ],
      },
    },
    changeLog: {
      type: Type.ARRAY,
      description:
        'Explicit before-and-after record of every update driven by an answered client reply. Leave empty if nothing changed.',
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          field: { type: Type.STRING },
          relatedQuestionNumber: { type: Type.INTEGER },
          question: { type: Type.STRING },
          before: { type: Type.STRING },
          clientReply: {
            type: Type.STRING,
            description:
              'Exact verbatim quote copied from the client’s saved reply.',
          },
          after: { type: Type.STRING },
        },
        required: [
          'id',
          'field',
          'relatedQuestionNumber',
          'question',
          'before',
          'clientReply',
          'after',
        ],
      },
    },
  },
  required: [
    'overview',
    'requirementsByCategory',
    'deliverables',
    'scope',
    'clientResponsibilities',
    'timelineAndBudget',
    'clarificationQuestions',
    'changeLog',
  ],
};
