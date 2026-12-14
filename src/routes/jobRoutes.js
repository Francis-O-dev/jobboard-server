const express = require('express');
const {
  createJob,
  getJobs,
  getJob,
  updateJob,
  deleteJob,
  getJobTrash,
  recoverJob,
  permanentDeleteJob,
} = require('../controllers/jobController');
const { applyForJob } = require('../controllers/applicationController');
const { protect, authorize } = require('../middleware/authMiddleware');
const validate = require('../middleware/validate');
const { idRule } = require('../validators/commonValidators');
const { createJobRules, updateJobRules } = require('../validators/jobValidators');
const { applyRules } = require('../validators/applicationValidators');

const router = express.Router();

const adminOnly = [protect, authorize('admin')];
const userOnly = [protect, authorize('user')];

// --- PUBLIC ---
router.get('/', getJobs);

// --- ADMIN (fixed path before /:id) ---
router.get('/trash', ...adminOnly, getJobTrash);

// --- PUBLIC (parameterised) ---
router.get('/:id', idRule, validate, getJob);

// --- ADMIN (parameterised) ---
router.post('/', ...adminOnly, createJobRules, validate, createJob);
router.put('/:id', ...adminOnly, idRule, updateJobRules, validate, updateJob);
router.put('/:id/recover', ...adminOnly, idRule, validate, recoverJob);
router.delete('/:id', ...adminOnly, idRule, validate, deleteJob);
router.delete('/:id/permanent', ...adminOnly, idRule, validate, permanentDeleteJob);

// --- USER ---
router.post('/:id/apply', ...userOnly, idRule, applyRules, validate, applyForJob);

module.exports = router;
