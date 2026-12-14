const { body } = require('express-validator');

// On create a field is required. On update it is optional,
// but if it is sent, it must still be valid.
const field = (name, isCreate) => (isCreate ? body(name) : body(name).optional());

const buildJobRules = (isCreate) => [
  field('title', isCreate)
    .trim()
    .notEmpty()
    .withMessage('Job title is required')
    .bail()
    .isLength({ max: 100 })
    .withMessage('Title cannot exceed 100 characters'),

  field('company', isCreate)
    .trim()
    .notEmpty()
    .withMessage('Company name is required')
    .bail()
    .isLength({ max: 100 })
    .withMessage('Company name cannot exceed 100 characters'),

  field('location', isCreate).trim().notEmpty().withMessage('Location is required'),

  field('description', isCreate)
    .trim()
    .notEmpty()
    .withMessage('Job description is required')
    .bail()
    .isLength({ max: 5000 })
    .withMessage('Description cannot exceed 5000 characters'),

  field('type', isCreate)
    .isIn(['full-time', 'part-time', 'contract', 'internship'])
    .withMessage('Type must be full-time, part-time, contract or internship'),

  field('experience', isCreate)
    .isIn(['junior', 'mid', 'senior'])
    .withMessage('Experience must be junior, mid or senior'),

  body('salary').optional().isObject().withMessage('Salary must be an object'),

  body('salary.min').optional().isFloat({ min: 0 }).withMessage('Salary minimum must be 0 or more'),

  body('salary.max')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Salary maximum must be 0 or more')
    .bail()
    .custom((max, { req }) => {
      const min = req.body.salary && req.body.salary.min;
      if (min !== undefined && Number(max) < Number(min)) {
        throw new Error('Salary maximum cannot be lower than the minimum');
      }
      return true;
    }),

  body('salary.currency')
    .optional()
    .trim()
    .toUpperCase()
    .isLength({ min: 3, max: 3 })
    .withMessage('Currency must be a 3-letter code like EUR'),

  body('skills')
    .optional()
    .isArray({ max: 20 })
    .withMessage('Skills must be a list of up to 20 items'),

  body('skills.*').trim().notEmpty().withMessage('Skills cannot be empty'),

  // Reject unknown keys inside salary (catches typos)
  body('salary').custom((salary) => {
    if (salary === undefined || salary === null || typeof salary !== 'object') {
      return true; // other rules already report non-objects
    }
    const allowed = ['min', 'max', 'currency'];
    const unknown = Object.keys(salary).filter((key) => !allowed.includes(key));
    if (unknown.length > 0) {
      throw new Error(`Unknown salary field: ${unknown.join(', ')}`);
    }
    return true;
  }),
];

const createJobRules = buildJobRules(true);

const updateJobRules = [
  ...buildJobRules(false),
  body('status')
    .optional()
    .isIn(['active', 'closed'])
    .withMessage('Status must be active or closed'),
];

module.exports = { createJobRules, updateJobRules };
