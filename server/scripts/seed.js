const bcrypt = require('bcryptjs');
const { connectDb, disconnectDb } = require('../src/config/db');
const {
  User,
  Skill,
  Event,
  Swipe,
  Match,
  Message,
  Team,
  Invite,
  JoinRequest,
  Report,
  Block,
  Notification,
  Announcement,
  DeckImpression,
} = require('../src/models');
const { INTEREST_OPTIONS, AVAILABILITY_SLOTS } = require('../src/models/constants');
const { calculateCompleteness } = require('../src/utils/completeness');
const { buildPairKey } = require('../src/services/swipe.service');

const SKILLS_SEED = [
  { name: 'React', category: 'Frontend', aliases: ['React.js', 'ReactJS', 'JavaScript'] },
  { name: 'Next.js', category: 'Frontend', aliases: ['Next', 'TypeScript'] },
  { name: 'Tailwind CSS', category: 'Frontend', aliases: ['Tailwind'] },
  { name: 'TypeScript', category: 'Frontend', aliases: ['TS'] },
  { name: 'Vue.js', category: 'Frontend', aliases: ['Vue'] },
  { name: 'Node.js', category: 'Backend', aliases: ['Node', 'JavaScript'] },
  { name: 'Express', category: 'Backend', aliases: ['Express.js'] },
  { name: 'MongoDB', category: 'Backend', aliases: ['Mongoose', 'NoSQL'] },
  { name: 'PostgreSQL', category: 'Backend', aliases: ['Postgres', 'SQL'] },
  { name: 'Python', category: 'Backend', aliases: ['py'] },
  { name: 'FastAPI', category: 'Backend', aliases: ['Python'] },
  { name: 'Django', category: 'Backend', aliases: ['Python'] },
  { name: 'Go', category: 'Backend', aliases: ['Golang'] },
  { name: 'GraphQL', category: 'Backend', aliases: ['Apollo'] },
  { name: 'Redis', category: 'Backend', aliases: ['Upstash'] },
  { name: 'Socket.io', category: 'Backend', aliases: ['WebSockets'] },
  { name: 'PyTorch', category: 'AI/ML', aliases: ['Torch', 'Deep Learning'] },
  { name: 'TensorFlow', category: 'AI/ML', aliases: ['Keras'] },
  { name: 'LangChain', category: 'AI/ML', aliases: ['LLM', 'RAG'] },
  { name: 'OpenAI API', category: 'AI/ML', aliases: ['GPT', 'AI'] },
  { name: 'Scikit-learn', category: 'AI/ML', aliases: ['sklearn'] },
  { name: 'Figma', category: 'Design', aliases: ['UI', 'Prototyping'] },
  { name: 'UI/UX Research', category: 'Design', aliases: ['UX', 'Wireframing'] },
  { name: 'Framer Motion', category: 'Design', aliases: ['Animation'] },
  { name: 'Blender', category: 'Design', aliases: ['3D'] },
  { name: 'React Native', category: 'Mobile', aliases: ['Expo'] },
  { name: 'Flutter', category: 'Mobile', aliases: ['Dart'] },
  { name: 'Kotlin', category: 'Mobile', aliases: ['Android'] },
  { name: 'Swift', category: 'Mobile', aliases: ['iOS'] },
  { name: 'Docker', category: 'DevOps', aliases: ['Containers'] },
  { name: 'Kubernetes', category: 'DevOps', aliases: ['k8s'] },
  { name: 'AWS', category: 'DevOps', aliases: ['Cloud', 'EC2'] },
  { name: 'CI/CD', category: 'DevOps', aliases: ['GitHub Actions'] },
  { name: 'Product Strategy', category: 'Product', aliases: ['PM', 'Roadmap'] },
  { name: 'Pitch Decking', category: 'Product', aliases: ['Storytelling', 'Demo'] },
];

