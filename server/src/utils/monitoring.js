const { logger } = require('./logger');

let sentryClient = null;
let initialized = false;

function initErrorMonitoring() {
  if (initialized) return Boolean(sentryClient);
  initialized = true;

  const dsn = process.env.SENTRY_DSN;
  if (!dsn) return false;

  try {
    // Optional dependency: works cleanly without bundling heavy SDK unless installed in deployment
    // eslint-disable-next-line global-require, import/no-extraneous-dependencies
    const Sentry = require('@sentry/node');
    Sentry.init({
      dsn,
      environment: process.env.NODE_ENV || 'development',
      tracesSampleRate: Number(process.env.SENTRY_TRACES_SAMPLE_RATE) || 0.1,
    });
    sentryClient = Sentry;
    logger.info('Sentry error monitoring initialized');
    return true;
  } catch {
    logger.warn('SENTRY_DSN configured but @sentry/node package is not installed; continuing with Pino logging');
    return false;
  }
}

function captureException(err, context = {}) {
  if (!sentryClient || !err) return;
  try {
    sentryClient.captureException(err, { extra: context });
  } catch {
    // Never allow telemetry failure to interrupt request error handling
  }
}

module.exports = {
  initErrorMonitoring,
  captureException,
};
