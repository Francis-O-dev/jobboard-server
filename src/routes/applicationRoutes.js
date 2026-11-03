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

const router = express.Router();

const userOnly = [protect, authorize('user')];
const adminOnly = [protect, authorize('admin')];

// --- USER ROUTES (fixed paths first) ---
router.get('/me', ...userOnly, getMyApplications);
router.get('/me/trash', ...userOnly, getMyTrash);
router.put('/:id/recover', ...userOnly, recoverApplication);
router.delete('/:id/permanent', ...userOnly, permanentDeleteApplication);
router.delete('/:id', ...userOnly, softDeleteApplication);

// --- ADMIN ROUTES ---
router.get('/', ...adminOnly, getAllApplications);
router.get('/archived', ...adminOnly, getArchivedApplications); // before /:id
router.get('/:id', ...adminOnly, getApplicationById);
router.put('/:id/status', ...adminOnly, updateApplicationStatus);
router.put('/:id/archive', ...adminOnly, archiveApplication);
router.put('/:id/unarchive', ...adminOnly, unarchiveApplication);

module.exports = router;
