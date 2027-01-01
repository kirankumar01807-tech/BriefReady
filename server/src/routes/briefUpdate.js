import { Router } from 'express';
import { updateBriefRequestSchema } from '../schemas/briefUpdateSchema.js';
import { updateBriefWithGemini } from '../services/briefUpdateService.js';
import { AnalysisError } from '../services/geminiService.js';

/**
 * Creates the /api/brief/update router.
 * Accepts an optional update function strictly for automated testing.
 */
export function createBriefUpdateRouter(updateFn = updateBriefWithGemini) {
  const router = Router();

  router.post('/', async (req, res) => {
    const parsed = updateBriefRequestSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        error: 'VALIDATION_ERROR',
        message:
          parsed.error.issues[0]?.message ?? 'Invalid brief update payload.',
        issues: parsed.error.flatten().fieldErrors,
      });
    }

    try {
      const updatedBrief = await updateFn(parsed.data);
      return res.status(200).json(updatedBrief);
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

      console.error('[BriefReady Brief Update Error]', error?.name ?? 'Error');
      return res.status(500).json({
        error: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected error occurred while updating the project brief.',
      });
    }
  });

  return router;
}

export default createBriefUpdateRouter();
