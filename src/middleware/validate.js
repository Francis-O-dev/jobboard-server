const { validationResult } = require('express-validator');
const AppError = require('../utils/AppError');

// Stops the request if any validation rule failed
const validate = (req, res, next) => {
  const errors = validationResult(req);

  if (errors.isEmpty()) {
    return next();
  }

  const message = errors
    .array()
    .map((error) => error.msg)
    .join(', ');

  throw new AppError(message, 400);
};

module.exports = validate;
