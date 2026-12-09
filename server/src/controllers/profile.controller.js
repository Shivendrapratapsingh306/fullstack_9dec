const fs = require('fs');
const path = require('path');
const { User, Skill, Match, Block, Event } = require('../models');
const env = require('../config/env');
const { AppError, sendSuccess } = require('../utils/apiResponse');
const { calculateCompleteness } = require('../utils/completeness');
const { containsProfanity } = require('../utils/profanity');
const { stripExifFromBuffer } = require('../utils/exifStrip');
const { invalidateEventDeckCache, invalidateUserDeckCache } = require('../services/deck.service');
const { suggestSkillsFromGithub } = require('../services/github.service');

async function getMyProfile(req, res, next) {
  try {
    const user = await User.findById(req.user._id).lean();
    return sendSuccess(res, user);
  } catch (err) {
    return next(err);
  }
}

async function updateMyProfile(req, res, next) {
  try {
    const updates = req.body;
    if (containsProfanity(updates.headline) || containsProfanity(updates.whatToBuild)) {
      return next(
        new AppError(
          'PROFANITY_DETECTED',
          'Please keep your headline and project bio professional.',
          400
        )
      );
    }

    const user = await User.findById(req.user._id);
    if (!user) return next(new AppError('USER_NOT_FOUND', 'User not found.', 404));

    if (updates.skills) {
      const skillIds = updates.skills.map((s) => s.skillId);
      const dbSkills = await Skill.find({ _id: { $in: skillIds } }).lean();
      const byId = new Map(dbSkills.map((s) => [String(s._id), s]));
      const resolvedSkills = [];
      for (const item of updates.skills) {
        const dbSkill = byId.get(String(item.skillId));
        if (!dbSkill) continue;
        resolvedSkills.push({
          skillId: dbSkill._id,
          name: dbSkill.name,
          level: item.level,
        });
      }
      user.skills = resolvedSkills;
    }

    const directFields = [
      'name',
      'headline',
      'whatToBuild',
      'photoUrl',
      'roles',
      'interests',
      'availability',
      'modePreference',
      'experienceLevel',
      'college',
      'city',
    ];
    for (const field of directFields) {
      if (updates[field] !== undefined) {
        user[field] = updates[field];
      }
    }

    if (updates.links) {
      user.links = {
        github: updates.links.github ?? user.links?.github ?? '',
        linkedin: updates.links.linkedin ?? user.links?.linkedin ?? '',
        portfolio: updates.links.portfolio ?? user.links?.portfolio ?? '',
      };
    }

    user.completeness = calculateCompleteness(user);
    await user.save();

    // Invalidate viewer's deck cache AND event caches where user participates
    invalidateUserDeckCache(user._id);
    const joinedEvents = await Event.find({ 'participants.userId': user._id }).select('_id').lean();
    for (const ev of joinedEvents) {
      invalidateEventDeckCache(ev._id);
    }

    return sendSuccess(res, user, 'Profile updated successfully.');
  } catch (err) {
    return next(err);
  }
}

async function uploadMyPhoto(req, res, next) {
  try {
    if (!req.file) {
      return next(new AppError('NO_FILE', 'Please attach an image file.', 400));
    }

    const cleanBuffer = stripExifFromBuffer(req.file.buffer, req.file.mimetype);
    let photoUrl = '';

    if (env.cloudinaryUrl) {
      const cloudinary = require('cloudinary').v2;
      photoUrl = await new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          { folder: 'teamup-avatars', resource_type: 'image' },
          (err, result) => {
            if (err) reject(err);
            else resolve(result.secure_url);
          }
        );
        stream.end(cleanBuffer);
      });
    } else {
      const uploadDir = path.resolve(__dirname, '../../uploads');
      if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
      const ext =
        req.file.mimetype === 'image/png'
          ? 'png'
          : req.file.mimetype === 'image/webp'
            ? 'webp'
            : 'jpg';
      const filename = `avatar_${req.user._id}_${Date.now()}.${ext}`;
      fs.writeFileSync(path.join(uploadDir, filename), cleanBuffer);
      photoUrl = `/uploads/${filename}`;
    }

    const user = await User.findById(req.user._id);
    user.photoUrl = photoUrl;
    user.completeness = calculateCompleteness(user);
    await user.save();

    invalidateUserDeckCache(user._id);

    return sendSuccess(res, { photoUrl, completeness: user.completeness }, 'Photo uploaded (EXIF stripped).');
  } catch (err) {
    return next(err);
  }
}

async function getGithubSkills(req, res, next) {
  try {
    const result = await suggestSkillsFromGithub(req.params.username);
    return sendSuccess(res, result);
  } catch (err) {
    return next(err);
  }
}

async function getPublicProfile(req, res, next) {
  try {
    const identifier = req.params.username;
    const query = /^[0-9a-fA-F]{24}$/.test(identifier)
      ? { _id: identifier }
      : { username: identifier.toLowerCase() };

    const target = await User.findOne(query)
      .select(
        'name username role photoUrl headline whatToBuild skills roles interests availability modePreference experienceLevel college city links completeness isBanned createdAt'
      )
      .lean();

    if (!target || target.isBanned) {
      return next(new AppError('USER_NOT_FOUND', 'Builder profile not found.', 404));
    }

    const isSelf = req.user && String(req.user._id) === String(target._id);
    if (req.user && !isSelf) {
      const blocked = await Block.findOne({
        $or: [
          { blocker: req.user._id, blocked: target._id },
          { blocker: target._id, blocked: req.user._id },
        ],
      });
      if (blocked) {
        return next(new AppError('USER_NOT_FOUND', 'Builder profile not found.', 404));
      }
    }

    let isMatched = false;
    if (req.user && !isSelf) {
      const matched = await Match.exists({
        users: { $all: [req.user._id, target._id] },
        closed: false,
      });
      isMatched = Boolean(matched);
    }

    // Privacy rule: strip links unless self or matched
    const safeProfile = { ...target };
    if (!isSelf && !isMatched) {
      safeProfile.links = { github: '', linkedin: '', portfolio: '' };
    }

    return sendSuccess(res, {
      profile: safeProfile,
      isSelf: Boolean(isSelf),
      isMatched,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getMyProfile,
  updateMyProfile,
  uploadMyPhoto,
  getGithubSkills,
  getPublicProfile,
};
