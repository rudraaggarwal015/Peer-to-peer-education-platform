const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../db/database');
const { JWT_SECRET, JWT_EXPIRES_IN, ALLOWED_EMAIL_DOMAINS, isAllowedCollegeEmail } = require('../config/auth');
const { authenticate, USER_PUBLIC_FIELDS } = require('../middleware/auth');
const TrustService = require('../services/TrustService');

const router = express.Router();

function signToken(userId) {
  return jwt.sign({ userId }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

function getUserSkills(userId) {
  return db
    .prepare(
      `SELECT us.id, us.skill_id, s.name, s.category, us.type, us.level
       FROM user_skills us
       JOIN skills s ON s.id = us.skill_id
       WHERE us.user_id = ?
       ORDER BY us.type, s.category, s.name`
    )
    .all(userId);
}

/**
 * POST /api/auth/signup
 */
router.post('/signup', (req, res) => {
  const { name, email, password, college } = req.body;

  if (!name || !name.trim()) {
    return res.status(400).json({ error: 'Name is required.' });
  }
  if (!email || !isAllowedCollegeEmail(email)) {
    return res.status(400).json({
      error: `Please use a valid college email ending in ${ALLOWED_EMAIL_DOMAINS.join(' or ')}.`,
    });
  }
  if (!password || password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }
  if (!college || !college.trim()) {
    return res.status(400).json({ error: 'College name is required.' });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
  if (existing) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  const passwordHash = bcrypt.hashSync(password, 10);

  const insertTx = db.transaction(() => {
    const info = db
      .prepare(
        `INSERT INTO users (name, email, password_hash, college, time_credits, trust_score, trust_level)
         VALUES (?, ?, ?, ?, 2, 0, 0)`
      )
      .run(name.trim(), normalizedEmail, passwordHash, college.trim());

    const userId = info.lastInsertRowid;

    db.prepare(
      `INSERT INTO credit_transactions (user_id, amount, reason)
       VALUES (?, 2, 'Welcome bonus for joining SkillSwap')`
    ).run(userId);

    db.prepare(
      `INSERT INTO trust_events (user_id, event_type, score_change, new_score, new_level, details)
       VALUES (?, 'account_created', 0, 0, 0, 'Account created at Trust Level 0 (Unverified)')`
    ).run(userId);

    return userId;
  });

  const userId = insertTx();
  const user = db.prepare(`SELECT ${USER_PUBLIC_FIELDS} FROM users WHERE id = ?`).get(userId);
  const token = signToken(userId);

  return res.status(201).json({
    token,
    user,
    skills: [],
    trust: TrustService.getTrustSummary(userId),
  });
});

/**
 * POST /api/auth/login
 */
router.post('/login', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const userRow = db.prepare('SELECT * FROM users WHERE email = ?').get(normalizedEmail);
  if (!userRow || !bcrypt.compareSync(password, userRow.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  const user = db.prepare(`SELECT ${USER_PUBLIC_FIELDS} FROM users WHERE id = ?`).get(userRow.id);
  const token = signToken(user.id);

  return res.json({
    token,
    user,
    skills: getUserSkills(user.id),
    trust: TrustService.getTrustSummary(user.id),
  });
});

/**
 * POST /api/auth/verify-email
 * Demo simulation of college email verification.
 */
router.post('/verify-email', authenticate, (req, res) => {
  if (req.user.email_verified) {
    return res.json({
      message: 'Email is already verified.',
      user: req.user,
      trust: TrustService.getTrustSummary(req.user.id),
    });
  }

  db.prepare('UPDATE users SET email_verified = 1 WHERE id = ?').run(req.user.id);
  TrustService.recalculate(req.user.id, 'email_verified', 'College email verified');

  const updatedUser = db.prepare(`SELECT ${USER_PUBLIC_FIELDS} FROM users WHERE id = ?`).get(req.user.id);
  return res.json({
    message: 'College email verified!',
    user: updatedUser,
    skills: getUserSkills(req.user.id),
    trust: TrustService.getTrustSummary(req.user.id),
  });
});

/**
 * GET /api/auth/me
 */
router.get('/me', authenticate, (req, res) => {
  const skills = getUserSkills(req.user.id);
  const trust = TrustService.getTrustSummary(req.user.id);

  const transactions = db
    .prepare(
      `SELECT id, session_id, amount, reason, created_at
       FROM credit_transactions
       WHERE user_id = ?
       ORDER BY created_at DESC, id DESC
       LIMIT 10`
    )
    .all(req.user.id);

  const trustEvents = db
    .prepare(
      `SELECT id, event_type, score_change, new_score, new_level, details, created_at
       FROM trust_events
       WHERE user_id = ?
       ORDER BY created_at DESC, id DESC
       LIMIT 10`
    )
    .all(req.user.id);

  const recentReviews = db
    .prepare(
      `SELECT r.id, r.session_id, r.rating, r.comment, r.created_at,
              u.id AS reviewer_id, u.name AS reviewer_name, u.trust_level AS reviewer_trust_level,
              s.name AS skill_name
       FROM reviews r
       JOIN users u ON u.id = r.reviewer_id
       JOIN sessions sess ON sess.id = r.session_id
       JOIN skills s ON s.id = sess.skill_id
       WHERE r.reviewee_id = ?
         AND sess.status = 'completed'
         AND sess.requester_completed = 1
         AND sess.provider_completed = 1
       ORDER BY r.created_at DESC
       LIMIT 10`
    )
    .all(req.user.id);

  return res.json({
    user: req.user,
    skills,
    trust,
    transactions,
    trustEvents,
    recentReviews,
  });
});

module.exports = router;