const FIRST_NAMES = [
  'Aarav', 'Vivaan', 'Aditya', 'Vihaan', 'Arjun', 'Reyansh', 'Krishna', 'Ishaan', 'Shaurya', 'Atharv',
  'Ananya', 'Diya', 'Myra', 'Aadhya', 'Pari', 'Ira', 'Riya', 'Kavya', 'Meera', 'Sanya',
  'Rohan', 'Karan', 'Siddharth', 'Kabir', 'Dev', 'Nikhil', 'Pranav', 'Harsh', 'Yash', 'Varun',
  'Priya', 'Sneha', 'Tanvi', 'Neha', 'Pooja', 'Shreya', 'Aditi', 'Nandini', 'Kriti', 'Simran',
];
const LAST_NAMES = [
  'Sharma', 'Verma', 'Gupta', 'Singh', 'Patel', 'Kumar', 'Joshi', 'Mehta', 'Nair', 'Reddy',
  'Kapoor', 'Malhotra', 'Agarwal', 'Bansal', 'Rao', 'Iyer', 'Chauhan', 'Mishra', 'Tiwari', 'Kulkarni',
];
const COLLEGES = [
  { college: 'GLA University', city: 'Mathura' },
  { college: 'GLA University', city: 'Mathura' },
  { college: 'DTU Delhi', city: 'Delhi' },
  { college: 'IIIT Delhi', city: 'Delhi' },
  { college: 'NIT Kurukshetra', city: 'Kurukshetra' },
  { college: 'BITS Pilani', city: 'Pilani' },
  { college: 'IIIT Hyderabad', city: 'Hyderabad' },
  { college: 'RVCE Bengaluru', city: 'Bengaluru' },
];

// Deliberately unbalanced role distribution: lots of FRONTEND, fewer DESIGN / DEVOPS / PITCH/PM
const WEIGHTED_ROLES = [
  'FRONTEND', 'FRONTEND', 'FRONTEND', 'FRONTEND', 'FRONTEND',
  'FULLSTACK', 'FULLSTACK', 'FULLSTACK',
  'BACKEND', 'BACKEND', 'BACKEND',
  'ML', 'ML',
  'MOBILE',
  'DESIGN',
  'DEVOPS',
  'PITCH/PM',
];

const HEADLINES = {
  FRONTEND: 'React + Tailwind specialist building crisp interfaces',
  BACKEND: 'API & distributed systems builder with Node/Go',
  FULLSTACK: 'End-to-end MERN & TypeScript product shipper',
  ML: 'Applied ML & LLM engineer focused on RAG pipelines',
  DESIGN: 'Product designer crafting clean Figma systems & flows',
  MOBILE: 'Cross-platform Flutter & React Native builder',
  DEVOPS: 'Cloud, Docker & zero-downtime deployment wizard',
  'PITCH/PM': 'Product strategist & hackathon storyteller',
};

function pick(arr, idx) {
  return arr[idx % arr.length];
}

