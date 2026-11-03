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

const router = express.Router();

// --- PUBLIC ROUTES ---
router.get('/', getJobs);

// --- ADMIN SPECIFIC ROUTES (must come before /:id) ---
// /trash is a specific path — if it came after /:id, Express would
// treat the word "trash" as a job ID and never reach this handler
router.get('/trash', protect, authorize('admin'), getJobTrash);

// --- PUBLIC PARAMETERISED ROUTE ---
router.get('/:id', getJob);

// --- ADMIN PARAMETERISED ROUTES ---
router.post('/', protect, authorize('admin'), createJob);
router.put('/:id', protect, authorize('admin'), updateJob);
router.put('/:id/recover', protect, authorize('admin'), recoverJob);
router.delete('/:id', protect, authorize('admin'), deleteJob);
router.delete('/:id/permanent', protect, authorize('admin'), permanentDeleteJob);

// --- USER ROUTES ---
// authorize('user') prevents admins from applying for jobs
router.post('/:id/apply', protect, authorize('user'), applyForJob);

module.exports = router;
