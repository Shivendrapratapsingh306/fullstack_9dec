const NodeCache = require('node-cache');
const env = require('../config/env');
const {
  Event,
  User,
  Swipe,
  Block,
  Team,
  DeckImpression,
} = require('../models');
const { AppError } = require('../utils/apiResponse');
const { scorePair, scoreTeam } = require('./score');

const deckCache = new NodeCache({
  stdTTL: env.deckCacheSeconds,
  checkperiod: 120,
});

function invalidateUserDeckCache(userId) {
  const uid = String(userId);
  const keys = deckCache.keys();
  for (const key of keys) {
    if (key.includes(`:${uid}:`)) {
      deckCache.del(key);
    }
  }
}

function invalidateEventDeckCache(eventId) {
  const eid = String(eventId);
  const keys = deckCache.keys();
  for (const key of keys) {
    if (key.startsWith(`deck:${eid}:`)) {
      deckCache.del(key);
    }
  }
}

function encodeCursor(offset) {
  return Buffer.from(JSON.stringify({ offset })).toString('base64url');
}

function decodeCursor(cursor) {
  if (!cursor) return 0;
  try {
    const parsed = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'));
    return Math.max(0, Number.parseInt(parsed.offset, 10) || 0);
  } catch {
    return 0;
  }
}

/**
 * Generates and caches a compatibility-ranked deck (builders + open recruiting teams)
 * for one builder in one hackathon event.
 */
