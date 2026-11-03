const Application = require('../models/Application');
const Job = require('../models/Job');
const AppError = require('../utils/AppError');

const STATUSES = ['pending', 'reviewed', 'accepted', 'rejected'];

// ---------- HELPERS ----------

// IDs of the jobs this recruiter posted
const getMyJobIds = async (userId) => {
  const jobs = await Job.find({ postedBy: userId }).select('_id');
  return jobs.map((job) => job._id);
};

// Finds one application that belongs to one of MY jobs and is not user-deleted
const findMyApplication = async (req, extraFilter = {}) => {
  const jobIds = await getMyJobIds(req.user._id);

  const application = await Application.findOne({
    _id: req.params.id,
    job: { $in: jobIds },
    isDeletedByUser: false,
    ...extraFilter,
  });

  if (!application) {
    throw new AppError('Application not found', 404);
  }

  return application;
};

// ==========================================
// USER SIDE
// ==========================================

// @desc    Apply for a job
// @route   POST /api/jobs/:id/apply
// @access  Private/User
const applyForJob = async (req, res) => {
  const job = await Job.findOne({ _id: req.params.id, isDeleted: false });

  if (!job) {
    throw new AppError('Job not found', 404);
  }

  if (job.status === 'closed') {
    throw new AppError('This job is no longer accepting applications', 400);
  }

  // Only OPEN applications block a new one
  const openApplication = await Application.findOne({
    job: req.params.id,
    applicant: req.user._id,
    isOpen: true,
  });

  if (openApplication) {
    throw new AppError(
      'You already have an open application for this job. Delete it first if you want to apply again.',
      400
    );
  }

  let application;

  try {
    application = await Application.create({
      job: req.params.id,
      applicant: req.user._id,
      coverLetter: req.body.coverLetter,
    });
  } catch (error) {
    // Two requests at the same moment: the database index caught it
    if (error.code === 11000) {
      throw new AppError('You already have an open application for this job', 400);
    }
    throw error;
  }

  await application.populate('job', 'title company location');
  await application.populate('applicant', 'name email');

  res.status(201).json({ success: true, data: application });
};

// @desc    Get my applications
// @route   GET /api/applications/me
// @access  Private/User
const getMyApplications = async (req, res) => {
  const filter = { applicant: req.user._id, isDeletedByUser: false };

  const applications = await Application.find(filter)
    .select('-isArchivedByAdmin -archivedByAdminAt')
    .populate('job', 'title company location status')
    .sort({ createdAt: -1 });

  await Application.updateMany({ ...filter, seenByApplicant: false }, { seenByApplicant: true });

  res.status(200).json({
    success: true,
    count: applications.length,
    data: applications,
  });
};

// @desc    Soft delete my application (also disappears for the recruiter)
// @route   DELETE /api/applications/:id
// @access  Private/User
const softDeleteApplication = async (req, res) => {
  const application = await Application.findOne({
    _id: req.params.id,
    applicant: req.user._id,
    isDeletedByUser: false,
  });

  if (!application) {
    throw new AppError('Application not found', 404);
  }

  application.isDeletedByUser = true;
  application.deletedByUserAt = Date.now();
  await application.save();

  res.status(200).json({
    success: true,
    message: 'Application moved to your trash and hidden from the recruiter',
    daysToRecover: 30,
  });
};

// @desc    Recover my application (comes back for the recruiter too)
// @route   PUT /api/applications/:id/recover
// @access  Private/User
const recoverApplication = async (req, res) => {
  const application = await Application.findOne({
    _id: req.params.id,
    applicant: req.user._id,
    isDeletedByUser: true,
  });

  if (!application) {
    throw new AppError('Deleted application not found', 404);
  }

  const daysElapsed = Math.floor(
    (Date.now() - application.deletedByUserAt) / (1000 * 60 * 60 * 24)
  );

  if (daysElapsed > 30) {
    throw new AppError('Recovery period has expired, application cannot be restored', 400);
  }

  // Never allow two open applications for the same job
  if (['pending', 'reviewed'].includes(application.status)) {
    const otherOpen = await Application.findOne({
      job: application.job,
      applicant: req.user._id,
      isOpen: true,
      _id: { $ne: application._id },
    });

    if (otherOpen) {
      throw new AppError(
        'You already applied again for this job, so this one cannot be restored',
        400
      );
    }
  }

  application.isDeletedByUser = false;
  application.deletedByUserAt = null;

  try {
    await application.save();
  } catch (error) {
    if (error.code === 11000) {
      throw new AppError(
        'You already applied again for this job, so this one cannot be restored',
        400
      );
    }
    throw error;
  }

  await application.populate('job', 'title company location');

  res.status(200).json({
    success: true,
    message: 'Application recovered successfully',
    data: application,
  });
};

