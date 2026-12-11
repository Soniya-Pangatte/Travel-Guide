const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { User, RefreshToken } = require('../models');

const SECRET = process.env.JWT_SECRET;
const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;

if (!SECRET) throw new Error('JWT_SECRET must be configured in the server environment.');

function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

exports.REFRESH_COOKIE_NAME = 'bv_refresh_token';
exports.REFRESH_TTL_MS = REFRESH_TTL_MS;
exports.hashToken = hashToken;

exports.generateTokens = (userId) => ({
  access: jwt.sign({ id: userId }, SECRET, { expiresIn: '1h' }),
  refresh: jwt.sign({ id: userId, type: 'refresh', jti: crypto.randomUUID() }, SECRET, { expiresIn: '30d' }),
});

exports.issueSessionTokens = async (userId) => {
  const tokens = exports.generateTokens(userId);
  await RefreshToken.create({
    userId,
    tokenHash: hashToken(tokens.refresh),
    expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
  });
  return tokens;
};

exports.parseCookies = (cookieHeader = '') => {
  const cookies = {};
  if (!cookieHeader) return cookies;
  cookieHeader.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx <= 0) return;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      cookies[key] = decodeURIComponent(val);
    } catch {
      cookies[key] = val;
    }
  });
  return cookies;
};

function resolveCookieSameSite() {
  const configured = String(process.env.COOKIE_SAME_SITE || '').toLowerCase();
  if (['lax', 'strict', 'none'].includes(configured)) {
    return configured;
  }
  return 'lax';
}

exports.setRefreshCookie = (res, refreshToken) => {
  const isProd = process.env.NODE_ENV === 'production';
  const sameSite = resolveCookieSameSite();
  res.cookie(exports.REFRESH_COOKIE_NAME, refreshToken, {
    httpOnly: true,
    secure: isProd || sameSite === 'none',
    sameSite,
    path: '/api/auth',
    maxAge: REFRESH_TTL_MS,
  });
};

exports.clearRefreshCookie = (res) => {
  const isProd = process.env.NODE_ENV === 'production';
  const sameSite = resolveCookieSameSite();
  res.clearCookie(exports.REFRESH_COOKIE_NAME, {
    httpOnly: true,
    secure: isProd || sameSite === 'none',
    sameSite,
    path: '/api/auth',
  });
};

exports.verifyRefreshToken = (token) => {
  const decoded = jwt.verify(token, SECRET);
  if (decoded.type !== 'refresh' || !decoded.id) {
    throw new Error('Invalid refresh token');
  }
  return decoded;
};

exports.authenticate = async (req, res, next) => {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer '))
      return res.status(401).json({ success: false, message: 'Authentication required' });
    const decoded = jwt.verify(header.split(' ')[1], SECRET);
    if (decoded.type === 'refresh')
      return res.status(401).json({ success: false, message: 'Access token required' });
    req.user = await User.findById(decoded.id).select('-password');
    if (!req.user) return res.status(401).json({ success: false, message: 'User not found' });
    next();
  } catch {
    res.status(401).json({ success: false, message: 'Invalid or expired token' });
  }
};

exports.optionalAuth = async (req, res, next) => {
  try {
    const header = req.headers.authorization;
    if (header?.startsWith('Bearer ')) {
      const decoded = jwt.verify(header.split(' ')[1], SECRET);
      if (decoded.type === 'refresh') return next();
      req.user = await User.findById(decoded.id).select('-password');
    }
  } catch {}
  next();
};

exports.requireRole = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user?.role))
    return res.status(403).json({ success: false, message: 'Insufficient permissions' });
  next();
};
