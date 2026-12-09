const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { connectDb, disconnectDb } = require('../src/config/db');
const { createApp } = require('../src/app');
const { seedDatabase } = require('../scripts/seed');
const { User, Event } = require('../src/models');

test('End-to-end API flow: Auth, Privacy, Incomplete Profile Gate, Deck Ranking, Mutual Match, Org CSV & Admin', async (t) => {
  await connectDb({ volatileMemory: true });
  const seedInfo = await seedDatabase({ reset: true });

  const app = createApp();
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}/api/v1`;

  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await disconnectDb();
  });

  async function req(path, { method = 'GET', token, body } = {}) {
    const res = await fetch(`${base}${path}`, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = text;
    }
    return { status: res.status, json };
  }

  // 1. Login Aman, Sara, Organiser, Admin
  const amanLogin = await req('/auth/login', {
    method: 'POST',
    body: { email: 'aman@demo.com', password: 'Builder@123' },
  });
  assert.equal(amanLogin.status, 200);
  const amanToken = amanLogin.json.data.accessToken;

  const orgLogin = await req('/auth/login', {
    method: 'POST',
    body: { email: 'organiser@demo.com', password: 'Organiser@123' },
  });
  assert.equal(orgLogin.status, 200);
  const orgToken = orgLogin.json.data.accessToken;

  const adminLogin = await req('/auth/login', {
    method: 'POST',
    body: { email: 'admin@demo.com', password: 'Admin@123' },
  });
  assert.equal(adminLogin.status, 200);
  const adminToken = adminLogin.json.data.accessToken;

  // 2. Role authorization check (Builder cannot access /admin/reports -> 403)
  const forbiddenAdmin = await req('/admin/reports', { token: amanToken });
  assert.equal(forbiddenAdmin.status, 403);

  // 3. Privacy check: Aman viewing Sara's public profile BEFORE match -> links must be empty
  const preMatchProfile = await req('/users/sara_k', { token: amanToken });
  assert.equal(preMatchProfile.status, 200);
  assert.equal(preMatchProfile.json.data.isMatched, false);
  assert.equal(preMatchProfile.json.data.profile.links.github, '');

  // 4. Ranked Deck contains Sara Khan with explainable score
  const deckRes = await req(`/events/${seedInfo.event1Id}/deck`, { token: amanToken });
  assert.equal(deckRes.status, 200);
  assert.ok(deckRes.json.data.items.length > 0);
  const saraUser = await User.findOne({ username: 'sara_k' });
  const saraCard = deckRes.json.data.items.find((c) => c.id === String(saraUser._id));
  assert.ok(saraCard, 'Sara should appear in Aman ranked deck');
  assert.ok(saraCard.why.reasons.length > 0);

  // 5. Aman swipes right on Sara -> Mutual Match (since Sara already liked Aman in seed)
  const swipeRes = await req(`/events/${seedInfo.event1Id}/swipes`, {
    method: 'POST',
    token: amanToken,
    body: { targetType: 'USER', targetId: String(saraUser._id), action: 'LIKE' },
  });
  assert.equal(swipeRes.status, 200);
  assert.equal(swipeRes.json.data.matched, true);
  assert.ok(swipeRes.json.data.matchId);

  // 6. Privacy check AFTER match: Sara's links now unlocked!
  const postMatchProfile = await req('/users/sara_k', { token: amanToken });
  assert.equal(postMatchProfile.json.data.isMatched, true);
  assert.equal(postMatchProfile.json.data.profile.links.github, 'https://github.com/sara-demo');

  // 7. Incomplete profile (< 60%) cannot swipe (PROF-2)
  const newBuilder = await req('/auth/register', {
    method: 'POST',
    body: { name: 'Incomplete Kid', email: 'inc@test.com', password: 'Password123', role: 'BUILDER' },
  });
  assert.equal(newBuilder.status, 201);
  const incToken = newBuilder.json.data.accessToken;
  await req(`/events/${seedInfo.event1Id}/join`, {
    method: 'POST',
    token: incToken,
    body: { needs: ['BACKEND'] },
  });
  const blockedSwipe = await req(`/events/${seedInfo.event1Id}/swipes`, {
    method: 'POST',
    token: incToken,
    body: { targetType: 'USER', targetId: String(saraUser._id), action: 'LIKE' },
  });
  assert.equal(blockedSwipe.status, 403);
  assert.equal(blockedSwipe.json.error.code, 'PROFILE_INCOMPLETE');

  // 8. Organiser stats & CSV export
  const statsRes = await req(`/org/events/${seedInfo.event1Id}/stats`, { token: orgToken });
  assert.equal(statsRes.status, 200);
  assert.ok(statsRes.json.data.kpis.totalBuilders >= 100);
  assert.equal(statsRes.json.data.roleDistribution.length, 8);

  const csvRes = await req(`/org/events/${seedInfo.event1Id}/export.csv`, { token: orgToken });
  assert.equal(csvRes.status, 200);
  assert.ok(String(csvRes.json).includes('Team Name,Status,Captain'));

  // 9. Admin reports & pending organiser approval
  const reportsRes = await req('/admin/reports', { token: adminToken });
  assert.equal(reportsRes.status, 200);
  assert.equal(reportsRes.json.data.total, 3);

  const pendingOrg = await User.findOne({ email: 'pending.org@demo.com' });
  const approveRes = await req(`/admin/users/${pendingOrg._id}`, {
    method: 'PATCH',
    token: adminToken,
    body: { organiserApproved: true },
  });
  assert.equal(approveRes.status, 200);
  assert.equal(approveRes.json.data.organiserApproved, true);

  // Check event count
  const evCount = await Event.countDocuments();
  assert.equal(evCount, 2);
});
