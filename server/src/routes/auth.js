// ═══════════════════════════════════════════
// server/src/routes/auth.js
// ═══════════════════════════════════════════
const authRouter = require('express').Router();
const bcrypt = require('bcryptjs');
const { body } = require('express-validator');
const { User, RefreshToken } = require('../models');
const {
  REFRESH_COOKIE_NAME,
  authenticate,
  clearRefreshCookie,
  hashToken,
  issueSessionTokens,
  parseCookies,
  setRefreshCookie,
  verifyRefreshToken,
} = require('../middleware/auth');
const { sendValidationErrors } = require('../utils/validation');

function sanitizeUser(user) {
  return {
    id: user._id,
    _id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    avatar: user.avatar,
    bio: user.bio,
    phone: user.phone,
    preferences: user.preferences || [],
    createdAt: user.createdAt,
  };
}

function isOriginAllowed(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  const expected = process.env.FRONTEND_URL || 'http://localhost:5173';
  return origin === expected;
}

authRouter.post(
  '/register',
  [
    body('name').isString().trim().notEmpty().withMessage('Name is required').isLength({ max: 100 }),
    body('email').isString().trim().isEmail().withMessage('Valid email is required').normalizeEmail(),
    body('password')
      .isString()
      .isLength({ min: 6, max: 72 })
      .withMessage('Password must be 6 to 72 characters')
      .custom((value) => Buffer.byteLength(value, 'utf8') <= 72),
  ],
  async (req, res) => {
    if (sendValidationErrors(req, res)) return;
    try {
      const { name, email, password } = req.body;
      if (await User.findOne({ email })) {
        return res.status(409).json({ success: false, message: 'Email already registered' });
      }
      const user = await User.create({ name, email, password: await bcrypt.hash(password, 12) });
      const tokens = await issueSessionTokens(user._id);
      setRefreshCookie(res, tokens.refresh);
      res.status(201).json({ success: true, tokens, user: sanitizeUser(user) });
    } catch (err) {
      if (err.code === 11000) {
        return res.status(409).json({ success: false, message: 'Email already registered' });
      }
      console.error('Registration failed:', err.message);
      res.status(500).json({ success: false, message: 'Unable to create your account.' });
    }
  },
);

authRouter.post(
  '/login',
  [
    body('email').isString().trim().isEmail().withMessage('Valid email is required').normalizeEmail(),
    body('password')
      .isString()
      .notEmpty()
      .withMessage('Password is required')
      .custom((value) => Buffer.byteLength(value, 'utf8') <= 72),
  ],
  async (req, res) => {
    if (sendValidationErrors(req, res)) return;
    try {
      const { email, password } = req.body;
      const user = await User.findOne({ email });
      if (!user || !(await bcrypt.compare(password, user.password))) {
        return res.status(401).json({ success: false, message: 'Invalid credentials' });
      }
      const tokens = await issueSessionTokens(user._id);
      setRefreshCookie(res, tokens.refresh);
      res.json({ success: true, tokens, user: sanitizeUser(user) });
    } catch (err) {
      console.error('Login failed:', err.message);
      res.status(500).json({ success: false, message: 'Unable to sign in right now.' });
    }
  },
);