async function getDeck({ user, eventId, cursor, filters = {} }) {
  const event = await Event.findById(eventId).lean();
  if (!event) {
    throw new AppError('EVENT_NOT_FOUND', 'Hackathon event not found.', 404);
  }

  const viewerParticipant = (event.participants || []).find(
    (p) => String(p.userId) === String(user._id)
  );
  if (!viewerParticipant) {
    throw new AppError(
      'NOT_EVENT_PARTICIPANT',
      'Join this hackathon space before browsing its teammate deck.',
      403
    );
  }

  const deadlinePassed = Date.now() > new Date(event.teamDeadline).getTime();

  const normalizedFilters = {
    role: filters.role ? String(filters.role).toUpperCase() : '',
    minSkillLevel: filters.minSkillLevel ? Number(filters.minSkillLevel) : 0,
    availability: filters.availability ? String(filters.availability).toUpperCase() : '',
    mode: filters.mode ? String(filters.mode).toUpperCase() : '',
    includeCooldown: filters.includeCooldown === 'true' || filters.includeCooldown === true,
    type: filters.type ? String(filters.type).toUpperCase() : '',
  };

  const cacheKey = `deck:${eventId}:${user._id}:${JSON.stringify(normalizedFilters)}`;
  let rankedItems = deckCache.get(cacheKey);

  if (!rankedItems) {
    // 1. Gather exclusions in parallel: swipes, blocks, existing teams in event
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const [swipes, blocks, eventTeams, impressions] = await Promise.all([
      Swipe.find({ eventId, fromUser: user._id })
        .select('targetType targetId action createdAt')
        .lean(),
      Block.find({ $or: [{ blocker: user._id }, { blocked: user._id }] })
        .select('blocker blocked')
        .lean(),
      Team.find({ eventId })
        .populate('captainId', 'name username photoUrl headline roles interests availability experienceLevel college city lastActiveAt')
        .lean(),
      DeckImpression.find({ eventId, viewerId: user._id })
        .select('targetId count')
        .lean(),
    ]);

    const blockedIds = new Set();
    for (const b of blocks) {
      if (String(b.blocker) === String(user._id)) blockedIds.add(String(b.blocked));
      else blockedIds.add(String(b.blocker));
    }

    const swipedUserIds = new Set([String(user._id)]);
    const swipedTeamIds = new Set();
    for (const s of swipes) {
      const isExpiredCooldownPass =
        normalizedFilters.includeCooldown &&
        s.action === 'PASS' &&
        new Date(s.createdAt) < sevenDaysAgo;
      if (isExpiredCooldownPass) continue;

      if (s.targetType === 'USER') swipedUserIds.add(String(s.targetId));
      if (s.targetType === 'TEAM') swipedTeamIds.add(String(s.targetId));
    }

    const fullOrLockedMemberIds = new Set();
    let viewerTeam = null;
    for (const t of eventTeams) {
      const memberIds = (t.members || []).map((m) => String(m.userId));
      if (memberIds.includes(String(user._id))) {
        viewerTeam = t;
      }
      if (t.status === 'FULL' || t.status === 'LOCKED' || memberIds.length >= t.maxSize) {
        for (const mid of memberIds) fullOrLockedMemberIds.add(mid);
      }
    }

    const impressionMap = new Map();
    for (const imp of impressions) {
      impressionMap.set(String(imp.targetId), imp.count || 0);
    }

    // Build participant needs map
    const needsByUserId = new Map();
    const participantIds = [];
    for (const p of event.participants || []) {
      const uid = String(p.userId);
      needsByUserId.set(uid, p.needs || []);
      if (
        !swipedUserIds.has(uid) &&
        !blockedIds.has(uid) &&
        !fullOrLockedMemberIds.has(uid)
      ) {
        participantIds.push(p.userId);
      }
    }

    // 2. Mongo pre-filter with strict projection (at most 500 candidates)
    const userQuery = {
      _id: { $in: participantIds },
      isBanned: false,
      role: 'BUILDER',
    };

    if (normalizedFilters.role) {
      userQuery.roles = normalizedFilters.role;
    }
    if (normalizedFilters.minSkillLevel > 0) {
      userQuery['skills.level'] = { $gte: normalizedFilters.minSkillLevel };
    }
    if (normalizedFilters.availability) {
      userQuery.availability = normalizedFilters.availability;
    }
    if (normalizedFilters.mode && normalizedFilters.mode !== 'ANY') {
      userQuery.modePreference = { $in: [normalizedFilters.mode, 'ANY'] };
    }

    const candidateUsers =
      normalizedFilters.type === 'TEAM'
        ? []
        : await User.find(userQuery)
            .select(
              'name username photoUrl headline whatToBuild skills roles interests availability modePreference experienceLevel college city lastActiveAt'
            )
            .limit(500)
            .lean();

    const viewerProfile = {
      ...(user.toObject ? user.toObject() : user),
      needs: viewerParticipant.needs || [],
    };

    const scoredUsers = candidateUsers.map((cand) => {
      const candWithNeeds = {
        ...cand,
        needs: needsByUserId.get(String(cand._id)) || [],
      };
      const result = scorePair(viewerProfile, candWithNeeds, {
        impressions: impressionMap.get(String(cand._id)) || 0,
        roleAffinity: user.roleAffinity,
      });

      const topSkills = [...(cand.skills || [])]
        .sort((a, b) => b.level - a.level)
        .slice(0, 5)
        .map((s) => ({ name: s.name, level: s.level }));

      return {
        type: 'USER',
        id: String(cand._id),
        username: cand.username,
        name: cand.name,
        photoUrl: cand.photoUrl || '',
        headline: cand.headline || 'Hackathon Builder',
        whatToBuild: cand.whatToBuild || '',
        roles: cand.roles || [],
        needs: candWithNeeds.needs,
        topSkills,
        interests: cand.interests || [],
        availability: cand.availability || [],
        experienceLevel: cand.experienceLevel || 2,
        college: cand.college || '',
        city: cand.city || '',
        modePreference: cand.modePreference || 'ANY',
        score: result.score,
        why: result.why,
      };
    });

    // 3. Score OPEN recruiting teams (TEAM-2) if viewer is solo
    const scoredTeams = [];
    if (!viewerTeam && normalizedFilters.type !== 'USER') {
      for (const team of eventTeams) {
        if (team.status !== 'OPEN') continue;
        if ((team.members || []).length >= team.maxSize) continue;
        if (swipedTeamIds.has(String(team._id))) continue;
        const captain = team.captainId;
        if (!captain || blockedIds.has(String(captain._id))) continue;

        if (
          normalizedFilters.role &&
          !(team.openRoles || []).includes(normalizedFilters.role)
        ) {
          continue;
        }

        const result = scoreTeam(team, captain, viewerProfile, {
          impressions: impressionMap.get(String(team._id)) || 0,
        });

        scoredTeams.push({
          type: 'TEAM',
          id: String(team._id),
          name: team.name,
          headline:
            team.description ||
            `Recruiting ${(team.openRoles || []).join(', ') || 'teammates'} (${team.members.length}/${team.maxSize} members)`,
          roles: team.openRoles || [],
          openRoles: team.openRoles || [],
          memberCount: (team.members || []).length,
          maxSize: team.maxSize,
          captain: {
            id: String(captain._id),
            name: captain.name,
            username: captain.username,
            photoUrl: captain.photoUrl || '',
          },
          interests: captain.interests || [],
          availability: captain.availability || [],
          college: captain.college || '',
          city: captain.city || '',
          score: result.score,
          why: result.why,
        });
      }
    }

    rankedItems = [...scoredUsers, ...scoredTeams]
      .sort((a, b) => b.score - a.score)
      .slice(0, 50);

    deckCache.set(cacheKey, rankedItems);
  }

  const pageSize = 20;
  const offset = decodeCursor(cursor);
  const pageItems = rankedItems.slice(offset, offset + pageSize);
  const nextOffset = offset + pageSize;
  const nextCursor = nextOffset < rankedItems.length ? encodeCursor(nextOffset) : null;

  // Record impressions softly for down-ranking repeated ignored cards
  if (pageItems.length > 0) {
    const bulkOps = pageItems.map((item) => ({
      updateOne: {
        filter: { eventId, viewerId: user._id, targetId: item.id },
        update: {
          $inc: { count: 1 },
          $set: { lastShownAt: new Date() },
        },
        upsert: true,
      },
    }));
    DeckImpression.bulkWrite(bulkOps).catch(() => {});
  }

  return {
    items: pageItems,
    nextCursor,
    meta: {
      totalRanked: rankedItems.length,
      completeness: user.completeness,
      canSwipe: user.completeness >= 60 && !deadlinePassed,
      deadlinePassed,
      eventName: event.name,
    },
  };
}

module.exports = {
  getDeck,
  invalidateUserDeckCache,
  invalidateEventDeckCache,
};