// @desc    Permanently delete my application (gone for everyone)
// @route   DELETE /api/applications/:id/permanent
// @access  Private/User
const permanentDeleteApplication = async (req, res) => {
  const application = await Application.findOne({
    _id: req.params.id,
    applicant: req.user._id,
  });

  if (!application) {
    throw new AppError('Application not found', 404);
  }

  await application.deleteOne();

  res.status(200).json({
    success: true,
    message: 'Application permanently deleted',
  });
};

// @desc    Get my trash
// @route   GET /api/applications/me/trash
// @access  Private/User
const getMyTrash = async (req, res) => {
  const deleted = await Application.find({
    applicant: req.user._id,
    isDeletedByUser: true,
  })
    .select('-isArchivedByAdmin -archivedByAdminAt')
    .populate('job', 'title company location')
    .sort({ deletedByUserAt: -1 });

  res.status(200).json({ success: true, count: deleted.length, data: deleted });
};

// ==========================================
// RECRUITER SIDE
// ==========================================

// @desc    Get my inbox (not archived)
// @route   GET /api/applications
// @access  Private/Admin
const getAllApplications = async (req, res) => {
  const jobIds = await getMyJobIds(req.user._id);

  const applications = await Application.find({
    job: { $in: jobIds },
    isDeletedByUser: false,
    isArchivedByAdmin: false,
  })
    .populate('job', 'title company location')
    .populate('applicant', 'name email')
    .sort({ createdAt: -1 });

  res.status(200).json({
    success: true,
    count: applications.length,
    data: applications,
  });
};

// @desc    Get my archived applications
// @route   GET /api/applications/archived
// @access  Private/Admin
const getArchivedApplications = async (req, res) => {
  const jobIds = await getMyJobIds(req.user._id);

  const applications = await Application.find({
    job: { $in: jobIds },
    isDeletedByUser: false,
    isArchivedByAdmin: true,
  })
    .populate('job', 'title company location')
    .populate('applicant', 'name email')
    .sort({ archivedByAdminAt: -1 });

  res.status(200).json({
    success: true,
    count: applications.length,
    data: applications,
  });
};

// @desc    Open one application
// @route   GET /api/applications/:id
// @access  Private/Admin
const getApplicationById = async (req, res) => {
  const application = await findMyApplication(req);

  await application.populate('job', 'title company location');
  await application.populate('applicant', 'name email');

  res.status(200).json({ success: true, data: application });
};

// @desc    Update application status
// @route   PUT /api/applications/:id/status
// @access  Private/Admin
const updateApplicationStatus = async (req, res) => {
  const { status } = req.body;

  if (!STATUSES.includes(status)) {
    throw new AppError(`Status must be one of: ${STATUSES.join(', ')}`, 400);
  }

  const application = await findMyApplication(req);

  application.status = status;
  application.seenByApplicant = false;

  try {
    await application.save();
  } catch (error) {
    // Re-opening a decided application while the user has a newer open one
    if (error.code === 11000) {
      throw new AppError('This applicant already has another open application for this job', 400);
    }
    throw error;
  }

  await application.populate('job', 'title company location');
  await application.populate('applicant', 'name email');

  res.status(200).json({ success: true, data: application });
};

// @desc    Archive an application (tidies the inbox, destroys nothing)
// @route   PUT /api/applications/:id/archive
// @access  Private/Admin
const archiveApplication = async (req, res) => {
  const application = await findMyApplication(req, {
    isArchivedByAdmin: false,
  });

  application.isArchivedByAdmin = true;
  application.archivedByAdminAt = Date.now();
  await application.save();

  res.status(200).json({
    success: true,
    message: 'Application archived',
  });
};

// @desc    Bring an application back from the archive
// @route   PUT /api/applications/:id/unarchive
// @access  Private/Admin
const unarchiveApplication = async (req, res) => {
  const application = await findMyApplication(req, {
    isArchivedByAdmin: true,
  });

  application.isArchivedByAdmin = false;
  application.archivedByAdminAt = null;
  await application.save();

  await application.populate('job', 'title company location');
  await application.populate('applicant', 'name email');

  res.status(200).json({
    success: true,
    message: 'Application restored to your inbox',
    data: application,
  });
};

module.exports = {
  applyForJob,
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
};
