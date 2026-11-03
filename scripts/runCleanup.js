require('dotenv').config();
const mongoose = require('mongoose');
const { runCleanup } = require('../src/jobs/cleanupJob');

(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  await runCleanup();
  await mongoose.disconnect();
})();
