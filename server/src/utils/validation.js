const mongoose = require('mongoose');
const { validationResult } = require('express-validator');

exports.sendValidationErrors = (req, res) => {
  const errors = validationResult(req).array().map(({ msg, path, param, location }) => ({
    msg,
    path: path || param,
    location,
  }));
  if (!errors.length) return false;
  res.status(400).json({
    success: false,
    message: errors.map((e) => e.msg).filter(Boolean).join('. ') || 'Validation failed.',
    errors,
  });
  return true;
};

exports.validateObjectId = (paramName = 'id', notFoundMessage = 'Resource not found') => (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params[paramName])) {
    return res.status(404).json({ success: false, message: notFoundMessage });
  }
  return next();
};
