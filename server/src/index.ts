import { createApp } from './app.js';
import { connectDatabase } from './config/database.js';
import { env } from './config/env.js';
import { logger } from './utils/logger.js';

async function main() {
  await connectDatabase();
  const app = createApp();

  app.listen(env.PORT, () => {
    logger.info('server_started', {
      port: env.PORT,
      demoMode: env.DEMO_MODE,
      env: env.NODE_ENV,
    });
  });
}

main().catch((err) => {
  logger.error('server_startup_failed', { error: err.message });
  process.exit(1);
});
