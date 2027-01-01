import app from '../server/src/app.js';

/**
 * Vercel Serverless Function entry point.
 * Reuses the exact Express app powering local development so all API routes
 * (/api/health, /api/analyze, /api/brief, /api/brief/update) behave identically
 * in production and keep GEMINI_API_KEY strictly server-side.
 */
export default app;
