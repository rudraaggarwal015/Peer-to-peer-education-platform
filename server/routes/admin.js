const express = require('express');
const db = require('../db/database');
const { authenticate, requireAdmin } = require('../middleware/auth');
const TrustService = require('../services/TrustService');

const router = express.Router();

/**
 * GET /api/admin/reports
 * List all reports for admin review.
 */
router.get('/reports', authenticate, requireAdmin, (req, res) => {
  const reports = db
    .prepare(
      `SELECT r.*,
              rep.name AS reporter_name, rep.email AS reporter_email,
              tgt.name AS reported_name, tgt.email AS reported_email,
              tgt.trust_level AS reported_trust_level, tgt.trust_score AS reported_trust_score
       FROM reports r
       JOIN users rep ON rep.id = r.reporter_id
       JOIN users tgt ON tgt.id = r.reported_user_id
       ORDER BY CASE WHEN r.status = 'open' THEN 0 ELSE 1 END, r.created_at DESC`
    )
    .all();

  return res.json({ reports });
});

/**
 * PATCH /api/admin/reports/:id
 * Confirm or dismiss a report and recalculate the reported user's trust score & level.
 */
router.patch('/reports/:id', authenticate, requireAdmin, (req, res) => {
  const { action } = req.body;
  if (!['confirm', 'dismiss'].includes(action)) {
    return res.status(400).json({ error: 'Action must be confirm or dismiss.' });
  }

  const report = db.prepare('SELECT * FROM reports WHERE id = ?').get(req.params.id);
  if (!report) {
    return res.status(404).json({ error: 'Report not found.' });
  }
  if (report.status !== 'open') {
    return res.status(400).json({ error: `Report is already ${report.status}.` });
  }

  const newStatus = action === 'confirm' ? 'confirmed' : 'dismissed';
  db.prepare("UPDATE reports SET status = ?, resolved_at = datetime('now') WHERE id = ?").run(
    newStatus,
    report.id
  );

  const trustUpdate = TrustService.recalculate(
    report.reported_user_id,
    action === 'confirm' ? 'report_confirmed' : 'report_dismissed',
    `Report #${report.id} ${newStatus} by admin`
  );

  const updated = db.prepare('SELECT * FROM reports WHERE id = ?').get(report.id);
  return res.json({ report: updated, trustUpdate });
});

module.exports = router;
