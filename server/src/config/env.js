import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverRoot = path.resolve(__dirname, '../..');

// Load server/.env if present (local development).
// On Vercel, environment variables are injected directly via process.env.
// Never log or expose GEMINI_API_KEY.
dotenv.config({ path: path.join(serverRoot, '.env') });

const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
  GEMINI_API_KEY: z.string().optional().default(''),
  GEMINI_MODEL: z.string().min(1).default('gemini-3.5-flash-lite'),
  GEMINI_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120000).default(30000),
});

const parsed = envSchema.safeParse({
  ...process.env,
  GEMINI_API_KEY: process.env.GEMINI_API_KEY?.trim() ?? '',
  GEMINI_MODEL: process.env.GEMINI_MODEL?.trim() || undefined,
  CLIENT_ORIGIN: process.env.CLIENT_ORIGIN?.trim() || undefined,
});

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  if (!process.env.VERCEL) {
    process.exit(1);
  }
}

const data = parsed.success
  ? parsed.data
  : {
      NODE_ENV: 'production',
      PORT: 5000,
      CLIENT_ORIGIN: 'http://localhost:5173',
      GEMINI_API_KEY: process.env.GEMINI_API_KEY?.trim() ?? '',
      GEMINI_MODEL: 'gemini-3.5-flash-lite',
      GEMINI_TIMEOUT_MS: 30000,
    };

export const allowedOrigins = data.CLIENT_ORIGIN.split(',')
  .map((o) => o.trim().replace(/\/$/, ''))
  .filter(Boolean);

export const env = {
  ...data,
  allowedOrigins,
  isGeminiConfigured: Boolean(data.GEMINI_API_KEY.trim()),
};
