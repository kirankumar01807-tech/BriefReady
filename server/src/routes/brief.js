import { Router } from 'express';
import { generateBriefRequestSchema } from '../schemas/briefSchema.js';
import { generateBriefWithGemini } from '../services/briefService.js';
import { AnalysisError } from '../services/geminiService.js';

/**
 * Creates the /api/brief router.
 * Accepts an optional generator function strictly for automated testing.
 */
export function createBriefRouter(generateBriefFn = generateBriefWithGemini) {
  const router = Router();

  router.post('/', async (req, res) => {
    const parsed = generateBriefRequestSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message ?? 'Invalid brief generation payload.',
        issues: parsed.error.flatten().fieldErrors,
      });
    }

    try {
      const brief = await generateBriefFn(
        parsed.data.requestText,
        parsed.data.analysis,
      );
      return res.status(200).json(brief);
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

      console.error('[BriefReady Brief Error]', error?.name ?? 'Error');
      return res.status(500).json({
        error: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected error occurred while generating the project brief.',
      });
    }
  });

  return router;
}

export default createBriefRouter();
