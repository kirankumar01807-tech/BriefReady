import { Router } from 'express';
import { analyzeRequestSchema } from '../schemas/analysisSchema.js';
import { AnalysisError, analyzeWithGemini } from '../services/geminiService.js';

/**
 * Creates the /api/analyze router.
 * Accepts an optional analyzer function strictly for automated testing.
 */
export function createAnalyzeRouter(analyzeFn = analyzeWithGemini) {
  const router = Router();

  router.post('/', async (req, res) => {
    const parsed = analyzeRequestSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message ?? 'Invalid request payload.',
        issues: parsed.error.flatten().fieldErrors,
      });
    }

    try {
      const analysis = await analyzeFn(parsed.data.requestText);
      return res.status(200).json(analysis);
    } catch (error) {
      if (error instanceof AnalysisError) {
        if (error.retryAfterSeconds) {
          res.set('Retry-After', String(error.retryAfterSeconds));
        }
        return res.status(error.status).json({
          error: error.code,
          message: error.message,
          ...(error.retryAfterSeconds
            ? { retryAfterSeconds: error.retryAfterSeconds }
            : {}),
        });
      }

      console.error('[BriefReady Analyze Error]', error?.name ?? 'Error');
      return res.status(500).json({
        error: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected error occurred while analysing the request.',
      });
    }
  });

  return router;
}

export default createAnalyzeRouter();
