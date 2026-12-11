exports.escapeRegex = (value) => String(value).slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

exports.pagination = (pageValue, limitValue, defaultLimit) => {
  const requestedPage = Number(pageValue);
  const requestedLimit = Number(limitValue);
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0
    ? Math.min(requestedPage, 100000)
    : 1;
  const limit = Number.isSafeInteger(requestedLimit) && requestedLimit > 0
    ? Math.min(requestedLimit, 100)
    : defaultLimit;

  return { page, limit, skip: (page - 1) * limit };
};