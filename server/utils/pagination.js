// Reads ?page=&limit= safely and returns values ready for .skip()/.limit().
// Limits are capped so a client cannot ask for 1,000,000 documents at once.
const getPagination = (query, { defaultLimit = 12, maxLimit = 50 } = {}) => {
  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || defaultLimit, 1), maxLimit);
  return { page, limit, skip: (page - 1) * limit };
};

// Same response shape for every paginated list in the API.
const buildPage = (items, total, { page, limit }) => ({
  items,
  pagination: {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
    hasMore: page * limit < total,
  },
});

module.exports = { getPagination, buildPage };
