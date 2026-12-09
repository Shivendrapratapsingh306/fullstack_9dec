const { Event, Team, User, Announcement, Notification } = require('../models');
const { ROLES } = require('../models/constants');
const { AppError, sendSuccess } = require('../utils/apiResponse');
const { syncDeadlineLock } = require('../services/team.service');

function assertEventOwnerOrAdmin(event, user) {
  if (!event) throw new AppError('EVENT_NOT_FOUND', 'Hackathon event not found.', 404);
  if (user.role === 'ADMIN') return;
  if (String(event.organiserId) !== String(user._id)) {
    throw new AppError('FORBIDDEN', 'You can only manage your own hackathon events.', 403);
  }
}

async function listOrgEvents(req, res, next) {
  try {
    const filter = req.user.role === 'ADMIN' ? {} : { organiserId: req.user._id };
    const events = await Event.find(filter).sort({ createdAt: -1 }).lean();
    const items = events.map((ev) => ({
      ...ev,
      participantCount: (ev.participants || []).length,
      participants: undefined,
    }));
    return sendSuccess(res, { items });
  } catch (err) {
    return next(err);
  }
}

async function getEventStats(req, res, next) {
  try {
    const event = await Event.findById(req.params.id).lean();
    assertEventOwnerOrAdmin(event, req.user);
    await syncDeadlineLock(event);

    const participantIds = (event.participants || []).map((p) => p.userId);
    const [participants, teams, announcements] = await Promise.all([
      User.find({ _id: { $in: participantIds }, isBanned: false })
        .select('name username email roles college city experienceLevel completeness photoUrl')
        .lean(),
      Team.find({ eventId: event._id })
        .populate('captainId', 'name username email')
        .populate('members.userId', 'name username email roles')
        .sort({ createdAt: -1 })
        .lean(),
      Announcement.find({ eventId: event._id }).sort({ createdAt: -1 }).lean(),
    ]);

    const teamedUserIds = new Set();
    for (const t of teams) {
      for (const m of t.members || []) {
        teamedUserIds.add(String(m.userId._id || m.userId));
      }
    }

    const soloBuilders = participants.filter((p) => !teamedUserIds.has(String(p._id)));

    // Supply vs demand across the 8 roles
    const supplyMap = Object.fromEntries(ROLES.map((r) => [r, 0]));
    const demandMap = Object.fromEntries(ROLES.map((r) => [r, 0]));

    for (const u of participants) {
      for (const r of u.roles || []) {
        if (supplyMap[r] !== undefined) supplyMap[r] += 1;
      }
    }
    for (const p of event.participants || []) {
      for (const n of p.needs || []) {
        if (demandMap[n] !== undefined) demandMap[n] += 1;
      }
    }
    for (const t of teams) {
      for (const r of t.openRoles || []) {
        if (demandMap[r] !== undefined) demandMap[r] += 1;
      }
    }

    const roleDistribution = ROLES.map((role) => ({
      role,
      supply: supplyMap[role],
      demand: demandMap[role],
    }));

    return sendSuccess(res, {
      event: {
        _id: event._id,
        name: event.name,
        slug: event.slug,
        teamMin: event.teamMin,
        teamMax: event.teamMax,
        teamDeadline: event.teamDeadline,
        themes: event.themes,
      },
      kpis: {
        totalBuilders: participants.length,
        teamsFormed: teams.length,
        soloBuildersCount: soloBuilders.length,
        teamedBuildersCount: participants.length - soloBuilders.length,
        fullTeamsCount: teams.filter((t) => t.status === 'FULL' || t.members.length >= t.maxSize).length,
      },
      roleDistribution,
      soloBuilders,
      teams,
      announcements,
    });
  } catch (err) {
    return next(err);
  }
}

function escapeCsv(value) {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

async function exportTeamsCsv(req, res, next) {
  try {
    const event = await Event.findById(req.params.id).lean();
    assertEventOwnerOrAdmin(event, req.user);

    const teams = await Team.find({ eventId: event._id })
      .populate('captainId', 'name email username')
      .populate('members.userId', 'name email username')
      .sort({ name: 1 })
      .lean();

    const header = ['Team Name', 'Status', 'Captain', 'Captain Email', 'Member Count', 'Max Size', 'Members', 'Open Roles'];
    const rows = teams.map((t) => [
      escapeCsv(t.name),
      escapeCsv(t.status),
      escapeCsv(t.captainId?.name || ''),
      escapeCsv(t.captainId?.email || ''),
      escapeCsv((t.members || []).length),
      escapeCsv(t.maxSize),
      escapeCsv(
        (t.members || [])
          .map((m) => `${m.userId?.name || 'Member'} (${m.role})`)
          .join('; ')
      ),
      escapeCsv((t.openRoles || []).join('; ')),
    ]);

    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="teams-${event.slug}.csv"`);
    return res.status(200).send(csv);
  } catch (err) {
    return next(err);
  }
}

async function broadcastAnnouncement(req, res, next) {
  try {
    const event = await Event.findById(req.params.id).lean();
    assertEventOwnerOrAdmin(event, req.user);
    if (req.user.role === 'ORGANISER' && !req.user.organiserApproved) {
      return next(new AppError('ORGANISER_PENDING_APPROVAL', 'Organiser approval required.', 403));
    }

    const { title, message, audience } = req.body;
    const teams = await Team.find({ eventId: event._id }).select('members.userId').lean();
    const teamedIds = new Set();
    for (const t of teams) {
      for (const m of t.members || []) teamedIds.add(String(m.userId));
    }

    const recipientIds = (event.participants || [])
      .map((p) => String(p.userId))
      .filter((uid) => (audience === 'SOLO_BUILDERS' ? !teamedIds.has(uid) : true));

    const announcement = await Announcement.create({
      eventId: event._id,
      organiserId: req.user._id,
      title,
      message,
      audience,
      recipientCount: recipientIds.length,
    });

    if (recipientIds.length > 0) {
      const notifDocs = recipientIds.map((uid) => ({
        userId: uid,
        type: 'ANNOUNCEMENT',
        title: `[${event.name}] ${title}`,
        body: message,
        link: `/events/${event._id}`,
      }));
      await Notification.insertMany(notifDocs);

      const io = req.app.get('io');
      if (io) {
        for (const uid of recipientIds) {
          io.to(`user:${uid}`).emit('notify', {
            type: 'ANNOUNCEMENT',
            title: `[${event.name}] ${title}`,
            body: message,
            link: `/events/${event._id}`,
          });
        }
      }
    }

    return sendSuccess(
      res,
      announcement,
      `Announcement sent to ${recipientIds.length} builder(s).`,
      201
    );
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listOrgEvents,
  getEventStats,
  exportTeamsCsv,
  broadcastAnnouncement,
};
