import { Router } from 'express';
import { env } from '../config/env.js';

const router = Router();

router.get('/', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'briefready-api',
    stage: 6,
    timestamp: new Date().toISOString(),
    config: {
      environment: env.NODE_ENV,
      geminiConfigured: env.isGeminiConfigured,
    },
  });
});

export default router;
