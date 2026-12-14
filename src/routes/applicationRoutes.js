const express = require('express');
const {
  getMyApplications,
  softDeleteApplication,
  recoverApplication,
  permanentDeleteApplication,
  getMyTrash,
  getAllApplications,
  getArchivedApplications,
  getApplicationById,
  updateApplicationStatus,
  archiveApplication,
  unarchiveApplication,
} = require('../controllers/applicationController');
const { protect, authorize } = require('../middleware/authMiddleware');
const validate = require('../middleware/validate');
const { idRule } = require('../validators/commonValidators');
const { statusRules } = require('../validators/applicationValidators');

const router = express.Router();

const userOnly = [protect, authorize('user')];
const adminOnly = [protect, authorize('admin')];

// --- USER ROUTES (fixed paths first) ---
router.get('/me', ...userOnly, getMyApplications);
router.get('/me/trash', ...userOnly, getMyTrash);
router.put('/:id/recover', ...userOnly, idRule, validate, recoverApplication);
router.delete('/:id/permanent', ...userOnly, idRule, validate, permanentDeleteApplication);
router.delete('/:id', ...userOnly, idRule, validate, softDeleteApplication);

// --- ADMIN ROUTES ---
router.get('/', ...adminOnly, getAllApplications);
router.get('/archived', ...adminOnly, getArchivedApplications);
router.get('/:id', ...adminOnly, idRule, validate, getApplicationById);
router.put('/:id/status', ...adminOnly, idRule, statusRules, validate, updateApplicationStatus);
router.put('/:id/archive', ...adminOnly, idRule, validate, archiveApplication);
router.put('/:id/unarchive', ...adminOnly, idRule, validate, unarchiveApplication);

module.exports = router;
