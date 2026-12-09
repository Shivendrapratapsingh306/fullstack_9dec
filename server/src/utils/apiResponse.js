class AppError extends Error {
  constructor(code, message, status = 400, details = undefined) {
    super(message);
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

function sendSuccess(res, data, message, status = 200) {
  const payload = { success: true, data };
  if (message) payload.message = message;
  return res.status(status).json(payload);
}

function sendError(res, code, message, status = 400, details = undefined) {
  const error = { code, message };
  if (details !== undefined) error.details = details;
  return res.status(status).json({ success: false, error });
}

function parsePagination(query = {}) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || 20));
  const skip = (page - 1) * limit;
  const sortRaw = typeof query.sort === 'string' && query.sort.trim() ? query.sort.trim() : '-createdAt';
  const sortDesc = sortRaw.startsWith('-');
  const sortField = sortDesc ? sortRaw.slice(1) : sortRaw;
  const sort = { [sortField || 'createdAt']: sortDesc ? -1 : 1 };
  const search = typeof query.search === 'string' ? query.search.trim() : '';
  return { page, limit, skip, sort, search };
}

function paginatedResult(items, total, page, limit) {
  return {
    items,
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

module.exports = {
  AppError,
  sendSuccess,
  sendError,
  parsePagination,
  paginatedResult,
};
