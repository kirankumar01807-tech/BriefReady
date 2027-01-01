import { z } from 'zod';
import { Type } from '@google/genai';
import {
  MAX_REQUEST_LENGTH,
  MIN_REQUEST_LENGTH,
  requirementStatusSchema,
} from './analysisSchema.js';

export const BRIEF_REQUIREMENT_CATEGORIES = [
  'Functional requirements',
  'Non-functional requirements',
  'Design and UI requirements',
  'Technical requirements',
  'Content and assets',
];

export const DELIVERABLE_STATUSES = [
  'Confirmed',
  'Needs clarification',
  'To be confirmed',
];

export const QUESTION_PRIORITIES = ['Critical', 'High', 'Medium'];

export const generateBriefRequestSchema = z.object({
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
    requirements: z
      .array(
        z.object({
          id: z.string().trim().min(1),
          title: z.string().trim().min(1),
          description: z.string().trim().min(1),
          status: requirementStatusSchema,
          evidence: z.string().optional().default(''),
          reason: z.string().optional().default(''),
          category: z.string().optional().default('other'),
        }),
      )
      .min(1, 'At least one analysed requirement is required to generate a brief.'),
    missingDecisions: z.array(z.string()).optional().default([]),
    vagueTerms: z.array(z.any()).optional().default([]),
  }),
});