async function seedDatabase({ reset = true } = {}) {
  if (reset) {
    await Promise.all([
      User.deleteMany({}),
      Skill.deleteMany({}),
      Event.deleteMany({}),
      Swipe.deleteMany({}),
      Match.deleteMany({}),
      Message.deleteMany({}),
      Team.deleteMany({}),
      Invite.deleteMany({}),
      JoinRequest.deleteMany({}),
      Report.deleteMany({}),
      Block.deleteMany({}),
      Notification.deleteMany({}),
      Announcement.deleteMany({}),
      DeckImpression.deleteMany({}),
    ]);
  }

  const skills = await Skill.insertMany(SKILLS_SEED);
  const skillByName = new Map(skills.map((s) => [s.name, s]));

  const passwordHash = await bcrypt.hash('Builder@123', 8);
  const adminHash = await bcrypt.hash('Admin@123', 8);
  const orgHash = await bcrypt.hash('Organiser@123', 8);

  const admin = await User.create({
    name: 'Platform Admin',
    email: 'admin@demo.com',
    passwordHash: adminHash,
    role: 'ADMIN',
    organiserApproved: true,
    username: 'admin_teamup',
    headline: 'Trust, Safety & Taxonomy Moderator',
    completeness: 100,
  });

  const organiser1 = await User.create({
    name: 'Dr. Anjali Rao',
    email: 'organiser@demo.com',
    passwordHash: orgHash,
    role: 'ORGANISER',
    organiserApproved: true,
    username: 'gla_organiser',
    college: 'GLA University',
    city: 'Mathura',
    headline: 'Lead Hackathon Organiser @ GLA University',
    completeness: 100,
  });

  await User.create({
    name: 'Ritik Malhotra',
    email: 'pending.org@demo.com',
    passwordHash: orgHash,
    role: 'ORGANISER',
    organiserApproved: false,
    username: 'ritik_org',
    college: 'DTU Delhi',
    city: 'Delhi',
    headline: 'Awaiting Admin approval for campus sprint',
    completeness: 100,
  });

  // Core walkthrough personas (Page 6)
  const amanData = {
    name: 'Aman Verma',
    email: 'aman@demo.com',
    passwordHash,
    role: 'BUILDER',
    username: 'aman_v',
    headline: 'React + Tailwind frontend builder looking for backend & design',
    whatToBuild: 'An AI-powered study & mentor matcher for campus cohorts',
    skills: [
      { skillId: skillByName.get('React')._id, name: 'React', level: 4 },
      { skillId: skillByName.get('Tailwind CSS')._id, name: 'Tailwind CSS', level: 4 },
      { skillId: skillByName.get('TypeScript')._id, name: 'TypeScript', level: 3 },
    ],
    roles: ['FRONTEND'],
    interests: ['AI', 'EdTech'],
    availability: ['WEEKDAY_EVE', 'WEEKEND_DAY'],
    modePreference: 'ANY',
    experienceLevel: 2,
    college: 'GLA University',
    city: 'Mathura',
    links: {
      github: 'https://github.com/aman-demo',
      linkedin: 'https://linkedin.com/in/aman-demo',
      portfolio: 'https://aman.demo.dev',
    },
  };
  amanData.completeness = calculateCompleteness(amanData);

  const saraData = {
    name: 'Sara Khan',
    email: 'sara@demo.com',
    passwordHash,
    role: 'BUILDER',
    username: 'sara_k',
    headline: 'Node + ML backend architect, loves health & AI data',
    whatToBuild: 'Real-time triage assistant with Node.js, MongoDB & vector search',
    skills: [
      { skillId: skillByName.get('Node.js')._id, name: 'Node.js', level: 4 },
      { skillId: skillByName.get('MongoDB')._id, name: 'MongoDB', level: 3 },
      { skillId: skillByName.get('PyTorch')._id, name: 'PyTorch', level: 2 },
    ],
    roles: ['BACKEND', 'ML'],
    interests: ['AI', 'HealthTech'],
    availability: ['WEEKDAY_EVE'],
    modePreference: 'ANY',
    experienceLevel: 3,
    college: 'GLA University',
    city: 'Mathura',
    links: {
      github: 'https://github.com/sara-demo',
      linkedin: 'https://linkedin.com/in/sara-demo',
      portfolio: 'https://sara-builds.dev',
    },
  };
  saraData.completeness = calculateCompleteness(saraData);

  const nidhiData = {
    name: 'Nidhi Patel',
    email: 'nidhi@demo.com',
    passwordHash,
    role: 'BUILDER',
    username: 'nidhi_ux',
    headline: 'Figma 5/5 product designer · motion & pitch storytelling',
    whatToBuild: 'Human-centered UX that turns complex AI into intuitive products',
    skills: [
      { skillId: skillByName.get('Figma')._id, name: 'Figma', level: 5 },
      { skillId: skillByName.get('UI/UX Research')._id, name: 'UI/UX Research', level: 4 },
      { skillId: skillByName.get('Pitch Decking')._id, name: 'Pitch Decking', level: 4 },
    ],
    roles: ['DESIGN', 'PITCH/PM'],
    interests: ['AI', 'EdTech', 'HealthTech'],
    availability: ['WEEKDAY_EVE', 'WEEKEND_DAY'],
    modePreference: 'ANY',
    experienceLevel: 2,
    college: 'GLA University',
    city: 'Mathura',
    links: {
      github: 'https://github.com/nidhi-design',
      linkedin: 'https://linkedin.com/in/nidhi-design',
      portfolio: 'https://dribbble.com/nidhi',
    },
  };
  nidhiData.completeness = calculateCompleteness(nidhiData);

  const [aman, sara, nidhi] = await User.insertMany([amanData, saraData, nidhiData]);

  // Generate 147 additional builders (total 150 builders)
  const skillPoolByRole = {
    FRONTEND: ['React', 'Next.js', 'Tailwind CSS', 'TypeScript', 'Vue.js'],
    BACKEND: ['Node.js', 'Express', 'MongoDB', 'PostgreSQL', 'FastAPI', 'Go', 'Redis'],
    FULLSTACK: ['React', 'Node.js', 'MongoDB', 'TypeScript', 'Next.js', 'PostgreSQL'],
    ML: ['Python', 'PyTorch', 'TensorFlow', 'LangChain', 'OpenAI API', 'Scikit-learn'],
    DESIGN: ['Figma', 'UI/UX Research', 'Framer Motion', 'Blender'],
    MOBILE: ['React Native', 'Flutter', 'Kotlin', 'Swift'],
    DEVOPS: ['Docker', 'Kubernetes', 'AWS', 'CI/CD'],
    'PITCH/PM': ['Product Strategy', 'Pitch Decking', 'UI/UX Research'],
  };

  const extraBuildersPayload = [];
  for (let i = 1; i <= 147; i += 1) {
    const primaryRole = WEIGHTED_ROLES[i % WEIGHTED_ROLES.length];
    const secondaryRole =
      i % 4 === 0 ? WEIGHTED_ROLES[(i + 5) % WEIGHTED_ROLES.length] : null;
    const roles = secondaryRole && secondaryRole !== primaryRole
      ? [primaryRole, secondaryRole]
      : [primaryRole];

    const poolNames = skillPoolByRole[primaryRole] || ['React', 'Node.js'];
    const chosenSkills = poolNames.slice(0, 3).map((sName, idx) => {
      const sk = skillByName.get(sName);
      return {
        skillId: sk._id,
        name: sk.name,
        level: Math.max(2, 5 - ((i + idx) % 4)),
      };
    });

    const loc = COLLEGES[i % COLLEGES.length];
    const int1 = pick(INTEREST_OPTIONS, i);
    const int2 = pick(INTEREST_OPTIONS, i + 3);
    const interests = int1 === int2 ? [int1] : [int1, int2];
    const av1 = pick(AVAILABILITY_SLOTS, i);
    const av2 = pick(AVAILABILITY_SLOTS, i + 1);
    const availability = av1 === av2 ? [av1] : [av1, av2];

    const first = pick(FIRST_NAMES, i * 3);
    const last = pick(LAST_NAMES, i * 7);
    const doc = {
      name: `${first} ${last}`,
      email: `builder${i}@demo.com`,
      passwordHash,
      role: 'BUILDER',
      username: `${first.toLowerCase()}_${last.toLowerCase()}_${i}`,
      headline: HEADLINES[primaryRole],
      whatToBuild: `Shipping an impactful ${interests[0]} project in 36 hours`,
      skills: chosenSkills,
      roles,
      interests,
      availability,
      modePreference: i % 5 === 0 ? 'REMOTE' : i % 3 === 0 ? 'IN_PERSON' : 'ANY',
      experienceLevel: (i % 4) + 1,
      college: loc.college,
      city: loc.city,
      links: {
        github: `https://github.com/${first.toLowerCase()}${i}`,
        linkedin: `https://linkedin.com/in/${first.toLowerCase()}${i}`,
        portfolio: '',
      },
      lastActiveAt: new Date(Date.now() - (i % 48) * 3600000),
    };
    doc.completeness = calculateCompleteness(doc);
    extraBuildersPayload.push(doc);
  }

  const extraBuilders = await User.insertMany(extraBuildersPayload);
  const allBuilders = [aman, sara, nidhi, ...extraBuilders];

  // 2 Hackathon Events
  const now = Date.now();
  const glaParticipants = [
    { userId: aman._id, needs: ['BACKEND', 'DESIGN'], joinedAt: new Date() },
    { userId: sara._id, needs: ['FRONTEND'], joinedAt: new Date() },
    { userId: nidhi._id, needs: ['FRONTEND', 'BACKEND'], joinedAt: new Date() },
    ...extraBuilders.slice(0, 115).map((b, idx) => {
      const bRole = b.roles[0];
      const needs = bRole === 'FRONTEND'
        ? ['BACKEND', 'DESIGN']
        : bRole === 'BACKEND'
          ? ['FRONTEND', 'ML']
          : bRole === 'DESIGN'
            ? ['FRONTEND', 'BACKEND']
            : ['FRONTEND', 'PITCH/PM'];
      return {
        userId: b._id,
        needs: idx % 2 === 0 ? needs : [needs[0]],
        joinedAt: new Date(now - (idx % 72) * 3600000),
      };
    }),
  ];

  const bharatParticipants = [
    { userId: aman._id, needs: ['ML', 'DESIGN'], joinedAt: new Date() },
    ...extraBuilders.slice(50, 140).map((b) => ({
      userId: b._id,
      needs: b.roles[0] === 'ML' ? ['FRONTEND', 'BACKEND'] : ['ML', 'DESIGN'],
      joinedAt: new Date(),
    })),
  ];

  const [event1, event2] = await Event.insertMany([
    {
      organiserId: organiser1._id,
      name: 'GLA HackFest 2026',
      slug: 'gla-hackfest-2026',
      description:
        '36-hour flagship campus & national hackathon focused on AI, EdTech, and HealthTech solutions. Form balanced 2-4 member teams before the team lock deadline.',
      mode: 'HYBRID',
      location: 'GLA University Campus, Mathura & Discord',
      startAt: new Date(now + 2 * 24 * 3600000),
      endAt: new Date(now + 4 * 24 * 3600000),
      teamDeadline: new Date(now + 5 * 24 * 3600000),
      teamMin: 2,
      teamMax: 4,
      themes: ['AI', 'EdTech', 'HealthTech'],
      participants: glaParticipants,
    },
    {
      organiserId: organiser1._id,
      name: 'BuildForBharat AI Sprint',
      slug: 'buildforbharat-ai-sprint',
      description:
        'Weekend online buildathon tackling FinTech inclusion, Climate resilience, and Applied AI for Bharat.',
      mode: 'REMOTE',
      location: 'Remote (All India)',
      startAt: new Date(now + 7 * 24 * 3600000),
      endAt: new Date(now + 9 * 24 * 3600000),
      teamDeadline: new Date(now + 10 * 24 * 3600000),
      teamMin: 2,
      teamMax: 5,
      themes: ['AI', 'FinTech', 'Climate', 'Social Impact'],
      participants: bharatParticipants,
    },
  ]);

  // Sara already swiped LIKE on Aman in GLA HackFest 2026 so Aman's right-swipe triggers instant match!
  await Swipe.create({
    eventId: event1._id,
    fromUser: sara._id,
    targetType: 'USER',
    targetId: aman._id,
    action: 'LIKE',
    createdAt: new Date(now - 2 * 3600000),
  });

  // Also have a couple of extra builders already like Aman so Aman sees instant match opportunities!
  await Swipe.insertMany([
    {
      eventId: event1._id,
      fromUser: extraBuilders[4]._id,
      targetType: 'USER',
      targetId: aman._id,
      action: 'LIKE',
    },
    {
      eventId: event1._id,
      fromUser: extraBuilders[9]._id,
      targetType: 'USER',
      targetId: aman._id,
      action: 'SUPER',
    },
  ]);

  // 10 Teams in various states across Event 1 & Event 2
  const teamsPayload = [];
  let cursor = 20;
  const teamNames = [
    'CodeStorm', 'NeuralNinjas', 'ByteCraft', 'PulseAI', 'CampusFlow',
    'EduSpark', 'MediSync', 'StackForge', 'PixelOps', 'FinBridge',
  ];
  for (let t = 0; t < 10; t += 1) {
    const ev = t < 7 ? event1 : event2;
    const cap = extraBuilders[cursor];
    const m2 = extraBuilders[cursor + 1];
    const m3 = extraBuilders[cursor + 2];
    const m4 = extraBuilders[cursor + 3];
    cursor += 4;

    const isFull = t === 7 || t === 8;
    const members = isFull
      ? [
          { userId: cap._id, role: cap.roles[0] },
          { userId: m2._id, role: m2.roles[0] },
          { userId: m3._id, role: m3.roles[0] },
          { userId: m4._id, role: m4.roles[0] },
        ]
      : [
          { userId: cap._id, role: cap.roles[0] },
          { userId: m2._id, role: m2.roles[0] },
        ];

    const openRoles = isFull
      ? []
      : t % 3 === 0
        ? ['DESIGN', 'ML']
        : t % 3 === 1
          ? ['BACKEND', 'DEVOPS']
          : ['DESIGN', 'PITCH/PM'];

    teamsPayload.push({
      eventId: ev._id,
      name: teamNames[t],
      description: `Building a ${ev.themes[0]} MVP for ${ev.name}. Looking for committed builders!`,
      captainId: cap._id,
      members,
      maxSize: 4,
      openRoles,
      status: isFull ? 'FULL' : 'OPEN',
    });
  }
  const seededTeams = await Team.insertMany(teamsPayload);

  // Sample pending invite & join request for Nidhi / seeded builders
  await Invite.create({
    eventId: event1._id,
    teamId: seededTeams[0]._id,
    userId: nidhi._id,
    invitedBy: seededTeams[0].captainId,
    role: 'DESIGN',
    status: 'PENDING',
  });
  await JoinRequest.create({
    eventId: event1._id,
    teamId: seededTeams[1]._id,
    userId: extraBuilders[100]._id,
    role: 'BACKEND',
    message: 'Experienced in Node + Redis, would love to help ship!',
    status: 'PENDING',
  });

  // 20 Matches with realistic chats
  const matchDocs = [];
  const swipeBatch = [];
  for (let m = 0; m < 20; m += 1) {
    const uA = m === 0 ? aman : extraBuilders[m * 2];
    const uB = extraBuilders[m * 2 + 65];
    const ev = m < 15 ? event1 : event2;
    const { sorted, pairKey } = buildPairKey(ev._id, uA._id, uB._id);

    swipeBatch.push(
      { eventId: ev._id, fromUser: uA._id, targetType: 'USER', targetId: uB._id, action: 'LIKE' },
      { eventId: ev._id, fromUser: uB._id, targetType: 'USER', targetId: uA._id, action: m % 5 === 0 ? 'SUPER' : 'LIKE' }
    );
    matchDocs.push({
      eventId: ev._id,
      users: sorted,
      pairKey,
      isSuper: m % 5 === 0,
      superBy: m % 5 === 0 ? uB._id : null,
      lastMessageAt: new Date(now - m * 1200000),
      lastMessagePreview: 'Awesome! Want to hop on a quick call and lock our roles?',
    });
  }
  await Swipe.insertMany(swipeBatch, { ordered: false }).catch(() => {});
  const createdMatches = await Match.insertMany(matchDocs);

  const chatMessages = [];
  for (let m = 0; m < createdMatches.length; m += 1) {
    const match = createdMatches[m];
    const [u1, u2] = match.users;
    chatMessages.push(
      {
        matchId: match._id,
        from: u1,
        text: `Hey! Loved your stack & availability overlap. What track are you eyeing?`,
        clientId: `seed-${m}-1`,
        readBy: [u1, u2],
        createdAt: new Date(now - (m + 1) * 1800000),
      },
      {
        matchId: match._id,
        from: u2,
        text: `Awesome! Want to hop on a quick call and lock our roles?`,
        clientId: `seed-${m}-2`,
        readBy: m === 0 ? [u2] : [u1, u2],
        createdAt: new Date(now - m * 1200000),
      }
    );
  }
  await Message.insertMany(chatMessages);

  // 3 Safety Reports
  await Report.insertMany([
    {
      from: extraBuilders[1]._id,
      against: extraBuilders[112]._id,
      eventId: event1._id,
      reason: 'SPAM',
      details: 'Sending unsolicited promotional links in first message.',
      status: 'OPEN',
    },
    {
      from: extraBuilders[3]._id,
      against: extraBuilders[118]._id,
      eventId: event1._id,
      reason: 'FAKE_PROFILE',
      details: 'Claims impossible portfolio links and copied bio.',
      status: 'OPEN',
    },
    {
      from: extraBuilders[5]._id,
      against: extraBuilders[121]._id,
      eventId: event2._id,
      reason: 'HARASSMENT',
      details: 'Rude messages after team invite decline.',
      status: 'RESOLVED',
      resolvedBy: admin._id,
      resolutionNote: 'Warned user and closed match.',
    },
  ]);

  // Seed sample announcement on Event 1
  await Announcement.create({
    eventId: event1._id,
    organiserId: organiser1._id,
    title: 'Team Formation Window Open!',
    message:
      'Welcome to GLA HackFest 2026! Complete at least 60% of your profile, set your role needs, and form a 2-4 member team before the deadline.',
    audience: 'ALL',
    recipientCount: glaParticipants.length,
  });

  await Notification.create([
    {
      userId: aman._id,
      type: 'ANNOUNCEMENT',
      title: '[GLA HackFest 2026] Team Formation Window Open!',
      body: 'Swipe through ranked teammates or invite matches to build your 4-person squad.',
      link: `/events/${event1._id}`,
    },
    {
      userId: nidhi._id,
      type: 'INVITE',
      title: `Team invite from ${seededTeams[0].name}`,
      body: `Invited to join ${seededTeams[0].name} as DESIGN.`,
      link: `/teams/${seededTeams[0]._id}`,
    },
  ]);

  return {
    users: allBuilders.length + 3,
    events: 2,
    matches: createdMatches.length,
    teams: seededTeams.length,
    reports: 3,
    event1Id: String(event1._id),
  };
}

if (require.main === module) {
  (async () => {
    await connectDb();
    const summary = await seedDatabase({ reset: true });
    console.log('[seed] Completed:', summary);
    await disconnectDb();
    process.exit(0);
  })().catch((err) => {
    console.error('[seed] Failed:', err);
    process.exit(1);
  });
}

module.exports = { seedDatabase };
