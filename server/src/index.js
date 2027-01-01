import app from './app.js';
import { env } from './config/env.js';

app.listen(env.PORT, () => {
  console.log(`BriefReady API listening on http://localhost:${env.PORT}`);
  console.log(`Health check: http://localhost:${env.PORT}/api/health`);
  console.log(
    `Allowed client origin: ${env.CLIENT_ORIGIN} | Gemini configured: ${env.isGeminiConfigured}`,
  );
});
