const express = require('express');
const db = require('../db/database');
const { authenticate } = require('../middleware/auth');
const { requireSessionRequestPermission } = require('../middleware/trust');
const TrustService = require('../services/TrustService');

const router = express.Router();

/**
 * GET /api/sessions
 * List all sessions where the authenticated user is requester or provider.
 */
router.get('/', authenticate, (req, res) => {
  const userId = req.user.id;

  const sessions = db
    .prepare(
      `SELECT sess.*,
              sk.name AS skill_name, sk.category AS skill_category,
              req_u.name AS requester_name, req_u.college AS requester_college,
              req_u.trust_level AS requester_trust_level, req_u.trust_score AS requester_trust_score,
              prov_u.name AS provider_name, prov_u.college AS provider_college,
              prov_u.trust_level AS provider_trust_level, prov_u.trust_score AS provider_trust_score
       FROM sessions sess
       JOIN skills sk ON sk.id = sess.skill_id
       JOIN users req_u ON req_u.id = sess.requester_id
       JOIN users prov_u ON prov_u.id = sess.provider_id
       WHERE sess.requester_id = ? OR sess.provider_id = ?
       ORDER BY sess.scheduled_at DESC, sess.id DESC`
    )
    .all(userId, userId);

  const myReviews = db
    .prepare('SELECT session_id, rating, comment FROM reviews WHERE reviewer_id = ?')
    .all(userId);
  const reviewMap = new Map(myReviews.map((r) => [r.session_id, r]));

  const enriched = sessions.map((s) => ({
    ...s,
    my_role: s.requester_id === userId ? 'learner' : 'teacher',
    my_review: reviewMap.get(s.id) || null,
  }));

  return res.json({ sessions: enriched });
});

/**
 * POST /api/sessions
 * Request a new skill-exchange session.
 */
router.post('/', authenticate, requireSessionRequestPermission, (req, res) => {
  const { provider_id, skill_id, scheduled_at, duration_hours = 1, mode = 'online', notes = '' } = req.body;
  const requesterId = req.user.id;
  const duration = Number(duration_hours) || 1;

  if (!provider_id || !skill_id || !scheduled_at) {
    return res.status(400).json({ error: 'Provider, skill, and scheduled date/time are required.' });
  }
  if (Number(provider_id) === requesterId) {
    return res.status(400).json({ error: 'You cannot request a session with yourself.' });
  }
  if (!['online', 'in-person'].includes(mode)) {
    return res.status(400).json({ error: 'Mode must be online or in-person.' });
  }
  if (duration <= 0 || duration > 3) {
    return res.status(400).json({ error: 'Duration must be between 0.5 and 3 hours.' });
  }

  const provider = db.prepare('SELECT id, name, trust_level FROM users WHERE id = ?').get(provider_id);
  if (!provider) {
    return res.status(404).json({ error: 'Teacher not found.' });
  }

  const skill = db.prepare('SELECT id, name FROM skills WHERE id = ?').get(skill_id);
  if (!skill) {
    return res.status(404).json({ error: 'Skill not found.' });
  }

  // Time credits check: learner must have enough credits
  if (req.user.time_credits < duration) {
    return res.status(400).json({
      error: `Insufficient time credits. You have ${req.user.time_credits} credit(s) and need ${duration}. Teach a skill to earn more credits!`,
    });
  }

  const info = db
    .prepare(
      `INSERT INTO sessions (requester_id, provider_id, skill_id, scheduled_at, duration_hours, mode, status, notes)
       VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)`
    )
    .run(requesterId, Number(provider_id), Number(skill_id), scheduled_at, duration, mode, notes.trim());

  const created = db.prepare('SELECT * FROM sessions WHERE id = ?').get(info.lastInsertRowid);
  return res.status(201).json({ session: created });
});

/**
 * PATCH /api/sessions/:id/respond
 * Provider accepts or declines a pending session request.
 */
