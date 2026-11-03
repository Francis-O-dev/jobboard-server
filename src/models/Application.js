const mongoose = require('mongoose');
const { calculateDestroyOn } = require('../utils/retention');

// The CV is a reference to a stored file (filled in later with Cloudinary)
const cvSchema = new mongoose.Schema(
  {
    url: String,
    publicId: String,
    originalName: String,
    mimeType: String,
  },
  { _id: false }
);

const applicationSchema = new mongoose.Schema(
  {
    job: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Job',
      required: [true, 'Job reference is required'],
    },
    applicant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Applicant reference is required'],
    },

    // --- CONTENT: frozen after submission ---
    coverLetter: {
      type: String,
      trim: true,
      default: null,
      minlength: [50, 'Cover letter must be at least 50 characters'],
      maxlength: [2000, 'Cover letter cannot exceed 2000 characters'],
    },
    cv: { type: cvSchema, default: null },

    // --- STATUS ---
    status: {
      type: String,
      enum: ['pending', 'reviewed', 'accepted', 'rejected'],
      default: 'pending',
    },
    // true only while pending/reviewed AND not deleted by the user
    isOpen: { type: Boolean, default: true },
    seenByApplicant: { type: Boolean, default: false },

    // --- USER SIDE: soft delete (hidden from the recruiter too) ---
    isDeletedByUser: { type: Boolean, default: false },
    deletedByUserAt: { type: Date, default: null },

    // --- RECRUITER SIDE: archive only (tidies the inbox, destroys nothing) ---
    isArchivedByAdmin: { type: Boolean, default: false },
    archivedByAdminAt: { type: Date, default: null },

    // --- RETENTION (the nightly timer reads these) ---
    decidedAt: { type: Date, default: null },
    destroyOn: { type: Date, default: null },
  },
  {
    timestamps: true,
  }
);

// One OPEN application per person per job.
// Decided or deleted ones don't count, so the user can apply fresh.
applicationSchema.index(
  { job: 1, applicant: 1 },
  { unique: true, partialFilterExpression: { isOpen: true } }
);

// Runs before every validation
applicationSchema.pre('validate', function () {
  // Rule 1: at least one part must exist
  if (!this.coverLetter && !(this.cv && this.cv.url)) {
    this.invalidate('coverLetter', 'Provide a cover letter, a CV, or both');
  }

  // Rule 2: keep isOpen in sync automatically
  this.isOpen = ['pending', 'reviewed'].includes(this.status) && !this.isDeletedByUser;

  // Rule 3: set the destroy date
  if (this.isNew) {
    this.destroyOn = calculateDestroyOn('pending', new Date());
  } else if (this.isModified('status')) {
    if (['accepted', 'rejected'].includes(this.status)) {
      this.decidedAt = new Date();
      this.destroyOn = calculateDestroyOn(this.status, this.decidedAt);
    } else {
      this.decidedAt = null;
      this.destroyOn = calculateDestroyOn('pending', this.createdAt);
    }
  }
});

// Days the user has left to recover a soft deleted application
applicationSchema.virtual('userDaysRemainingForRecovery').get(function () {
  if (!this.isDeletedByUser || !this.deletedByUserAt) return null;
  const daysElapsed = Math.floor((Date.now() - this.deletedByUserAt) / (1000 * 60 * 60 * 24));
  return Math.max(0, 30 - daysElapsed);
});

applicationSchema.set('toJSON', { virtuals: true });

const Application = mongoose.model('Application', applicationSchema);

module.exports = Application;
