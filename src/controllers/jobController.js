const Job = require('../models/Job');
const AppError = require('../utils/AppError');
const Application = require('../models/Application');

// Fields a recruiter is allowed to change through the update endpoint.
// Anything else in req.body (like isDeleted or postedBy) is ignored.
const UPDATABLE_FIELDS = [
  'title',
  'company',
  'location',
  'description',
  'salary',
  'type',
  'experience',
  'skills',
  'status',
];

// @desc    Create a new job
// @route   POST /api/jobs
// @access  Private/Admin
const createJob = async (req, res) => {
  const { title, company, location, description, salary, type, experience, skills } = req.body;

  const job = await Job.create({
    title,
    company,
    location,
    description,
    salary,
    type,
    experience,
    skills,
    postedBy: req.user._id,
  });

  res.status(201).json({ success: true, data: job });
};

// @desc    Get all active jobs
// @route   GET /api/jobs
// @access  Public
const getJobs = async (req, res) => {
  const jobs = await Job.find({ status: 'active', isDeleted: false })
    .populate('postedBy', 'name email')
    .sort({ createdAt: -1 });

  res.status(200).json({ success: true, count: jobs.length, data: jobs });
};

// @desc    Get single job
// @route   GET /api/jobs/:id
// @access  Public
const getJob = async (req, res) => {
  const job = await Job.findOne({
    _id: req.params.id,
    isDeleted: false,
  }).populate('postedBy', 'name email');

  if (!job) {
    throw new AppError(`Job not found with id: ${req.params.id}`, 404);
  }

  res.status(200).json({ success: true, data: job });
};

// @desc    Update a job (only the recruiter who posted it)
// @route   PUT /api/jobs/:id
// @access  Private/Admin
const updateJob = async (req, res) => {
  const updates = {};
  UPDATABLE_FIELDS.forEach((field) => {
    if (req.body[field] !== undefined) updates[field] = req.body[field];
  });

  const job = await Job.findOneAndUpdate(
    { _id: req.params.id, postedBy: req.user._id, isDeleted: false },
    updates,
    { new: true, runValidators: true }
  );

  if (!job) {
    throw new AppError('Job not found', 404);
  }

  res.status(200).json({ success: true, data: job });
};

// @desc    Soft delete a job (only the recruiter who posted it)
// @route   DELETE /api/jobs/:id
// @access  Private/Admin
const deleteJob = async (req, res) => {
  const job = await Job.findOne({
    _id: req.params.id,
    postedBy: req.user._id,
    isDeleted: false,
  });

  if (!job) {
    throw new AppError('Job not found', 404);
  }

  job.isDeleted = true;
  job.deletedAt = Date.now();
  await job.save();

  res.status(200).json({
    success: true,
    message: 'Job moved to trash',
    daysToRecover: 30,
  });
};

// @desc    Get my deleted jobs
// @route   GET /api/jobs/trash
// @access  Private/Admin
const getJobTrash = async (req, res) => {
  const deletedJobs = await Job.find({
    postedBy: req.user._id,
    isDeleted: true,
  })
    .populate('postedBy', 'name email')
    .sort({ deletedAt: -1 });

  res.status(200).json({
    success: true,
    count: deletedJobs.length,
    data: deletedJobs,
  });
};

// @desc    Recover a soft deleted job
// @route   PUT /api/jobs/:id/recover
// @access  Private/Admin
const recoverJob = async (req, res) => {
  const job = await Job.findOne({
    _id: req.params.id,
    postedBy: req.user._id,
    isDeleted: true,
  });

  if (!job) {
    throw new AppError('Deleted job not found', 404);
  }

  const daysElapsed = Math.floor((Date.now() - job.deletedAt) / (1000 * 60 * 60 * 24));

  if (daysElapsed > 30) {
    throw new AppError('Recovery period has expired, job cannot be restored', 400);
  }

  job.isDeleted = false;
  job.deletedAt = null;
  await job.save();

  res.status(200).json({
    success: true,
    message: 'Job recovered successfully',
    data: job,
  });
};

// @desc    Permanently delete a job and all its applications
// @route   DELETE /api/jobs/:id/permanent
// @access  Private/Admin
const permanentDeleteJob = async (req, res) => {
  const job = await Job.findOne({
    _id: req.params.id,
    postedBy: req.user._id,
  });

  if (!job) {
    throw new AppError('Job not found', 404);
  }

  // Delete the applications first, then the job itself
  const removed = await Application.deleteMany({ job: job._id });
  await job.deleteOne();

  res.status(200).json({
    success: true,
    message: 'Job and its applications permanently deleted',
    applicationsRemoved: removed.deletedCount,
  });
};

module.exports = {
  createJob,
  getJobs,
  getJob,
  updateJob,
  deleteJob,
  getJobTrash,
  recoverJob,
  permanentDeleteJob,
};
