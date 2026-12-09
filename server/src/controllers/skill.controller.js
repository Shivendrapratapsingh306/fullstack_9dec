const { Skill } = require('../models');
const { sendSuccess, parsePagination, paginatedResult } = require('../utils/apiResponse');

async function listSkills(req, res, next) {
  try {
    const { page, limit, skip, search } = parsePagination(req.query);
    const filter = { isActive: true };
    if (req.query.category) {
      filter.category = req.query.category;
    }
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { aliases: { $regex: search, $options: 'i' } },
      ];
    }

    const [items, total] = await Promise.all([
      Skill.find(filter).sort({ category: 1, name: 1 }).skip(skip).limit(limit).lean(),
      Skill.countDocuments(filter),
    ]);

    return sendSuccess(res, paginatedResult(items, total, page, limit));
  } catch (err) {
    return next(err);
  }
}

module.exports = { listSkills };
