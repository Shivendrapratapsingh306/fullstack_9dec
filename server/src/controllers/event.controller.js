const { Event, Team, Announcement } = require('../models');
const { AppError, sendSuccess, parsePagination, paginatedResult } = require('../utils/apiResponse');
const { invalidateEventDeckCache } = require('../services/deck.service');
const { syncDeadlineLock } = require('../services/team.service');

async function slugifyUnique(name) {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
  let slug = base || 'hackathon';
  let idx = 1;
  while (await Event.exists({ slug })) {
    slug = `${base}-${idx}`;
    idx += 1;
  }
  return slug;
}

async function listEvents(req, res, next) {
  try {
    const { page, limit, skip, sort, search } = parsePagination(req.query);
    const filter = {};
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { themes: { $regex: search, $options: 'i' } },
        { location: { $regex: search, $options: 'i' } },
      ];
    }

    const [events, total] = await Promise.all([
      Event.find(filter)
        .populate('organiserId', 'name username college')
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .lean(),
      Event.countDocuments(filter),
    ]);

    const eventIds = events.map((e) => e._id);
    const [teams, userTeams] = await Promise.all([
      Team.aggregate([
        { $match: { eventId: { $in: eventIds } } },
        { $group: { _id: '$eventId', count: { $sum: 1 } } },
      ]),
      req.user
        ? Team.find({ eventId: { $in: eventIds }, 'members.userId': req.user._id })
            .select('_id eventId name status members maxSize')
            .lean()
        : [],
    ]);

    const teamCountMap = new Map(teams.map((t) => [String(t._id), t.count]));
    const myTeamByEvent = new Map(userTeams.map((t) => [String(t.eventId), t]));

    const items = events.map((ev) => {
      const myParticipation = req.user
        ? (ev.participants || []).find((p) => String(p.userId) === String(req.user._id))
        : null;
      const myTeam = myTeamByEvent.get(String(ev._id)) || null;
      return {
        _id: ev._id,
        name: ev.name,
        slug: ev.slug,
        description: ev.description,
        mode: ev.mode,
        location: ev.location,
        startAt: ev.startAt,
        endAt: ev.endAt,
        teamMin: ev.teamMin,
        teamMax: ev.teamMax,
        themes: ev.themes,
        teamDeadline: ev.teamDeadline,
        deadlinePassed: Date.now() > new Date(ev.teamDeadline).getTime(),
        organiser: ev.organiserId,
        participantCount: (ev.participants || []).length,
        teamCount: teamCountMap.get(String(ev._id)) || 0,
        isJoined: Boolean(myParticipation),
        myNeeds: myParticipation ? myParticipation.needs : [],
        myTeam: myTeam
          ? {
              _id: myTeam._id,
              name: myTeam.name,
              status: myTeam.status,
              memberCount: myTeam.members.length,
              maxSize: myTeam.maxSize,
            }
          : null,
      };
    });

    return sendSuccess(res, paginatedResult(items, total, page, limit));
  } catch (err) {
    return next(err);
  }
}

async function createEvent(req, res, next) {
  try {
    const slug = await slugifyUnique(req.body.name);
    const event = await Event.create({
      ...req.body,
      slug,
      organiserId: req.user._id,
    });
    return sendSuccess(res, event, 'Hackathon space created.', 201);
  } catch (err) {
    return next(err);
  }
}

async function getEvent(req, res, next) {
  try {
    const event = await Event.findById(req.params.id)
      .populate('organiserId', 'name username college')
      .lean();
    if (!event) {
      return next(new AppError('EVENT_NOT_FOUND', 'Hackathon event not found.', 404));
    }

    await syncDeadlineLock(event);

    const [teams, announcements] = await Promise.all([
      Team.find({ eventId: event._id })
        .populate('captainId', 'name username photoUrl')
        .populate('members.userId', 'name username photoUrl roles')
        .sort({ createdAt: -1 })
        .lean(),
      Announcement.find({ eventId: event._id })
        .sort({ createdAt: -1 })
        .limit(10)
        .lean(),
    ]);

    const myParticipation = req.user
      ? (event.participants || []).find((p) => String(p.userId) === String(req.user._id))
      : null;
    const myTeam = req.user
      ? teams.find((t) =>
          (t.members || []).some((m) => String(m.userId._id || m.userId) === String(req.user._id))
        ) || null
      : null;

    return sendSuccess(res, {
      event: {
        ...event,
        participantCount: (event.participants || []).length,
        participants: undefined,
        deadlinePassed: Date.now() > new Date(event.teamDeadline).getTime(),
      },
      isJoined: Boolean(myParticipation),
      myNeeds: myParticipation ? myParticipation.needs : [],
      myTeam,
      teams,
      announcements,
    });
  } catch (err) {
    return next(err);
  }
}

async function joinEvent(req, res, next) {
  try {
    if (req.user.role !== 'BUILDER') {
      return next(new AppError('FORBIDDEN', 'Only builders join hackathon decks.', 403));
    }
    const event = await Event.findById(req.params.id);
    if (!event) {
      return next(new AppError('EVENT_NOT_FOUND', 'Hackathon event not found.', 404));
    }

    const { needs } = req.body;
    const existingIdx = event.participants.findIndex(
      (p) => String(p.userId) === String(req.user._id)
    );
    if (existingIdx >= 0) {
      event.participants[existingIdx].needs = needs;
    } else {
      event.participants.push({
        userId: req.user._id,
        needs,
        joinedAt: new Date(),
      });
    }
    await event.save();
    invalidateEventDeckCache(event._id);

    return sendSuccess(
      res,
      {
        eventId: String(event._id),
        isJoined: true,
        needs,
        participantCount: event.participants.length,
      },
      existingIdx >= 0 ? 'Updated your teammate needs.' : `Joined ${event.name}!`
    );
  } catch (err) {
    return next(err);
  }
}

async function leaveEvent(req, res, next) {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) {
      return next(new AppError('EVENT_NOT_FOUND', 'Hackathon event not found.', 404));
    }

    const inTeam = await Team.findOne({ eventId: event._id, 'members.userId': req.user._id });
    if (inTeam) {
      return next(
        new AppError('LEAVE_TEAM_FIRST', 'Leave your current team before leaving the hackathon.', 409)
      );
    }

    event.participants = event.participants.filter(
      (p) => String(p.userId) !== String(req.user._id)
    );
    await event.save();
    invalidateEventDeckCache(event._id);

    return sendSuccess(res, { eventId: String(event._id), isJoined: false }, 'Left hackathon space.');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listEvents,
  createEvent,
  getEvent,
  joinEvent,
  leaveEvent,
};