router.patch('/:id/respond', authenticate, (req, res) => {
  const { action } = req.body;
  const session = db.prepare('SELECT * FROM sessions WHERE id = ?').get(req.params.id);

  if (!session) return res.status(404).json({ error: 'Session not found.' });
  if (session.provider_id !== req.user.id) {
    return res.status(403).json({ error: 'Only the teacher can accept or decline this request.' });
  }
  if (session.status !== 'pending') {
    return res.status(400).json({ error: `Session is already ${session.status}.` });
  }
  if (!['accept', 'decline'].includes(action)) {
    return res.status(400).json({ error: 'Action must be accept or decline.' });
  }

  const newStatus = action === 'accept' ? 'accepted' : 'declined';
  db.prepare('UPDATE sessions SET status = ? WHERE id = ?').run(newStatus, session.id);

  const updated = db.prepare('SELECT * FROM sessions WHERE id = ?').get(session.id);
  return res.json({ session: updated });
});

/**
 * PATCH /api/sessions/:id/complete
 * Either participant marks an accepted session as completed.
 * When both confirm, status becomes 'completed', credits transfer, and trust is recalculated.
 */
router.patch('/:id/complete', authenticate, (req, res) => {
  const session = db.prepare('SELECT * FROM sessions WHERE id = ?').get(req.params.id);
  if (!session) return res.status(404).json({ error: 'Session not found.' });

  const isRequester = session.requester_id === req.user.id;
  const isProvider = session.provider_id === req.user.id;
  if (!isRequester && !isProvider) {
    return res.status(403).json({ error: 'You are not a participant in this session.' });
  }
  if (session.status !== 'accepted') {
    return res.status(400).json({ error: 'Only accepted sessions can be marked completed.' });
  }

  const result = db.transaction(() => {
    if (isRequester) {
      db.prepare('UPDATE sessions SET requester_completed = 1 WHERE id = ?').run(session.id);
    }
    if (isProvider) {
      db.prepare('UPDATE sessions SET provider_completed = 1 WHERE id = ?').run(session.id);
    }

    const latest = db.prepare('SELECT * FROM sessions WHERE id = ?').get(session.id);
    let bothCompleted = false;

    if (latest.requester_completed === 1 && latest.provider_completed === 1) {
      bothCompleted = true;
      db.prepare("UPDATE sessions SET status = 'completed' WHERE id = ?").run(session.id);

      const hours = latest.duration_hours || 1;
      // Deduct from learner (requester), add to teacher (provider)
      db.prepare('UPDATE users SET time_credits = time_credits - ? WHERE id = ?').run(
        hours,
        latest.requester_id
      );
      db.prepare('UPDATE users SET time_credits = time_credits + ? WHERE id = ?').run(
        hours,
        latest.provider_id
      );

      db.prepare(
        `INSERT INTO credit_transactions (user_id, session_id, amount, reason)
         VALUES (?, ?, ?, ?)`
      ).run(latest.requester_id, session.id, -hours, `Learned in session #${session.id}`);

      db.prepare(
        `INSERT INTO credit_transactions (user_id, session_id, amount, reason)
         VALUES (?, ?, ?, ?)`
      ).run(latest.provider_id, session.id, hours, `Taught in session #${session.id}`);

      TrustService.recalculate(latest.requester_id, 'session_completed', `Completed session #${session.id}`);
      TrustService.recalculate(latest.provider_id, 'session_completed', `Completed session #${session.id}`);
    }

    return {
      session: db.prepare('SELECT * FROM sessions WHERE id = ?').get(session.id),
      bothCompleted,
    };
  })();

  return res.json(result);
});

/**
 * PATCH /api/sessions/:id/cancel
 * Cancel a pending or accepted session. Late cancellations (<24h on accepted) reduce trust.
 */
