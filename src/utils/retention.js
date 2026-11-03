// Adds a number of months to a date and returns the new date
const addMonths = (date, months) => {
  const result = new Date(date);
  result.setMonth(result.getMonth() + months);
  return result;
};

// Works out the date on which an application must be destroyed
const calculateDestroyOn = (status, fromDate) => {
  const months =
    status === 'accepted'
      ? Number(process.env.RETENTION_MONTHS_ACCEPTED) || 36
      : Number(process.env.RETENTION_MONTHS) || 12;

  return addMonths(fromDate, months);
};

module.exports = { addMonths, calculateDestroyOn };
