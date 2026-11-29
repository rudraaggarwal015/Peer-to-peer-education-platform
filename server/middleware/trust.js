const db = require('../db/database');
const { TRUST_LEVELS } = require('../config/trust');

/**
 * Middleware: enforce Trust Level permissions when requesting a session.
 * - Level 0 cannot request sessions at all.
 * - Level 1 can request online sessions only (max 2 active requests).
 * - Level 2+ can request online or in-person sessions (up to their max active requests).
 */
function requireSessionRequestPermission(req, res, next) {
  const user = req.user;
  const levelConfig = TRUST_LEVELS[user.trust_level] || TRUST_LEVELS[0];
  const mode = req.body.mode || 'online';

  if (user.trust_level < 1 || !levelConfig.permissions.canRequestOnline) {
    return res.status(403).json({
      error:
        'Reach Level 1 (verify your college email and complete your profile with a bio, 1 teach skill, and 1 learn skill) to request sessions.',
      requiredLevel: 1,
      currentLevel: user.trust_level,
    });
  }

  if (mode === 'in-person' && !levelConfig.permissions.canRequestInPerson) {
    return res.status(403).json({
      error: 'Reach Level 2 to book in-person meetups.',
      requiredLevel: 2,
      currentLevel: user.trust_level,
    });
  }

  const activeCount = db
    .prepare(
      `SELECT COUNT(*) AS cnt FROM sessions
       WHERE requester_id = ? AND status IN ('pending', 'accepted')`
    )
    .get(user.id).cnt;

  if (activeCount >= levelConfig.permissions.maxActiveRequests) {
    return res.status(403).json({
      error: `You have reached the maximum of ${levelConfig.permissions.maxActiveRequests} active session requests for Trust Level ${user.trust_level} (${levelConfig.name}).`,
      currentLevel: user.trust_level,
      maxActiveRequests: levelConfig.permissions.maxActiveRequests,
    });
  }

  next();
}

module.exports = {
  requireSessionRequestPermission,
};
