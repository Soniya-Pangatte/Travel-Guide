require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const createApp = require('./app');
const { logger } = require('./utils/logger');
const { initErrorMonitoring } = require('./utils/monitoring');
const { closeCacheConnections } = require('./services/cacheService');
const { closeQueues } = require('./services/queueService');
const { startScheduledSync, stopScheduledSync } = require('./services/syncService');

initErrorMonitoring();
const app = createApp();
const PORT = process.env.PORT || 5000;

connectDB()
  .then(() => {
    const server = app.listen(PORT, () => {
      logger.info({ port: PORT }, 'RoveIndia API server started');
      startScheduledSync();
    });

    async function shutdown(signal) {
      logger.info({ signal }, 'Shutting down RoveIndia API gracefully');
      stopScheduledSync();
      server.close(async () => {
        await Promise.all([
          closeQueues(),
          closeCacheConnections(),
          mongoose.disconnect().catch(() => {}),
        ]);
        process.exit(0);
      });
    }

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
  })
  .catch((err) => {
    logger.error({ err: err.message }, 'Failed to connect DB during startup');
    process.exit(1);
  });
