import app from './app.js';
import { env } from './config/env.js';

// Run the HTTP listener locally; on Vercel serverless, export the Express app directly.
if (!process.env.VERCEL) {
  app.listen(env.PORT, () => {
    console.log(`BriefReady API listening on http://localhost:${env.PORT}`);
    console.log(`Health check: http://localhost:${env.PORT}/api/health`);
    console.log(
      `Allowed client origin: ${env.CLIENT_ORIGIN} | Gemini configured: ${env.isGeminiConfigured}`,
    );
  });
}

export default app;