export const briefSchema = z.object({
  overview: z.object({
    projectName: z.string().trim().min(1),
    projectNameIsProvisional: z.boolean().optional().default(true),
    purpose: z.string().trim().min(1),
    statedObjective: z.string().trim().min(1),
    shortDescription: z.string().trim().min(1),
  }),
  requirementsByCategory: z
    .array(
      z.object({
        category: z.enum(BRIEF_REQUIREMENT_CATEGORIES),
        items: z.array(
          z.object({
            id: z.string().trim().min(1),
            title: z.string().trim().min(1),
            description: z.string().trim().min(1),
            status: requirementStatusSchema,
            evidence: z.string().optional().default(''),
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
      }),
    )
    .default([]),
  scope: z.object({
    included: z.array(z.string().trim().min(1)).default([]),
    excluded: z.array(z.string().trim().min(1)).default([]),
    unresolved: z.array(z.string().trim().min(1)).default([]),
  }),
  clientResponsibilities: z
    .array(
      z.object({
        id: z.string().trim().min(1),
        title: z.string().trim().min(1),
        description: z.string().trim().min(1),
        evidence: z.string().optional().default(''),
      }),
    )
    .default([]),
  timelineAndBudget: z.object({
    deadline: z.string().trim().optional().default('To be confirmed'),
    deadlineEvidence: z.string().optional().default(''),
    budget: z.string().trim().optional().default('To be confirmed'),
    budgetEvidence: z.string().optional().default(''),
    milestones: z
      .array(
        z.object({
          title: z.string().trim().min(1),
          timing: z.string().trim().min(1),
          evidence: z.string().optional().default(''),
        }),
      )
      .default([]),
  }),
  clarificationQuestions: z
    .array(
      z.object({
        number: z.number().int().positive().optional(),
        question: z.string().trim().min(1),
        reason: z.string().trim().min(1),
        relatedRequirement: z.string().trim().min(1),
        priority: z.enum(QUESTION_PRIORITIES),
        classification: z.enum(['MISSING', 'UNCLEAR']),
      }),
    )
    .default([]),
});

export const briefGeminiResponseSchema = {
  type: Type.OBJECT,
  properties: {
    overview: {
      type: Type.OBJECT,
      properties: {
        projectName: {
          type: Type.STRING,
          description:
            'Exact project name if stated by client; otherwise a clear temporary label like "Untitled Website Project".',
        },
        projectNameIsProvisional: {
          type: Type.BOOLEAN,
          description: 'True if no project name was provided in the request.',
        },
        purpose: {
          type: Type.STRING,
          description: 'Why the project exists, grounded strictly in the client request.',
        },
        statedObjective: {
          type: Type.STRING,
          description: 'The client’s stated goal or objective, with no invented KPIs.',
        },
        shortDescription: {
          type: Type.STRING,
          description: 'Concise 1-2 sentence factual project description.',
        },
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
      description:
        'Organize requirements only into supported categories. Omit any category with no supporting evidence.',
      items: {
        type: Type.OBJECT,
        properties: {
          category: {
            type: Type.STRING,
            enum: BRIEF_REQUIREMENT_CATEGORIES,
          },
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
                evidence: {
                  type: Type.STRING,
                  description:
                    'Exact verbatim quote from original client request, or "" for MISSING.',
                },
              },
              required: ['id', 'title', 'description', 'status', 'evidence'],
            },
          },
        },
        required: ['category', 'items'],
      },
    },
    deliverables: {
      type: Type.ARRAY,
      description:
        'Actionable checklist of expected deliverables grounded strictly in the request.',
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          title: { type: Type.STRING },
          description: { type: Type.STRING },
          evidence: {
            type: Type.STRING,
            description: 'Exact verbatim quote from original request, or "" if unstated.',
          },
          status: {
            type: Type.STRING,
            enum: DELIVERABLE_STATUSES,
          },
        },
        required: ['id', 'title', 'description', 'evidence', 'status'],
      },
    },
    scope: {
      type: Type.OBJECT,
      properties: {
        included: {
          type: Type.ARRAY,
          description: 'Features explicitly included in the request.',
          items: { type: Type.STRING },
        },
        excluded: {
          type: Type.ARRAY,
          description:
            'Features EXPLICITLY excluded by the client. MUST be [] if none are explicitly excluded — NEVER invent exclusions.',
          items: { type: Type.STRING },
        },
        unresolved: {
          type: Type.ARRAY,
          description: 'Important scope decisions that remain unresolved.',
          items: { type: Type.STRING },
        },
      },
      required: ['included', 'excluded', 'unresolved'],
    },
    clientResponsibilities: {
      type: Type.ARRAY,
      description:
        'ONLY responsibilities explicitly stated by the client (e.g. providing photos/content). MUST be [] if none stated.',
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          title: { type: Type.STRING },
          description: { type: Type.STRING },
          evidence: {
            type: Type.STRING,
            description: 'Exact verbatim quote showing the client accepted this responsibility.',
          },
        },
        required: ['id', 'title', 'description', 'evidence'],
      },
    },
    timelineAndBudget: {
      type: Type.OBJECT,
      properties: {
        deadline: {
          type: Type.STRING,
          description:
            'Exact deadline/timeframe if stated, otherwise literally "To be confirmed".',
        },
        deadlineEvidence: {
          type: Type.STRING,
          description: 'Exact verbatim quote if stated, otherwise "".',
        },
        budget: {
          type: Type.STRING,
          description: 'Exact budget if stated, otherwise literally "To be confirmed".',
        },
        budgetEvidence: {
          type: Type.STRING,
          description: 'Exact verbatim quote if stated, otherwise "".',
        },
        milestones: {
          type: Type.ARRAY,
          description:
            'Explicitly stated milestones only. MUST be [] if none are stated.',
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              timing: { type: Type.STRING },
              evidence: { type: Type.STRING },
            },
            required: ['title', 'timing', 'evidence'],
          },
        },
      },
      required: [
        'deadline',
        'deadlineEvidence',
        'budget',
        'budgetEvidence',
        'milestones',
      ],
    },
    clarificationQuestions: {
      type: Type.ARRAY,
      description:
        'At most 5 non-repetitive, high-impact clarification questions derived from MISSING or UNCLEAR items, ordered Critical -> High -> Medium.',
      items: {
        type: Type.OBJECT,
        properties: {
          number: { type: Type.INTEGER },
          question: { type: Type.STRING },
          reason: { type: Type.STRING },
          relatedRequirement: { type: Type.STRING },
          priority: {
            type: Type.STRING,
            enum: QUESTION_PRIORITIES,
          },
          classification: {
            type: Type.STRING,
            enum: ['MISSING', 'UNCLEAR'],
          },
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
  },
  required: [
    'overview',
    'requirementsByCategory',
    'deliverables',
    'scope',
    'clientResponsibilities',
    'timelineAndBudget',
    'clarificationQuestions',
  ],
};
