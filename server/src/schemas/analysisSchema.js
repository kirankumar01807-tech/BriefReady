import { z } from 'zod';
import { Type } from '@google/genai';

export const MAX_REQUEST_LENGTH = 20000;
export const MIN_REQUEST_LENGTH = 10;

export const analyzeRequestSchema = z.object({
  requestText: z
    .string({
      required_error: 'Client request text is required (field: requestText).',
      invalid_type_error: 'Client request text must be a string.',
    })
    .trim()
    .min(
      MIN_REQUEST_LENGTH,
      `Please enter at least ${MIN_REQUEST_LENGTH} characters describing the client request.`,
    )
    .max(
      MAX_REQUEST_LENGTH,
      `Client request must be ${MAX_REQUEST_LENGTH.toLocaleString()} characters or fewer.`,
    ),
});

export const requirementStatusSchema = z.enum(['CONFIRMED', 'UNCLEAR', 'MISSING']);

export const requirementCategorySchema = z.enum([
  'feature',
  'deliverable',
  'technical',
  'design',
  'deadline',
  'responsibility',
  'constraint',
  'other',
]);

export const requirementItemSchema = z.object({
  id: z.string().trim().min(1),
  title: z.string().trim().min(1),
  description: z.string().trim().min(1),
  status: requirementStatusSchema,
  evidence: z.string().trim().optional().default(''),
  reason: z.string().trim().min(1),
  category: requirementCategorySchema.optional().default('other'),
});

export const vagueTermItemSchema = z.union([
  z.string().trim().min(1),
  z.object({
    term: z.string().trim().min(1),
    sentence: z.string().trim().optional().default(''),
    reason: z.string().trim().min(1),
    question: z.string().trim().min(1),
  }),
]);

export const analysisResultSchema = z.object({
  projectOverview: z.string().trim().min(1),
  requirements: z.array(requirementItemSchema).min(1),
  vagueTerms: z.array(vagueTermItemSchema).default([]),
  missingDecisions: z.array(z.string().trim().min(1)).default([]),
  overallSummary: z.string().trim().min(1),
});

/**
 * Gemini structured output JSON schema matching analysisResultSchema (Stage 3).
 */
export const geminiResponseSchema = {
  type: Type.OBJECT,
  properties: {
    projectOverview: {
      type: Type.STRING,
      description:
        'A concise, strictly factual overview summarizing only what the client explicitly requested.',
    },
    requirements: {
      type: Type.ARRAY,
      description:
        'Extracted project requirements covering features, deliverables, technical needs, design needs, deadlines, responsibilities, constraints, vague items, and missing decisions.',
      items: {
        type: Type.OBJECT,
        properties: {
          id: {
            type: Type.STRING,
            description: 'Sequential string ID starting at "1".',
          },
          title: {
            type: Type.STRING,
            description: 'Short clear label for the requirement or missing decision.',
          },
          description: {
            type: Type.STRING,
            description:
              'Concise description grounded only in the client request (no assumed details).',
          },
          status: {
            type: Type.STRING,
            enum: ['CONFIRMED', 'UNCLEAR', 'MISSING'],
            description:
              'CONFIRMED = explicitly stated with verbatim quote; UNCLEAR = present in text but ambiguous/vague; MISSING = important decision not addressed at all.',
          },
          evidence: {
            type: Type.STRING,
            description:
              'Exact verbatim quotation copied character-for-character from the original client request for CONFIRMED or UNCLEAR items. MUST be an empty string "" for MISSING items.',
          },
          reason: {
            type: Type.STRING,
            description:
              'Brief explanation of why this item received its classification.',
          },
          category: {
            type: Type.STRING,
            enum: [
              'feature',
              'deliverable',
              'technical',
              'design',
              'deadline',
              'responsibility',
              'constraint',
              'other',
            ],
          },
        },
        required: ['id', 'title', 'description', 'status', 'evidence', 'reason', 'category'],
      },
    },
    vagueTerms: {
      type: Type.ARRAY,
      description:
        'Contextual ambiguous or subjective expressions found verbatim in the request. Only flag words that create scope ambiguity in their actual context.',
      items: {
        type: Type.OBJECT,
        properties: {
          term: {
            type: Type.STRING,
            description: 'Exact vague word or phrase as written in the client request.',
          },
          sentence: {
            type: Type.STRING,
            description:
              'The exact original sentence from the client request containing the vague term.',
          },
          reason: {
            type: Type.STRING,
            description:
              'Specific explanation of why this expression creates ambiguity in this project context.',
          },
          question: {
            type: Type.STRING,
            description:
              'A concise, actionable clarification question to ask the client.',
          },
        },
        required: ['term', 'sentence', 'reason', 'question'],
      },
    },
    missingDecisions: {
      type: Type.ARRAY,
      description:
        'Important project decisions not addressed anywhere in the request (e.g., budget, exact timeline, mobile responsiveness, hosting, content ownership, payment gateway).',
      items: { type: Type.STRING },
    },
    overallSummary: {
      type: Type.STRING,
      description:
        'Honest summary of brief readiness, highlighting major ambiguities and unaddressed decisions before work begins.',
    },
  },
  required: [
    'projectOverview',
    'requirements',
    'vagueTerms',
    'missingDecisions',
    'overallSummary',
  ],
};
