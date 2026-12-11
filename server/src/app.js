const fs = require('fs');
const path = require('path');
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const swaggerUi = require('swagger-ui-express');
const openApiSpec = require('./docs/openapi');
const { logger, requestLogger } = require('./utils/logger');
const { captureException } = require('./utils/monitoring');
const { getCacheStatus } = require('./services/cacheService');
const { getQueueEvaluation } = require('./services/queueService');

function stripDangerousOperators(value) {
  if (Array.isArray(value)) {
    return value.map(stripDangerousOperators);
  }
  if (value && typeof value === 'object' && !(value instanceof Date) && !Buffer.isBuffer(value)) {
    const clean = {};
    for (const [k, v] of Object.entries(value)) {
      if (k.startsWith('$') || k.includes('.')) continue;
      clean[k] = stripDangerousOperators(v);
    }
    return clean;
  }
  return value;
}

function sanitizeNoSqlInput(req, res, next) {
  if (req.query && typeof req.query === 'object') {
    req.query = stripDangerousOperators(req.query);
  }
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    req.body = stripDangerousOperators(req.body);
  }
  next();
}

function createApp() {
  const app = express();
  const isProduction = process.env.NODE_ENV === 'production';
  const isTest = process.env.NODE_ENV === 'test';
  if (isProduction) {
    app.set('trust proxy', 1);
  }
  const frontendOrigin = process.env.FRONTEND_URL || (isProduction ? '' : 'http://localhost:5173');
  const jwtSecret = process.env.JWT_SECRET || '';

  if (!frontendOrigin) throw new Error('FRONTEND_URL must be configured in production.');
  if (frontendOrigin === '*') throw new Error('FRONTEND_URL must be a specific origin.');
  if (isProduction && Buffer.byteLength(jwtSecret, 'utf8') < 32) {
    throw new Error('JWT_SECRET must contain at least 32 bytes in production.');
  }
  if (isProduction) {
    let parsedOrigin;
    try {
      parsedOrigin = new URL(frontendOrigin);
    } catch {
      throw new Error('FRONTEND_URL must be a valid origin in production.');
    }
    if (!['http:', 'https:'].includes(parsedOrigin.protocol) || parsedOrigin.origin !== frontendOrigin) {
      throw new Error('FRONTEND_URL must be a valid origin in production.');
    }
  }

  // ── Security & Performance ───────────────────────────────────
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        imgSrc: [
          "'self'",
          'data:',
          'blob:',
          'https://images.unsplash.com',
          'https://openweathermap.org',
          'https://*.tile.openstreetmap.org',
          'https://places.googleapis.com',
          'https://*.googleusercontent.com',
          'https://upload.wikimedia.org',
        ],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        connectSrc: ["'self'"],
      },
    },
  }));
  app.use(compression());
  app.use(cors({
    origin: frontendOrigin,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  }));
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(sanitizeNoSqlInput);
  app.use(requestLogger);

  // ── Rate Limiters ─────────────────────────────────────────────
  const globalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: isTest ? 5000 : 300,
    standardHeaders: true,
    legacyHeaders: false,
  });
  const aiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: Number(process.env.AI_RATE_LIMIT_MAX) || (isTest ? 500 : 10),
    message: { success: false, message: 'AI rate limit: 10 requests/minute' },
  });
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: isTest ? 500 : 20,
    message: { success: false, message: 'Too many auth attempts' },
  });

  app.use('/api/', globalLimiter);
  app.use('/api/ai/', aiLimiter);
  app.use('/api/auth/login', authLimiter);
  app.use('/api/auth/register', authLimiter);
  app.use('/api/auth/refresh', authLimiter);

  // ── Routes ────────────────────────────────────────────────────
  app.use('/api/auth', require('./routes/auth'));
  app.use('/api/states', require('./routes/states'));
  app.use('/api/places', require('./routes/places'));
  app.use('/api/destinations', require('./routes/destinations'));
  app.use('/api/hotels', require('./routes/hotels'));
  app.use('/api/guides', require('./routes/guides'));
  app.use('/api/ai', require('./routes/ai'));
  app.use('/api/trips', require('./routes/trips'));
  app.use('/api/saved', require('./routes/saved'));
  app.use('/api/weather', require('./routes/weather'));
  app.use('/api/routes', require('./routes/routes'));
  app.use('/api/reviews', require('./routes/reviews'));
  app.use('/api/uploads', require('./routes/uploads'));
  app.use('/api/notifications', require('./routes/notifications'));
  app.use('/api/admin', require('./routes/admin'));

  // ── API Documentation (OpenAPI / Swagger UI) ──────────────────
  app.get('/api-docs.json', (_, res) => res.json(openApiSpec));
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openApiSpec, { explorer: true }));

  // Serve validated uploaded travel photos securely
  app.use('/uploads/photos', express.static(path.join(__dirname, '../uploads/photos'), {
    fallthrough: false,
    setHeaders: (res) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=86400');
    },
  }));

  // ── Health & Readiness Checks ─────────────────────────────────
  app.get('/health', (_, res) => res.json({
    status: 'ok',
    service: 'RoveIndia API',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    cache: {
      backend: getCacheStatus().backend,
      connected: getCacheStatus().connected,
    },
    queues: getQueueEvaluation(),
  }));

  app.get('/health/ready', (_, res) => {
    const dbReady = mongoose.connection.readyState === 1;
    res.status(dbReady ? 200 : 503).json({
      status: dbReady ? 'ready' : 'degraded',
      database: dbReady ? 'connected' : 'disconnected',
    });
  });

  // Serve static frontend (if bundled into server/public) or API status fallback
  const publicDir = path.join(__dirname, '../public');
  const publicIndex = path.join(publicDir, 'index.html');
  app.use(express.static(publicDir));
  app.get('/', (_, res) => {
    if (fs.existsSync(publicIndex)) {
      return res.sendFile(publicIndex);
    }
    return res.json({ status: 'ok', service: 'RoveIndia API', docs: '/api-docs' });
  });

  // ── 404 Handler ───────────────────────────────────────────────
  app.use((req, res) => res.status(404).json({ success: false, message: 'Route not found' }));

  // ── Global Error Handler ──────────────────────────────────────
  app.use((err, req, res, next) => {
    let status = Number.isInteger(err.status) && err.status >= 400 && err.status < 600 ? err.status : 500;
    let message = err.message || 'Internal server error';

    if (err.type === 'entity.too.large' || err.status === 413) {
      status = 413;
      message = 'Uploaded payload exceeds the 2 MB limit.';
    } else if (err.name === 'CastError') {
      status = 404;
      message = 'Resource not found';
    } else if (err.name === 'ValidationError') {
      status = 400;
      message = Object.values(err.errors || {}).map((e) => e.message).join('. ') || 'Validation error';
    } else if (isProduction && status >= 500) {
      message = 'Internal server error';
    }

    if (status >= 500) {
      captureException(err, { requestId: req.requestId, path: req.path, method: req.method });
    }
    logger.error({ requestId: req.requestId, status, path: req.path, message }, 'Express error handled');
    res.status(status).json({
      success: false,
      message,
      ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
    });
  });

  return app;
}

module.exports = createApp;
