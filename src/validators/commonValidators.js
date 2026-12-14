const { param } = require('express-validator');

// Checks that :id in the URL is a real MongoDB ID
const idRule = [param('id').isMongoId().withMessage('Invalid ID in the URL')];

module.exports = { idRule };
