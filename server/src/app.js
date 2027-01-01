import express from 'express';
import cors from 'cors';
import { env } from './config/env.js';
import healthRouter from './routes/health.js';
import { createAnalyzeRouter } from './routes/analyze.js';
import { createBriefRouter } from './routes/brief.js';
import { createBriefUpdateRouter } from './routes/briefUpdate.js';

function isAllowedOrigin(origin, req) {
  if (!origin) return true;
  const normalized = origin.replace(/\/$/, '');

  if (env.allowedOrigins.includes(normalized)) return true;

  const requestHost = String(req.headers['x-forwarded-host'] || req.headers.host || '')
    .split(',')[0]
    .trim();
  if (
    requestHost &&
    (normalized === `https://${requestHost}` || normalized === `http://${requestHost}`)
  ) {
    return true;
  }

  if (process.env.VERCEL_URL && normalized === `https://${process.env.VERCEL_URL}`) {
    return true;
  }
  if (
    process.env.VERCEL_PROJECT_PRODUCTION_URL &&
    normalized === `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  ) {
    return true;
  }

  return false;
}

export function createApp({ analyzeFn, generateBriefFn, updateBriefFn } = {}) {
  const app = express();

  app.use((req, res, next) =>
    cors({
      origin(origin, callback) {
        return callback(null, isAllowedOrigin(origin, req));
      },
      methods: ['GET', 'POST', 'OPTIONS'],
      allowedHeaders: ['Content-Type'],
    })(req, res, next),
  );
  app.use(express.json({ limit: '1mb' }));

  // API routes (mount /api/brief/update before /api/brief)
  app.use('/api/health', healthRouter);
  app.use('/api/analyze', createAnalyzeRouter(analyzeFn));
  app.use('/api/brief/update', createBriefUpdateRouter(updateBriefFn));
  app.use('/api/brief', createBriefRouter(generateBriefFn));

  // 404 handler for unknown API routes
  app.use('/api', (_req, res) => {
    res.status(404).json({
      error: 'NOT_FOUND',
      message: 'API endpoint not found.',
    });
  });

  // Centralised error handler
  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err?.type === 'entity.parse.failed') {
      return res.status(400).json({
        error: 'INVALID_JSON',
        message: 'Request body must be valid JSON.',
      });
    }

    console.error('[BriefReady Server Error]', err?.name ?? 'Error');
    return res.status(500).json({
      error: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected server error occurred.',
    });
  });

  return app;
}

const app = createApp();

export default app;
