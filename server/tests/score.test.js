const test = require('node:test');
const assert = require('node:assert/strict');
const { scorePair, scoreTeam } = require('../src/services/score');

test('Aman -> Sara compatibility score matches PS 10 worked example (64.2 -> 64)', () => {
  const aman = {
    roles: ['FRONTEND'],
    needs: ['BACKEND', 'DESIGN'],
    interests: ['AI', 'EdTech'],
    availability: ['WEEKDAY_EVE', 'WEEKEND_DAY'],
    experienceLevel: 2,
    college: 'GLA University',
    city: 'Mathura',
  };

  const sara = {
    roles: ['BACKEND', 'ML'],
    needs: ['FRONTEND'],
    interests: ['AI', 'HealthTech'],
    availability: ['WEEKDAY_EVE'],
    experienceLevel: 3,
    college: 'GLA University',
    city: 'Mathura',
  };

  const res = scorePair(aman, sara, { applyRerank: false });
  assert.equal(res.score, 64);
  assert.equal(res.why.complementarity, 30.0);
  assert.equal(res.why.interests, 6.7);
  assert.equal(res.why.availability, 10.0);
  assert.equal(res.why.experience, 7.5);
  assert.equal(res.why.proximity, 10.0);
  assert.ok(res.why.reasons.some((r) => r.includes('BACKEND')));
  assert.ok(res.why.reasons.some((r) => r.includes('FRONTEND')));
  assert.ok(res.why.reasons.some((r) => r.includes('AI')));
});

test('Feedback learning (LEARN-1) boosts roles the user keeps liking', () => {
  const viewer = {
    roles: ['FRONTEND'],
    needs: ['DESIGN'],
    interests: ['AI'],
    availability: ['WEEKDAY_EVE'],
    experienceLevel: 2,
    college: 'GLA University',
  };
  const designer = {
    roles: ['DESIGN'],
    needs: ['FRONTEND'],
    interests: ['EdTech'],
    availability: ['WEEKDAY_EVE'],
    experienceLevel: 2,
    college: 'DTU',
  };

  const base = scorePair(viewer, designer, { roleAffinity: {} });
  const boosted = scorePair(viewer, designer, { roleAffinity: { DESIGN: 3 } });
  assert.ok(boosted.score > base.score);
  assert.ok(boosted.why.reasons.some((r) => r.includes('DESIGN')));
});

test('Team card scoring evaluates openRoles coverage against builder roles', () => {
  const team = { openRoles: ['DESIGN', 'ML'] };
  const captain = {
    interests: ['AI', 'EdTech'],
    availability: ['WEEKDAY_EVE'],
    experienceLevel: 2,
    college: 'GLA University',
  };
  const nidhi = {
    roles: ['DESIGN'],
    interests: ['AI', 'EdTech'],
    availability: ['WEEKDAY_EVE'],
    experienceLevel: 2,
    college: 'GLA University',
  };

  const res = scoreTeam(team, captain, nidhi);
  assert.equal(res.why.complementarity, 20.0); // 1 of 2 open roles = 0.5 * 40
  assert.equal(res.score, 80); // 20 + 20 + 20 + 10 + 10
});
