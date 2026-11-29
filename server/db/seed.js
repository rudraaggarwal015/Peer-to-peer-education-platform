require('dotenv').config();
const bcrypt = require('bcryptjs');
const db = require('./database');
const TrustService = require('../services/TrustService');

function daysAgo(days) {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
}

function daysFromNow(days) {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
}

function seed() {
  console.log('Seeding SkillSwap database...');

  db.exec('PRAGMA foreign_keys = OFF;');
  const tables = [
    'trust_events',
    'reports',
    'credit_transactions',
    'reviews',
    'sessions',
    'user_skills',
    'skills',
    'users',
  ];
  for (const t of tables) {
    db.prepare(`DELETE FROM ${t}`).run();
  }
  db.prepare('DELETE FROM sqlite_sequence').run();
  db.exec('PRAGMA foreign_keys = ON;');

  // 1. Seed Skills across all 7 categories
  const skillData = [
    ['Python Programming', 'Tech'],
    ['React & Web Dev', 'Tech'],
    ['Data Structures & Algorithms', 'Tech'],
    ['UI/UX Design (Figma)', 'Creative'],
    ['Digital Photography', 'Creative'],
    ['Video Editing', 'Creative'],
    ['Conversational Spanish', 'Languages'],
    ['Japanese (JLPT N5-N3)', 'Languages'],
    ['French Conversation', 'Languages'],
    ['Calculus & Linear Algebra', 'Academics'],
    ['Academic Essay Writing', 'Academics'],
    ['Organic Chemistry', 'Academics'],
    ['Acoustic Guitar', 'Music'],
    ['Music Theory & Piano', 'Music'],
    ['Vocal Coaching', 'Music'],
    ['Strength & Mobility', 'Fitness'],
    ['Beginner Yoga', 'Fitness'],
    ['Running & Endurance', 'Fitness'],
    ['Public Speaking', 'Soft Skills'],
    ['Technical Interview Prep', 'Soft Skills'],
    ['Time Management & Study Habits', 'Soft Skills'],
  ];

  const insertSkill = db.prepare('INSERT INTO skills (name, category) VALUES (?, ?)');
  const skillIds = {};
  for (const [name, category] of skillData) {
    const info = insertSkill.run(name, category);
    skillIds[name] = info.lastInsertRowid;
  }

  // 2. Seed 12 Demo Users across Trust Levels 0-4 (password: password123)
  const passwordHash = bcrypt.hashSync('password123', 10);

  const usersData = [
    {
      name: 'Maya Lin',
      email: 'maya@stanford.edu',
      college: 'Stanford University',
      bio: 'CS junior & community admin. Happy to help with React, algorithms, and interview prep!',
      email_verified: 1,
      is_admin: 1,
      time_credits: 6,
      created_at: daysAgo(120),
      teach: [
        ['React & Web Dev', 'Advanced'],
        ['Technical Interview Prep', 'Advanced'],
      ],
      learn: [
        ['Conversational Spanish', 'Beginner'],
        ['Acoustic Guitar', 'Beginner'],
      ],
    },
    {
      name: 'Arjun Mehta',
      email: 'arjun@iitb.ac.in',
      college: 'IIT Bombay',
      bio: 'Final-year CSE student & Python mentor. Love teaching algorithms and learning music.',
      email_verified: 1,
      is_admin: 0,
      time_credits: 9,
      created_at: daysAgo(220),
      teach: [
        ['Python Programming', 'Advanced'],
        ['Data Structures & Algorithms', 'Advanced'],
        ['Calculus & Linear Algebra', 'Advanced'],
      ],
      learn: [
        ['Music Theory & Piano', 'Beginner'],
        ['Public Speaking', 'Intermediate'],
      ],
    },
    {
      name: 'Elena Rostova',
      email: 'elena@mit.edu',
      college: 'MIT',
      bio: 'Design & computation double major. I teach Figma and photography, and want to practice Japanese.',
      email_verified: 1,
      is_admin: 0,
      time_credits: 8,
      created_at: daysAgo(240),
      teach: [
        ['UI/UX Design (Figma)', 'Advanced'],
        ['Digital Photography', 'Intermediate'],
      ],
      learn: [
        ['Japanese (JLPT N5-N3)', 'Beginner'],
        ['Python Programming', 'Intermediate'],
      ],
    },
    {
      name: 'Liam OConnor',
      email: 'liam@berkeley.edu',
      college: 'UC Berkeley',
      bio: 'Music minor & economics major. Teaching guitar and music theory while brushing up on React.',
      email_verified: 1,
      is_admin: 0,
      time_credits: 5,
      created_at: daysAgo(95),
      teach: [
        ['Acoustic Guitar', 'Advanced'],
        ['Music Theory & Piano', 'Intermediate'],
      ],
      learn: [
        ['React & Web Dev', 'Intermediate'],
        ['UI/UX Design (Figma)', 'Beginner'],
      ],
    },
    {
      name: 'Priya Nair',
      email: 'priya@iitd.ac.in',
      college: 'IIT Delhi',
      bio: 'Biotech undergrad who loves yoga, organic chemistry, and learning web development.',
      email_verified: 1,
      is_admin: 0,
      time_credits: 3,
      created_at: daysAgo(60),
      teach: [
        ['Organic Chemistry', 'Advanced'],
        ['Beginner Yoga', 'Intermediate'],
      ],
      learn: [
        ['Python Programming', 'Beginner'],
        ['React & Web Dev', 'Beginner'],
      ],
    },
    {
      name: 'Noah Patel',
      email: 'noah@umich.edu',
      college: 'University of Michigan',
      bio: 'Debate club president. I coach public speaking and essay writing!',
      email_verified: 1,
      is_admin: 0,
      time_credits: 4,
      created_at: daysAgo(50),
      teach: [
        ['Public Speaking', 'Advanced'],
        ['Academic Essay Writing', 'Advanced'],
      ],
      learn: [
        ['Video Editing', 'Beginner'],
        ['Strength & Mobility', 'Beginner'],
      ],
    },
    {
      name: 'Sofia Alvarez',
      email: 'sofia@nyu.edu',
      college: 'NYU',
      bio: 'Film & media student. Bilingual in Spanish and English, excited to trade language for coding.',
      email_verified: 1,
      is_admin: 0,
      time_credits: 3,
      created_at: daysAgo(45),
      teach: [
        ['Conversational Spanish', 'Advanced'],
        ['Video Editing', 'Intermediate'],
      ],
      learn: [
        ['React & Web Dev', 'Beginner'],
        ['Digital Photography', 'Intermediate'],
      ],
    },
    {
      name: 'Rohan Kulkarni',
      email: 'rohan@nitk.ac.in',
      college: 'NIT Surathkal',
      bio: 'Second-year mechanical student. Into fitness, running, and learning data structures.',
      email_verified: 1,
      is_admin: 0,
      time_credits: 2,
      created_at: daysAgo(20),
      teach: [
        ['Strength & Mobility', 'Intermediate'],
        ['Running & Endurance', 'Advanced'],
      ],
      learn: [
        ['Data Structures & Algorithms', 'Beginner'],
        ['Public Speaking', 'Beginner'],
      ],
    },
    {
      name: 'Chloe Kim',
      email: 'chloe@ucla.edu',
      college: 'UCLA',
      bio: 'Linguistics student teaching Japanese and French. Looking to learn Figma and Python!',
      email_verified: 1,
      is_admin: 0,
      time_credits: 2,
      created_at: daysAgo(15),
      teach: [
        ['Japanese (JLPT N5-N3)', 'Advanced'],
        ['French Conversation', 'Intermediate'],
      ],
      learn: [
        ['UI/UX Design (Figma)', 'Beginner'],
        ['Python Programming', 'Beginner'],
      ],
    },
    {
      name: 'Dev Sharma',
      email: 'dev@bits.ac.in',
      college: 'BITS Pilani',
      bio: 'CS freshman eager to exchange study habits and Python basics for guitar lessons.',
      email_verified: 1,
      is_admin: 0,
      time_credits: 2,
      created_at: daysAgo(10),
      teach: [
        ['Time Management & Study Habits', 'Intermediate'],
        ['Python Programming', 'Intermediate'],
      ],
      learn: [
        ['Acoustic Guitar', 'Beginner'],
        ['Technical Interview Prep', 'Beginner'],
      ],
    },
    {
      name: 'Alex Rivera',
      email: 'alex@harvard.edu',
      college: 'Harvard University',
      bio: '',
      email_verified: 0,
      is_admin: 0,
      time_credits: 2,
      created_at: daysAgo(2),
      teach: [],
      learn: [],
    },
    {
      name: 'Samira Vance',
      email: 'sam@columbia.edu',
      college: 'Columbia University',
      bio: 'Vocalist & communications student exploring peer skill swaps.',
      email_verified: 1,
      is_admin: 0,
      time_credits: 2,
      created_at: daysAgo(30),
      teach: [['Vocal Coaching', 'Intermediate']],
      learn: [['French Conversation', 'Beginner']],
    },
  ];

  const insertUser = db.prepare(
    `INSERT INTO users (name, email, password_hash, college, bio, email_verified, is_admin, time_credits, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const insertUserSkill = db.prepare(
    'INSERT INTO user_skills (user_id, skill_id, type, level) VALUES (?, ?, ?, ?)'
  );
  const insertTx = db.prepare(
    'INSERT INTO credit_transactions (user_id, session_id, amount, reason, created_at) VALUES (?, ?, ?, ?, ?)'
  );

  const userIds = {};
  for (const u of usersData) {
    const info = insertUser.run(
      u.name,
      u.email,
      passwordHash,
      u.college,
      u.bio,
      u.email_verified,
      u.is_admin,
      u.time_credits,
      u.created_at
    );
    const uid = info.lastInsertRowid;
    userIds[u.email] = uid;

    for (const [skillName, level] of u.teach) {
      insertUserSkill.run(uid, skillIds[skillName], 'teach', level);
    }
    for (const [skillName, level] of u.learn) {
      insertUserSkill.run(uid, skillIds[skillName], 'learn', level);
    }

    insertTx.run(uid, null, 2, 'Welcome bonus for joining SkillSwap', u.created_at);
  }

  // Helper to create completed sessions + reviews
  const insertSession = db.prepare(
    `INSERT INTO sessions (requester_id, provider_id, skill_id, scheduled_at, duration_hours, mode, status, requester_completed, provider_completed, notes, created_at)
     VALUES (?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?)`
  );
  const insertReview = db.prepare(
    `INSERT INTO reviews (session_id, reviewer_id, reviewee_id, rating, comment, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  );

  function addCompletedPair(requesterEmail, providerEmail, skillName, daysBack, ratingForProvider, comment) {
    const reqId = userIds[requesterEmail];
    const provId = userIds[providerEmail];
    const dateStr = daysAgo(daysBack);
    const info = insertSession.run(
      reqId,
      provId,
      skillIds[skillName],
      dateStr,
      'online',
      'completed',
      1,
      1,
      'Great peer exchange session',
      dateStr
    );
    const sid = info.lastInsertRowid;
    insertReview.run(sid, reqId, provId, ratingForProvider, comment, dateStr);
    insertReview.run(sid, provId, reqId, 5, 'Very engaged learner, punctual and prepared!', dateStr);
  }

  // Arjun (Level 4: 26 completed sessions, >= 4.7 rating, >180d old)
  const arjunPartners = ['elena@mit.edu', 'priya@iitd.ac.in', 'chloe@ucla.edu', 'maya@stanford.edu', 'liam@berkeley.edu'];
  for (let i = 0; i < 26; i++) {
    const partner = arjunPartners[i % arjunPartners.length];
    addCompletedPair(
      partner,
      'arjun@iitb.ac.in',
      i % 2 === 0 ? 'Python Programming' : 'Data Structures & Algorithms',
      5 + i * 6,
      i === 0 ? 4 : 5,
      'Super clear explanations and helpful practice problems.'
    );
  }

  // Elena (Level 4: 26 completed sessions, >= 4.7 rating, >180d old)
  const elenaPartners = ['liam@berkeley.edu', 'chloe@ucla.edu', 'maya@stanford.edu', 'sofia@nyu.edu'];
  for (let i = 0; i < 26; i++) {
    const partner = elenaPartners[i % elenaPartners.length];
    addCompletedPair(
      partner,
      'elena@mit.edu',
      i % 2 === 0 ? 'UI/UX Design (Figma)' : 'Digital Photography',
      4 + i * 7,
      5,
      'Awesome Figma walkthrough and portfolio feedback!'
    );
  }

  // Maya (Level 3: 11 completed sessions, >= 4.5 rating)
  for (let i = 0; i < 11; i++) {
    const partner = i % 2 === 0 ? 'liam@berkeley.edu' : 'sofia@nyu.edu';
    addCompletedPair(
      partner,
      'maya@stanford.edu',
      i % 2 === 0 ? 'React & Web Dev' : 'Technical Interview Prep',
      3 + i * 5,
      5,
      'Great React debugging and mock interview tips!'
    );
  }

  // Liam (Level 3: 10+ completed sessions via above + own teaching)
  for (let i = 0; i < 6; i++) {
    addCompletedPair(
      'maya@stanford.edu',
      'liam@berkeley.edu',
      'Acoustic Guitar',
      6 + i * 8,
      5,
      'Patient guitar teacher, learned chord transitions fast.'
    );
  }

  // Priya (Level 2: 3+ completed)
  for (let i = 0; i < 3; i++) {
    addCompletedPair(
      'noah@umich.edu',
      'priya@iitd.ac.in',
      'Beginner Yoga',
      8 + i * 7,
      4,
      'Relaxing mobility and breathing session.'
    );
  }

  // Noah (Level 2: 3+ completed)
  for (let i = 0; i < 3; i++) {
    addCompletedPair(
      'rohan@nitk.ac.in',
      'noah@umich.edu',
      'Public Speaking',
      7 + i * 6,
      5,
      'Actionable feedback on pacing and structure.'
    );
  }

  // Sofia (Level 2: 3+ completed)
  for (let i = 0; i < 3; i++) {
    addCompletedPair(
      'maya@stanford.edu',
      'sofia@nyu.edu',
      'Conversational Spanish',
      5 + i * 9,
      5,
      'Fun Spanish conversation practice!'
    );
  }

  // Upcoming & pending sessions for Maya and others
  insertSession.run(
    userIds['maya@stanford.edu'],
    userIds['liam@berkeley.edu'],
    skillIds['Acoustic Guitar'],
    daysFromNow(2),
    'online',
    'accepted',
    0,
    0,
    'Looking forward to learning fingerpicking basics!',
    daysAgo(1)
  );

  insertSession.run(
    userIds['sofia@nyu.edu'],
    userIds['maya@stanford.edu'],
    skillIds['React & Web Dev'],
    daysFromNow(3),
    'online',
    'pending',
    0,
    0,
    'Need help with React Router and state management.',
    daysAgo(0)
  );

  // One no-show and one open report on Samira Vance for testing penalties & Admin page
  db.prepare(
    `INSERT INTO sessions (requester_id, provider_id, skill_id, scheduled_at, duration_hours, mode, status, no_show_user_id, notes)
     VALUES (?, ?, ?, ?, 1, 'online', 'no_show', ?, 'Missed scheduled session')`
  ).run(
    userIds['chloe@ucla.edu'],
    userIds['sam@columbia.edu'],
    skillIds['Vocal Coaching'],
    daysAgo(3),
    userIds['sam@columbia.edu']
  );

  db.prepare(
    `INSERT INTO reports (reporter_id, reported_user_id, reason, details, status)
     VALUES (?, ?, ?, ?, 'open')`
  ).run(
    userIds['chloe@ucla.edu'],
    userIds['sam@columbia.edu'],
    'No-show without notice',
    'Waited 20 minutes on the video call and received no response.'
  );

  // Recalculate trust scores & levels for all seeded users
  const allUsers = db.prepare('SELECT id, email FROM users').all();
  for (const u of allUsers) {
    const res = TrustService.recalculate(u.id, 'seed_init', 'Initial seeded trust calculation');
    console.log(`  ${u.email} -> Level ${res.trustLevel} (${res.levelInfo.name}), Score: ${res.trustScore}`);
  }

  console.log('Seed completed successfully! Demo password for all accounts: password123');
}

seed();
