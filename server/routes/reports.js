const express = require('express');
const db = require('../db/database');
const { authenticate } = require('../middleware/auth');
const TrustService = require('../services/TrustService');

const router = express.Router();

/**
 * POST /api/reports
 * Submit a report against a user (optionally tied to a session).
 */
router.post('/', authenticate, (req, res) => {
  const { reported_user_id, session_id = null, reason, details = '' } = req.body;

  if (!reported_user_id || !reason || !reason.trim()) {
    return res.status(400).json({ error: 'Reported user and reason are required.' });
  }
  if (Number(reported_user_id) === req.user.id) {
    return res.status(400).json({ error: 'You cannot report yourself.' });
  }

  const targetUser = db.prepare('SELECT id FROM users WHERE id = ?').get(reported_user_id);
  if (!targetUser) {
    return res.status(404).json({ error: 'Reported user not found.' });
  }

  const info = db
    .prepare(
      `INSERT INTO reports (reporter_id, reported_user_id, session_id, reason, details, status)
       VALUES (?, ?, ?, ?, ?, 'open')`
    )
    .run(
      req.user.id,
      Number(reported_user_id),
      session_id ? Number(session_id) : null,
      reason.trim(),
      details.trim()
    );

  // Recalculate trust immediately (unresolved reports affect Level 3+ eligibility)
  TrustService.recalculate(
    Number(reported_user_id),
    'report_filed',
    `Report #${info.lastInsertRowid} opened: ${reason.trim()}`
  );

  const report = db.prepare('SELECT * FROM reports WHERE id = ?').get(info.lastInsertRowid);
  return res.status(201).json({ report });
});

module.exports = router;