router.patch('/:id/cancel', authenticate, (req, res) => {
  const session = db.prepare('SELECT * FROM sessions WHERE id = ?').get(req.params.id);
  if (!session) return res.status(404).json({ error: 'Session not found.' });

  if (session.requester_id !== req.user.id && session.provider_id !== req.user.id) {
    return res.status(403).json({ error: 'You are not a participant in this session.' });
  }
  if (!['pending', 'accepted'].includes(session.status)) {
    return res.status(400).json({ error: `Cannot cancel a ${session.status} session.` });
  }

  const scheduledMs = new Date(session.scheduled_at).getTime();
  const hoursUntil = Number.isNaN(scheduledMs) ? 999 : (scheduledMs - Date.now()) / (1000 * 60 * 60);
  const isLateCancel = session.status === 'accepted' && hoursUntil < 24 ? 1 : 0;

  db.prepare("UPDATE sessions SET status = 'cancelled', cancelled_by = ?, late_cancel = ? WHERE id = ?").run(
    req.user.id,
    isLateCancel,
    session.id
  );

  if (isLateCancel) {
    TrustService.recalculate(req.user.id, 'late_cancellation', `Late cancellation of session #${session.id}`);
  }

  const updated = db.prepare('SELECT * FROM sessions WHERE id = ?').get(session.id);
  return res.json({ session: updated, late_cancel: Boolean(isLateCancel) });
});

/**
 * PATCH /api/sessions/:id/no-show
 * Report that the other participant did not show up for an accepted session.
 */
router.patch('/:id/no-show', authenticate, (req, res) => {
  const session = db.prepare('SELECT * FROM sessions WHERE id = ?').get(req.params.id);
  if (!session) return res.status(404).json({ error: 'Session not found.' });

  if (session.requester_id !== req.user.id && session.provider_id !== req.user.id) {
    return res.status(403).json({ error: 'You are not a participant in this session.' });
  }
  if (session.status !== 'accepted') {
    return res.status(400).json({ error: 'Only accepted sessions can be marked as no-show.' });
  }

  const noShowUserId = session.requester_id === req.user.id ? session.provider_id : session.requester_id;

  db.prepare("UPDATE sessions SET status = 'no_show', no_show_user_id = ? WHERE id = ?").run(
    noShowUserId,
    session.id
  );

  TrustService.recalculate(noShowUserId, 'no_show', `Marked no-show for session #${session.id}`);

  const updated = db.prepare('SELECT * FROM sessions WHERE id = ?').get(session.id);
  return res.json({ session: updated });
});

/**
 * POST /api/sessions/:id/review
 * Leave a 1-5 star rating and short review.
 * Only allowed when BOTH users confirmed the session was completed.
 */
router.post('/:id/review', authenticate, (req, res) => {
  const { rating, comment = '' } = req.body;
  const session = db.prepare('SELECT * FROM sessions WHERE id = ?').get(req.params.id);

  if (!session) return res.status(404).json({ error: 'Session not found.' });

  const isRequester = session.requester_id === req.user.id;
  const isProvider = session.provider_id === req.user.id;
  if (!isRequester && !isProvider) {
    return res.status(403).json({ error: 'You are not a participant in this session.' });
  }

  if (
    session.status !== 'completed' ||
    session.requester_completed !== 1 ||
    session.provider_completed !== 1
  ) {
    return res.status(400).json({
      error: 'Both participants must mark the session as completed before leaving a review.',
    });
  }

  const numericRating = Number(rating);
  if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
    return res.status(400).json({ error: 'Rating must be an integer between 1 and 5.' });
  }

  const revieweeId = isRequester ? session.provider_id : session.requester_id;

  const existing = db
    .prepare('SELECT id FROM reviews WHERE session_id = ? AND reviewer_id = ?')
    .get(session.id, req.user.id);
  if (existing) {
    return res.status(409).json({ error: 'You have already reviewed this session.' });
  }

  db.prepare(
    `INSERT INTO reviews (session_id, reviewer_id, reviewee_id, rating, comment)
     VALUES (?, ?, ?, ?, ?)`
  ).run(session.id, req.user.id, revieweeId, numericRating, comment.trim());

  const trustUpdate = TrustService.recalculate(
    revieweeId,
    'review_received',
    `Received ${numericRating}-star review on session #${session.id}`
  );

  return res.status(201).json({
    message: 'Review submitted!',
    reviewee_trust: trustUpdate,
  });
});

module.exports = router;