authRouter.post('/refresh', async (req, res) => {
  try {
    const cookies = parseCookies(req.headers.cookie);
    const bodyToken = typeof req.body?.refreshToken === 'string' ? req.body.refreshToken : '';
    const cookieToken = cookies[REFRESH_COOKIE_NAME] || '';
    const incomingToken = bodyToken || cookieToken;

    if (!bodyToken && cookieToken && !isOriginAllowed(req)) {
      return res.status(403).json({ success: false, message: 'Origin not allowed' });
    }
    if (!incomingToken) {
      return res.status(401).json({ success: false, message: 'Refresh token required' });
    }

    let decoded;
    try {
      decoded = verifyRefreshToken(incomingToken);
    } catch {
      clearRefreshCookie(res);
      return res.status(401).json({ success: false, message: 'Invalid or expired refresh token' });
    }

    const tokenHash = hashToken(incomingToken);
    const stored = await RefreshToken.findOne({ tokenHash });
    if (!stored || stored.expiresAt <= new Date()) {
      clearRefreshCookie(res);
      return res.status(401).json({ success: false, message: 'Invalid or expired refresh token' });
    }

    if (stored.revokedAt) {
      await RefreshToken.updateMany(
        { userId: stored.userId, revokedAt: null },
        { $set: { revokedAt: new Date() } },
      );
      clearRefreshCookie(res);
      return res.status(401).json({ success: false, message: 'Refresh token already used' });
    }

    const user = await User.findById(decoded.id).select('-password');
    if (!user) {
      clearRefreshCookie(res);
      return res.status(401).json({ success: false, message: 'User not found' });
    }

    stored.revokedAt = new Date();
    await stored.save();

    const tokens = await issueSessionTokens(user._id);
    setRefreshCookie(res, tokens.refresh);
    res.json({ success: true, tokens, user: sanitizeUser(user) });
  } catch (err) {
    console.error('Token refresh failed:', err.message);
    res.status(500).json({ success: false, message: 'Unable to refresh session.' });
  }
});

authRouter.post('/logout', async (req, res) => {
  try {
    const cookies = parseCookies(req.headers.cookie);
    const bodyToken = typeof req.body?.refreshToken === 'string' ? req.body.refreshToken : '';
    const cookieToken = cookies[REFRESH_COOKIE_NAME] || '';
    const incomingToken = bodyToken || cookieToken;

    if (!bodyToken && cookieToken && !isOriginAllowed(req)) {
      return res.status(403).json({ success: false, message: 'Origin not allowed' });
    }

    if (incomingToken) {
      await RefreshToken.updateOne(
        { tokenHash: hashToken(incomingToken), revokedAt: null },
        { $set: { revokedAt: new Date() } },
      );
    }
    clearRefreshCookie(res);
    res.json({ success: true, message: 'Signed out' });
  } catch (err) {
    console.error('Logout failed:', err.message);
    res.status(500).json({ success: false, message: 'Unable to sign out right now.' });
  }
});

authRouter.get('/me', authenticate, (req, res) => {
  res.json({ success: true, user: sanitizeUser(req.user) });
});

authRouter.patch(
  '/profile',
  authenticate,
  [
    body('name').optional().isString().trim().notEmpty().withMessage('Name cannot be empty').isLength({ max: 100 }),
    body('bio').optional().isString().trim().isLength({ max: 1000 }),
    body('phone').optional().isString().trim().isLength({ max: 40 }),
    body('avatar')
      .optional({ values: 'falsy' })
      .isURL({ protocols: ['http', 'https'], require_protocol: true })
      .withMessage('Avatar must be a valid http(s) URL')
      .isLength({ max: 2048 }),
    body('preferences').optional().isArray({ max: 50 }),
    body('preferences.*').isString().trim().notEmpty().isLength({ max: 80 }),
  ],
  async (req, res) => {
    if (sendValidationErrors(req, res)) return;
    try {
      const allowed = ['name', 'bio', 'phone', 'avatar', 'preferences'];
      const updates = Object.fromEntries(Object.entries(req.body).filter(([k]) => allowed.includes(k)));
      if (!Object.keys(updates).length) {
        return res.status(400).json({ success: false, message: 'No valid profile fields provided.' });
      }
      const user = await User.findByIdAndUpdate(req.user._id, updates, { new: true, runValidators: true }).select('-password');
      res.json({ success: true, user: sanitizeUser(user) });
    } catch (err) {
      console.error('Profile update failed:', err.message);
      res.status(500).json({ success: false, message: 'Unable to update your profile.' });
    }
  },
);

module.exports = authRouter;
