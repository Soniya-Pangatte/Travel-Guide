const routesRouter = require('express').Router();
const { body } = require('express-validator');
const { sendValidationErrors } = require('../utils/validation');
const { isValidCoordinatePair, planRoute } = require('../services/geoService');

routesRouter.post(
  '/plan',
  [
    body('waypoints').isArray({ min: 2, max: 20 }).withMessage('Between 2 and 20 valid waypoints are required'),
    body('waypoints.*.name').optional().isString().trim().isLength({ max: 120 }),
    body('waypoints.*').custom((wp) => {
      if (!wp || !isValidCoordinatePair(wp.lat, wp.lng)) {
        throw new Error('Each waypoint must have valid non-zero latitude (-90..90) and longitude (-180..180)');
      }
      return true;
    }),
    body('profile').optional().isIn(['driving', 'walking', 'cycling']),
  ],
  async (req, res) => {
    if (sendValidationErrors(req, res)) return;
    try {
      const route = await planRoute(req.body.waypoints, req.body.profile || 'driving');
      res.json({ success: true, route });
    } catch (err) {
      console.error('Route planning failed:', err.message);
      res.status(500).json({ success: false, message: 'Unable to plan route right now.' });
    }
  },
);

module.exports = routesRouter;
