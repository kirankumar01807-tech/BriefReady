import express from 'express';
import cors from 'cors';
import { env } from './config/env.js';
import healthRouter from './routes/health.js';
import { createAnalyzeRouter } from './routes/analyze.js';
import { createBriefRouter } from './routes/brief.js';
import { createBriefUpdateRouter } from './routes/briefUpdate.js';

export function createApp({ analyzeFn, generateBriefFn, updateBriefFn } = {}) {
  const app = express();

  app.use(
    cors({
      origin: env.CLIENT_ORIGIN,
      methods: ['GET', 'POST', 'OPTIONS'],
      allowedHeaders: ['Content-Type'],
    }),
  );

  app.use(express.json({ limit: '1mb' }));

  // API routes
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
