const test = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const { connectDb, disconnectDb } = require('../src/config/db');
const { User, Skill, Event, Match, Team, Invite } = require('../src/models');
const { processSwipe } = require('../src/services/swipe.service');
const { createTeam, inviteToTeam, respondToInvite } = require('../src/services/team.service');
const { blockUser } = require('../src/services/safety.service');
const { sendChatMessage } = require('../src/services/chat.service');

test('Concurrency & edge cases: mutual swipe creates 1 match, atomic seat cap returns 409 TEAM_FULL, block closes chat, clientId dedupes', async (t) => {
  await connectDb({ volatileMemory: true });
  t.after(async () => {
    await disconnectDb();
  });

  const skill = await Skill.create({ name: 'React', category: 'Frontend', aliases: [] });
  const hash = await bcrypt.hash('Pass@123', 6);

  const [u1, u2, u3, org] = await User.create([
    {
      name: 'User One',
      email: 'u1@test.com',
      passwordHash: hash,
      username: 'user_one',
      roles: ['FRONTEND'],
      skills: [{ skillId: skill._id, name: 'React', level: 4 }],
      completeness: 80,
    },
    {
      name: 'User Two',
      email: 'u2@test.com',
      passwordHash: hash,
      username: 'user_two',
      roles: ['BACKEND'],
      skills: [{ skillId: skill._id, name: 'React', level: 4 }],
      completeness: 80,
    },
    {
      name: 'User Three',
      email: 'u3@test.com',
      passwordHash: hash,
      username: 'user_three',
      roles: ['DESIGN'],
      skills: [{ skillId: skill._id, name: 'React', level: 4 }],
      completeness: 80,
    },
    {
      name: 'Org',
      email: 'org@test.com',
      passwordHash: hash,
      role: 'ORGANISER',
      username: 'org_test',
      completeness: 100,
    },
  ]);

  const event = await Event.create({
    organiserId: org._id,
    name: 'Concurrency Hack',
    slug: 'concurrency-hack',
    startAt: new Date(),
    endAt: new Date(Date.now() + 86400000),
    teamDeadline: new Date(Date.now() + 172800000),
    teamMin: 2,
    teamMax: 2,
    themes: ['AI'],
    participants: [
      { userId: u1._id, needs: ['BACKEND'] },
      { userId: u2._id, needs: ['FRONTEND'] },
      { userId: u3._id, needs: ['FRONTEND'] },
    ],
  });

  // 1. Both users swipe right concurrently at the same instant
  const [r1, r2] = await Promise.all([
    processSwipe({ user: u1, eventId: event._id, targetType: 'USER', targetId: u2._id, action: 'LIKE' }),
    processSwipe({ user: u2, eventId: event._id, targetType: 'USER', targetId: u1._id, action: 'LIKE' }),
  ]);

  const matchCount = await Match.countDocuments({ eventId: event._id });
  assert.equal(matchCount, 1, 'Exactly one match document must exist');
  assert.ok(r1.matched || r2.matched);

  // Match u1 and u3 too so we can invite both to a size-2 team
  await processSwipe({ user: u1, eventId: event._id, targetType: 'USER', targetId: u3._id, action: 'LIKE' });
  await processSwipe({ user: u3, eventId: event._id, targetType: 'USER', targetId: u1._id, action: 'LIKE' });

  // 2. Chat clientId deduplication
  const match12 = await Match.findOne({ users: { $all: [u1._id, u2._id] } });
  const m1 = await sendChatMessage({ matchId: match12._id, user: u1, text: 'Hello!', clientId: 'dup-123' });
  const m2 = await sendChatMessage({ matchId: match12._id, user: u1, text: 'Hello!', clientId: 'dup-123' });
  assert.equal(m1.deduped, false);
  assert.equal(m2.deduped, true);

  // 3. Atomic team seat check: maxSize = 2, u1 is captain (1/2), invite u2 & u3, both accept concurrently!
  const team = await createTeam({
    user: u1,
    eventId: event._id,
    name: 'AtomicTeam',
    maxSize: 2,
    openRoles: ['BACKEND', 'DESIGN'],
  });
  const inv2 = await inviteToTeam({ user: u1, teamId: team._id, inviteeId: u2._id, role: 'BACKEND' });
  const inv3 = await inviteToTeam({ user: u1, teamId: team._id, inviteeId: u3._id, role: 'DESIGN' });

  const results = await Promise.allSettled([
    respondToInvite({ user: u2, inviteId: inv2._id, action: 'ACCEPT' }),
    respondToInvite({ user: u3, inviteId: inv3._id, action: 'ACCEPT' }),
  ]);

  const fulfilled = results.filter((r) => r.status === 'fulfilled');
  const rejected = results.filter((r) => r.status === 'rejected');
  assert.equal(fulfilled.length, 1, 'Only one invitee can claim the final seat');
  assert.equal(rejected.length, 1, 'Second concurrent invitee must fail');
  assert.equal(rejected[0].reason.code, 'TEAM_FULL');

  const finalTeam = await Team.findById(team._id);
  assert.equal(finalTeam.members.length, 2);
  assert.equal(finalTeam.status, 'FULL');

  // 4. Blocking closes match and locks chat
  await blockUser({ blockerId: u1._id, blockedId: u2._id });
  const closedMatch = await Match.findById(match12._id);
  assert.equal(closedMatch.closed, true);
  await assert.rejects(
    () => sendChatMessage({ matchId: match12._id, user: u2, text: 'Still there?' }),
    (err) => err.code === 'MATCH_CLOSED'
  );
});
