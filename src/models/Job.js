const mongoose = require('mongoose');

const jobSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Job title is required'],
      trim: true,
      maxlength: [100, 'Title cannot exceed 100 characters'],
    },
    company: {
      type: String,
      required: [true, 'Company name is required'],
      trim: true,
      maxlength: [100, 'Company name cannot exceed 100 characters'],
    },
    location: {
      type: String,
      required: [true, 'Location is required'],
      trim: true,
    },
    description: {
      type: String,
      required: [true, 'Job description is required'],
      trim: true,
      maxlength: [5000, 'Description cannot exceed 5000 characters'],
    },
    salary: {
      min: {
        type: Number,
        default: 0,
      },
      max: {
        type: Number,
        default: 0,
      },
      currency: {
        type: String,
        default: 'USD',
      },
    },
    type: {
      type: String,
      required: [true, 'Job type is required'],
      enum: ['full-time', 'part-time', 'contract', 'internship'],
      default: 'full-time',
    },
    experience: {
      type: String,
      required: [true, 'Experience level is required'],
      enum: ['junior', 'mid', 'senior'],
    },
    skills: [
      {
        type: String,
        trim: true,
      },
    ],
    postedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    status: {
      type: String,
      enum: ['active', 'closed'],
      default: 'active',
    },
    // --- SOFT DELETE FIELDS ---
    isDeleted: {
      type: Boolean,
      default: false,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// --- VIRTUAL: Days remaining for job recovery ---
jobSchema.virtual('daysRemainingForRecovery').get(function () {
  if (!this.isDeleted || !this.deletedAt) return null;
  const daysElapsed = Math.floor((Date.now() - this.deletedAt) / (1000 * 60 * 60 * 24));
  return Math.max(0, 30 - daysElapsed);
});

jobSchema.set('toJSON', { virtuals: true });

const Job = mongoose.model('Job', jobSchema);

module.exports = Job;
