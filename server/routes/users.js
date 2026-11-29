const express = require('express');
const db = require('../db/database');
const { authenticate, USER_PUBLIC_FIELDS } = require('../middleware/auth');
const TrustService = require('../services/TrustService');

const router = express.Router();

/**
 * PUT /api/users/me
 * Update basic profile fields (name, college, bio) and recalculate trust.
 */
router.put('/me', authenticate, (req, res) => {
  const { name, college, bio } = req.body;

  if (!name || !name.trim()) {
    return res.status(400).json({ error: 'Name is required.' });
  }
  if (!college || !college.trim()) {
    return res.status(400).json({ error: 'College is required.' });
  }

  db.prepare('UPDATE users SET name = ?, college = ?, bio = ? WHERE id = ?').run(
    name.trim(),
    college.trim(),
    (bio || '').trim(),
    req.user.id
  );

  TrustService.recalculate(req.user.id, 'profile_updated', 'Updated profile details');
  const updatedUser = db.prepare(`SELECT ${USER_PUBLIC_FIELDS} FROM users WHERE id = ?`).get(req.user.id);

  return res.json({
    user: updatedUser,
    trust: TrustService.getTrustSummary(req.user.id),
  });
});

/**
 * PUT /api/users/me/skills
 * Replace the authenticated user's teach/learn skills and recalculate trust.
 */
router.put('/me/skills', authenticate, (req, res) => {
  const { skills } = req.body;
  if (!Array.isArray(skills)) {
    return res.status(400).json({ error: 'Skills array is required.' });
  }

  const validTypes = new Set(['teach', 'learn']);
  const validLevels = new Set(['Beginner', 'Intermediate', 'Advanced']);

  for (const item of skills) {
    if (!item.skill_id || !validTypes.has(item.type)) {
      return res.status(400).json({ error: 'Each skill must include a valid skill_id and type (teach/learn).' });
    }
    if (item.level && !validLevels.has(item.level)) {
      return res.status(400).json({ error: 'Skill level must be Beginner, Intermediate, or Advanced.' });
    }
  }

  const replaceTx = db.transaction(() => {
    db.prepare('DELETE FROM user_skills WHERE user_id = ?').run(req.user.id);
    const insertStmt = db.prepare(
      'INSERT OR IGNORE INTO user_skills (user_id, skill_id, type, level) VALUES (?, ?, ?, ?)'
    );
    for (const item of skills) {
      insertStmt.run(req.user.id, item.skill_id, item.type, item.level || 'Intermediate');
    }
  });

  replaceTx();
  TrustService.recalculate(req.user.id, 'skills_updated', 'Updated teach/learn skills');

  const updatedUser = db.prepare(`SELECT ${USER_PUBLIC_FIELDS} FROM users WHERE id = ?`).get(req.user.id);
  const updatedSkills = db
    .prepare(
      `SELECT us.id, us.skill_id, s.name, s.category, us.type, us.level
       FROM user_skills us
       JOIN skills s ON s.id = us.skill_id
       WHERE us.user_id = ?
       ORDER BY us.type, s.category, s.name`
    )
    .all(req.user.id);

  return res.json({
    user: updatedUser,
    skills: updatedSkills,
    trust: TrustService.getTrustSummary(req.user.id),
  });
});

/**
 * GET /api/users/:id
 * Public profile view for a student.
 */
router.get('/:id', authenticate, (req, res) => {
  const targetId = Number(req.params.id);
  const user = db
    .prepare(
      `SELECT id, name, college, bio, email_verified, time_credits, trust_score, trust_level, created_at
       FROM users WHERE id = ?`
    )
    .get(targetId);

  if (!user) {
    return res.status(404).json({ error: 'User not found.' });
  }

  const skills = db
    .prepare(
      `SELECT us.id, us.skill_id, s.name, s.category, us.type, us.level
       FROM user_skills us
       JOIN skills s ON s.id = us.skill_id
       WHERE us.user_id = ?
       ORDER BY us.type, s.category, s.name`
    )
    .all(targetId);

  const reviews = db
    .prepare(
      `SELECT r.id, r.rating, r.comment, r.created_at,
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
       LIMIT 15`
    )
    .all(targetId);

  const trust = TrustService.getTrustSummary(targetId);

  return res.json({ user, skills, reviews, trust });
});

module.exports = router;
