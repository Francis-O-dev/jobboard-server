const cron = require('node-cron');
const Application = require('../models/Application');
const Job = require('../models/Job');

const DAY = 24 * 60 * 60 * 1000;

// Destroys everything that has reached its end of life
const runCleanup = async () => {
  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * DAY);

  // 1. Retention: past their destroy date
  const expired = await Application.deleteMany({ destroyOn: { $lte: now } });

  // 2. User trash: soft deleted more than 30 days ago
  const trash = await Application.deleteMany({
    isDeletedByUser: true,
    deletedByUserAt: { $lte: thirtyDaysAgo },
  });

  // 3. Safety net: applications whose job no longer exists
  const existingJobIds = await Job.find().distinct('_id');
  const orphans = await Application.deleteMany({
    job: { $nin: existingJobIds },
  });

  console.log(
    `Cleanup ran: ${expired.deletedCount} expired, ${trash.deletedCount} from trash, ${orphans.deletedCount} orphaned`
  );
};

// Schedules the cleanup to run every night at 02:00
const startCleanupJob = () => {
  cron.schedule('0 2 * * *', async () => {
    try {
      await runCleanup();
    } catch (error) {
      console.error(`Cleanup failed: ${error.message}`);
    }
  });

  console.log('Cleanup job scheduled (every night at 02:00)');
};

module.exports = { startCleanupJob, runCleanup };
