const { body } = require('express-validator');

const STATUSES = ['pending', 'reviewed', 'accepted', 'rejected'];

const applyRules = [
  body('coverLetter')
    .trim()
    .notEmpty()
    .withMessage('Cover letter is required')
    .bail()
    .isLength({ min: 50, max: 2000 })
    .withMessage('Cover letter must be between 50 and 2000 characters'),
];

const statusRules = [
  body('status')
    .isIn(STATUSES)
    .withMessage(`Status must be one of: ${STATUSES.join(', ')}`),
];

module.exports = { applyRules, statusRules };
