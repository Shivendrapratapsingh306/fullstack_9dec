const { Report, User, Skill } = require('../models');
const { AppError, sendSuccess, parsePagination, paginatedResult } = require('../utils/apiResponse');

async function listReports(req, res, next) {
  try {
    const { page, limit, skip, sort } = parsePagination(req.query);
    const filter = {};
    if (req.query.status) filter.status = req.query.status;

    const [items, total] = await Promise.all([
      Report.find(filter)
        .populate('from', 'name username email')
        .populate('against', 'name username email isBanned role')
        .populate('eventId', 'name')
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .lean(),
      Report.countDocuments(filter),
    ]);

    return sendSuccess(res, paginatedResult(items, total, page, limit));
  } catch (err) {
    return next(err);
  }
}

async function resolveReport(req, res, next) {
  try {
    const report = await Report.findById(req.params.id);
    if (!report) return next(new AppError('REPORT_NOT_FOUND', 'Report not found.', 404));

    report.status = req.body.status;
    report.resolutionNote = req.body.resolutionNote || '';
    report.resolvedBy = req.user._id;
    await report.save();

    if (req.body.banUser) {
      await User.updateOne(
        { _id: report.against },
        {
          $set: {
            isBanned: true,
            banReason: req.body.resolutionNote || `Banned following report (${report.reason})`,
          },
        }
      );
    }

    return sendSuccess(res, report, `Report marked as ${report.status}.`);
  } catch (err) {
    return next(err);
  }
}

async function listUsers(req, res, next) {
  try {
    const { page, limit, skip, sort, search } = parsePagination(req.query);
    const filter = {};
    if (req.query.role) filter.role = req.query.role;
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { username: { $regex: search, $options: 'i' } },
      ];
    }

    const [items, total] = await Promise.all([
      User.find(filter)
        .select('name email username role organiserApproved isBanned banReason completeness college city createdAt')
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .lean(),
      User.countDocuments(filter),
    ]);

    return sendSuccess(res, paginatedResult(items, total, page, limit));
  } catch (err) {
    return next(err);
  }
}

async function updateUserAdmin(req, res, next) {
  try {
    if (String(req.params.id) === String(req.user._id) && req.body.isBanned) {
      return next(new AppError('INVALID_ACTION', 'You cannot ban yourself.', 400));
    }

    const user = await User.findById(req.params.id);
    if (!user) return next(new AppError('USER_NOT_FOUND', 'User not found.', 404));

    if (req.body.isBanned !== undefined) user.isBanned = req.body.isBanned;
    if (req.body.banReason !== undefined) user.banReason = req.body.banReason;
    if (req.body.organiserApproved !== undefined) user.organiserApproved = req.body.organiserApproved;
    await user.save();

    return sendSuccess(res, user, 'User status updated.');
  } catch (err) {
    return next(err);
  }
}

async function listAdminSkills(req, res, next) {
  try {
    const { page, limit, skip, search } = parsePagination(req.query);
    const filter = search ? { name: { $regex: search, $options: 'i' } } : {};
    const [items, total] = await Promise.all([
      Skill.find(filter).sort({ category: 1, name: 1 }).skip(skip).limit(limit).lean(),
      Skill.countDocuments(filter),
    ]);
    return sendSuccess(res, paginatedResult(items, total, page, limit));
  } catch (err) {
    return next(err);
  }
}

async function createSkill(req, res, next) {
  try {
    const skill = await Skill.create(req.body);
    return sendSuccess(res, skill, 'Skill added to taxonomy.', 201);
  } catch (err) {
    return next(err);
  }
}

async function updateSkill(req, res, next) {
  try {
    const skill = await Skill.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!skill) return next(new AppError('SKILL_NOT_FOUND', 'Skill not found.', 404));
    return sendSuccess(res, skill, 'Skill updated.');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listReports,
  resolveReport,
  listUsers,
  updateUserAdmin,
  listAdminSkills,
  createSkill,
  updateSkill,
};
