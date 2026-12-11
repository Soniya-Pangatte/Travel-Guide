const crypto = require('crypto');
const pino = require('pino');

const isTest = process.env.NODE_ENV === 'test';
const level = process.env.LOG_LEVEL || (isTest ? 'silent' : 'info');

const logger = pino({
  level,
  base: { service: 'roveindia-api' },
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'headers.authorization',
      'headers.cookie',
      'password',
      '*.password',
      'token',
      '*.token',
      'refreshToken',
      '*.refreshToken',
      'access',
      '*.access',
      'apiKey',
      '*.apiKey',
      'OPENAI_API_KEY',
      'OPENWEATHER_API_KEY',
      'JWT_SECRET',
    ],
    censor: '[REDACTED]',
  },
});

function requestLogger(req, res, next) {
  const start = performance.now();
  const requestId = req.headers['x-request-id'] || crypto.randomUUID().slice(0, 8);
  req.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);

  res.on('finish', () => {
    const durationMs = Number((performance.now() - start).toFixed(2));
    const logPayload = {
      requestId,
      method: req.method,
      path: req.originalUrl?.split('?')[0] || req.path,
      statusCode: res.statusCode,
      durationMs,
      userRole: req.user?.role || undefined,
    };

    if (res.statusCode >= 500) {
      logger.error(logPayload, 'HTTP request failed');
    } else if (res.statusCode >= 400) {
      logger.warn(logPayload, 'HTTP client error');
    } else {
      logger.info(logPayload, 'HTTP request completed');
    }
  });

  next();
}

module.exports = {
  logger,
  requestLogger,
};
