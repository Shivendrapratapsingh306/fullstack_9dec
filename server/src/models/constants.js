const ROLES = [
  'FRONTEND',
  'BACKEND',
  'FULLSTACK',
  'ML',
  'DESIGN',
  'MOBILE',
  'DEVOPS',
  'PITCH/PM',
];

const AVAILABILITY_SLOTS = [
  'WEEKDAY_DAY',
  'WEEKDAY_EVE',
  'WEEKEND_DAY',
  'WEEKEND_EVE',
];

const AVAILABILITY_LABELS = {
  WEEKDAY_DAY: 'Weekday Days',
  WEEKDAY_EVE: 'Weekday Evenings',
  WEEKEND_DAY: 'Weekend Days',
  WEEKEND_EVE: 'Weekend Evenings',
};

const USER_ROLES = ['BUILDER', 'ORGANISER', 'ADMIN'];

const SWIPE_ACTIONS = ['LIKE', 'PASS', 'SUPER'];

const TEAM_STATUSES = ['OPEN', 'FULL', 'LOCKED'];

const INTEREST_OPTIONS = [
  'AI',
  'EdTech',
  'HealthTech',
  'FinTech',
  'Web3',
  'DevTools',
  'Climate',
  'Robotics',
  'Gaming',
  'Cybersecurity',
  'Social Impact',
  'SaaS',
];

module.exports = {
  ROLES,
  AVAILABILITY_SLOTS,
  AVAILABILITY_LABELS,
  USER_ROLES,
  SWIPE_ACTIONS,
  TEAM_STATUSES,
  INTEREST_OPTIONS,
};
