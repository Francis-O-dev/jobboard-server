require('dotenv').config();
const mongoose = require('mongoose');

const run = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    const applications = mongoose.connection.collection('applications');

    const months = Number(process.env.RETENTION_MONTHS) || 12;
    const acceptedMonths = Number(process.env.RETENTION_MONTHS_ACCEPTED) || 36;

    // 1. Applications the user had permanently deleted: destroy them now
    const removed = await applications.deleteMany({ purgedByUser: true });
    console.log(`Removed ${removed.deletedCount} user-purged applications`);

    // 2. Old recruiter "deleted/purged" ones become archived
    await applications.updateMany(
      { $or: [{ isDeletedByAdmin: true }, { purgedByAdmin: true }] },
      { $set: { isArchivedByAdmin: true, archivedByAdminAt: new Date() } }
    );

    // 3. Backfill new fields on old documents
    const backfills = [
      { isDeletedByUser: false },
      { deletedByUserAt: null },
      { isArchivedByAdmin: false },
      { archivedByAdminAt: null },
      { decidedAt: null },
    ];
    for (const fields of backfills) {
      const key = Object.keys(fields)[0];
      await applications.updateMany({ [key]: { $exists: false } }, { $set: fields });
    }

    // 4. Decided applications get a decision date
    await applications.updateMany({ status: { $in: ['accepted', 'rejected'] }, decidedAt: null }, [
      { $set: { decidedAt: '$updatedAt' } },
    ]);

    // 5. Give every application a destroy date
    await applications.updateMany({ destroyOn: { $in: [null] }, status: 'accepted' }, [
      {
        $set: {
          destroyOn: {
            $dateAdd: { startDate: '$decidedAt', unit: 'month', amount: acceptedMonths },
          },
        },
      },
    ]);
    await applications.updateMany({ destroyOn: { $in: [null] }, status: 'rejected' }, [
      {
        $set: {
          destroyOn: { $dateAdd: { startDate: '$decidedAt', unit: 'month', amount: months } },
        },
      },
    ]);
    await applications.updateMany(
      { destroyOn: { $in: [null] }, status: { $in: ['pending', 'reviewed'] } },
      [
        {
          $set: {
            destroyOn: { $dateAdd: { startDate: '$createdAt', unit: 'month', amount: months } },
          },
        },
      ]
    );

    // 6. isOpen follows the new rule
    await applications.updateMany(
      { status: { $in: ['pending', 'reviewed'] }, isDeletedByUser: { $ne: true } },
      { $set: { isOpen: true } }
    );
    await applications.updateMany(
      { $or: [{ status: { $in: ['accepted', 'rejected'] } }, { isDeletedByUser: true }] },
      { $set: { isOpen: false } }
    );

    // 7. Remove fields that no longer exist in the design
    await applications.updateMany(
      {},
      {
        $unset: {
          previousVersions: '',
          editCount: '',
          updatedSinceAdminView: '',
          hiddenByAdmin: '',
          isDeletedByAdmin: '',
          deletedByAdminAt: '',
          purgedByAdmin: '',
          purgedByUser: '',
        },
      }
    );

    // 8. Report duplicate open applications (they would block the index)
    const duplicates = await applications
      .aggregate([
        { $match: { isOpen: true } },
        { $group: { _id: { job: '$job', applicant: '$applicant' }, count: { $sum: 1 } } },
        { $match: { count: { $gt: 1 } } },
      ])
      .toArray();
    console.log(`Duplicate open applications found: ${duplicates.length}`);
    console.log('Migration finished');
  } catch (error) {
    console.error(`Migration failed: ${error.message}`);
  } finally {
    await mongoose.disconnect();
  }
};

run();
