const db = require('../db/database');
const { TRUST_LEVELS, LEVEL_THRESHOLDS, SCORE_WEIGHTS } = require('../config/trust');

/**
 * TrustService recalculates a user's trust_score (0-100) and trust_level (0-4)
 * from their current verification, profile completeness, completed sessions,
 * valid ratings, no-shows, late cancellations, and reports, and logs an audit event.
 */
class TrustService {
  /**
   * Check whether a user's profile has bio + at least 1 teach skill + 1 learn skill.
   * @param {number} userId
   * @param {object} [userRow]
   * @returns {boolean}
   */
  static isProfileComplete(userId, userRow = null) {
    const user = userRow || db.prepare('SELECT bio FROM users WHERE id = ?').get(userId);
    if (!user || !user.bio || user.bio.trim().length === 0) {
      return false;
    }
    const teachCount = db
      .prepare("SELECT COUNT(*) AS cnt FROM user_skills WHERE user_id = ? AND type = 'teach'")
      .get(userId).cnt;
    const learnCount = db
      .prepare("SELECT COUNT(*) AS cnt FROM user_skills WHERE user_id = ? AND type = 'learn'")
      .get(userId).cnt;

    return teachCount >= 1 && learnCount >= 1;
  }

  /**
   * Gather all metrics needed to compute trust score, level, and progress to next level.
   * @param {number} userId
   */
  static getUserTrustMetrics(userId) {
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    if (!user) return null;

    const profileComplete = this.isProfileComplete(userId, user);
    const verified = Boolean(user.email_verified);

    // Completed sessions where both parties confirmed completion
    const completedSessions = db
      .prepare(
        `SELECT id, scheduled_at, created_at
         FROM sessions
         WHERE (requester_id = ? OR provider_id = ?)
           AND status = 'completed'
           AND requester_completed = 1
           AND provider_completed = 1`
      )
      .all(userId, userId);

    const nowMs = Date.now();
    const recentCutoffMs = SCORE_WEIGHTS.RECENT_SESSION_DAYS * 24 * 60 * 60 * 1000;
    let recentSessions = 0;
    let olderSessions = 0;

    for (const s of completedSessions) {
      const refDate = new Date(s.scheduled_at || s.created_at).getTime();
      if (!Number.isNaN(refDate) && nowMs - refDate <= recentCutoffMs) {
        recentSessions += 1;
      } else {
        olderSessions += 1;
      }
    }

    // Ratings ONLY count if both users confirmed the session was completed
    const ratingStats = db
      .prepare(
        `SELECT COUNT(*) AS review_count, AVG(r.rating) AS avg_rating
         FROM reviews r
         JOIN sessions s ON s.id = r.session_id
         WHERE r.reviewee_id = ?
           AND s.status = 'completed'
           AND s.requester_completed = 1
           AND s.provider_completed = 1`
      )
      .get(userId);

    const reviewCount = ratingStats.review_count || 0;
    const avgRating = reviewCount > 0 ? Number(ratingStats.avg_rating.toFixed(2)) : 0;

    // Reliability penalties: no-shows and late cancellations caused by this user
    const noShowCount = db
      .prepare("SELECT COUNT(*) AS cnt FROM sessions WHERE status = 'no_show' AND no_show_user_id = ?")
      .get(userId).cnt;

    const lateCancelCount = db
      .prepare(
        "SELECT COUNT(*) AS cnt FROM sessions WHERE status = 'cancelled' AND cancelled_by = ? AND late_cancel = 1"
      )
      .get(userId).cnt;

    // Reports against this user
    const unresolvedReports = db
      .prepare("SELECT COUNT(*) AS cnt FROM reports WHERE reported_user_id = ? AND status = 'open'")
      .get(userId).cnt;

    const confirmedReports = db
      .prepare("SELECT COUNT(*) AS cnt FROM reports WHERE reported_user_id = ? AND status = 'confirmed'")
      .get(userId).cnt;

    // Account age in days
    const createdMs = new Date(user.created_at).getTime();
    const accountAgeDays = Number.isNaN(createdMs)
      ? 0
      : Math.max(0, Math.floor((nowMs - createdMs) / (24 * 60 * 60 * 1000)));

    return {
      user,
      verified,
      profileComplete,
      completedCount: completedSessions.length,
      recentSessions,
      olderSessions,
      reviewCount,
      avgRating,
      noShowCount,
      lateCancelCount,
      unresolvedReports,
      confirmedReports,
      accountAgeDays,
    };
  }

  /**
   * Compute trust_score (0-100) and trust_level (0-4) from metrics.
   */
  static computeScoreAndLevel(metrics) {
    let rawScore = 0;

    if (metrics.verified) rawScore += SCORE_WEIGHTS.VERIFIED_BONUS;
    if (metrics.profileComplete) rawScore += SCORE_WEIGHTS.COMPLETE_PROFILE_BONUS;

    const sessionPoints = Math.min(
      SCORE_WEIGHTS.MAX_SESSION_POINTS,
      metrics.recentSessions * SCORE_WEIGHTS.RECENT_SESSION_POINTS +
        metrics.olderSessions * SCORE_WEIGHTS.OLDER_SESSION_POINTS
    );
    rawScore += sessionPoints;

    if (metrics.reviewCount > 0) {
      rawScore += Math.round((metrics.avgRating / 5) * SCORE_WEIGHTS.MAX_RATING_POINTS);
    }

    rawScore -= metrics.noShowCount * SCORE_WEIGHTS.NO_SHOW_PENALTY;
    rawScore -= metrics.lateCancelCount * SCORE_WEIGHTS.LATE_CANCEL_PENALTY;
    rawScore -= metrics.confirmedReports * SCORE_WEIGHTS.CONFIRMED_REPORT_PENALTY;

    const score = Math.max(SCORE_WEIGHTS.MIN_SCORE, Math.min(SCORE_WEIGHTS.MAX_SCORE, Math.round(rawScore)));

    // Determine highest qualifying trust level (0-4)
    let level = 0;
    const t1 = LEVEL_THRESHOLDS[1];
    const t2 = LEVEL_THRESHOLDS[2];
    const t3 = LEVEL_THRESHOLDS[3];
    const t4 = LEVEL_THRESHOLDS[4];

    if (
      (!t1.requireVerified || metrics.verified) &&
      (!t1.requireCompleteProfile || metrics.profileComplete)
    ) {
      level = 1;

      if (
        metrics.completedCount >= t2.minCompletedSessions &&
        metrics.avgRating >= t2.minAvgRating &&
        score >= t2.minScore
      ) {
        level = 2;

        if (
          metrics.completedCount >= t3.minCompletedSessions &&
          metrics.avgRating >= t3.minAvgRating &&
          metrics.unresolvedReports <= t3.maxUnresolvedReports &&
          score >= t3.minScore
        ) {
          level = 3;

          if (
            metrics.completedCount >= t4.minCompletedSessions &&
            metrics.avgRating >= t4.minAvgRating &&
            metrics.accountAgeDays >= t4.minAccountAgeDays &&
            metrics.unresolvedReports <= t4.maxUnresolvedReports &&
            score >= t4.minScore
          ) {
            level = 4;
          }
        }
      }
    }

    return { score, level };
  }

  /**
   * Recalculate and persist trust_score and trust_level for a user,
   * recording an audit entry in trust_events.
   *
   * @param {number} userId
   * @param {string} eventType
   * @param {string} [details]
   */
  static recalculate(userId, eventType = 'recalculation', details = '') {
    const metrics = this.getUserTrustMetrics(userId);
    if (!metrics) return null;

    const prevScore = metrics.user.trust_score;
    const { score, level } = this.computeScoreAndLevel(metrics);
    const scoreChange = score - prevScore;

    db.prepare('UPDATE users SET trust_score = ?, trust_level = ? WHERE id = ?').run(
      score,
      level,
      userId
    );

    db.prepare(
      `INSERT INTO trust_events (user_id, event_type, score_change, new_score, new_level, details)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(userId, eventType, scoreChange, score, level, details);

    return {
      userId,
      previousScore: prevScore,
      trustScore: score,
      trustLevel: level,
      scoreChange,
      levelInfo: TRUST_LEVELS[level],
    };
  }

  /**
   * Return detailed trust summary + progress toward the next level for dashboard display.
   * @param {number} userId
   */
  static getTrustSummary(userId) {
    const metrics = this.getUserTrustMetrics(userId);
    if (!metrics) return null;

    const currentLevel = metrics.user.trust_level;
    const currentScore = metrics.user.trust_score;
    const levelInfo = TRUST_LEVELS[currentLevel];

    let nextLevel = null;
    const requirements = [];

    if (currentLevel === 0) {
      nextLevel = TRUST_LEVELS[1];
      requirements.push({ label: 'Verify college email', met: metrics.verified });
      requirements.push({
        label: 'Complete profile (bio + 1 teach + 1 learn skill)',
        met: metrics.profileComplete,
      });
    } else if (currentLevel === 1) {
      const t2 = LEVEL_THRESHOLDS[2];
      nextLevel = TRUST_LEVELS[2];
      requirements.push({
        label: `Complete ${t2.minCompletedSessions}+ sessions (${metrics.completedCount}/${t2.minCompletedSessions})`,
        met: metrics.completedCount >= t2.minCompletedSessions,
      });
      requirements.push({
        label: `Average rating >= ${t2.minAvgRating} (current: ${metrics.avgRating || 'N/A'})`,
        met: metrics.avgRating >= t2.minAvgRating,
      });
      requirements.push({
        label: `Trust score >= ${t2.minScore} (current: ${currentScore})`,
        met: currentScore >= t2.minScore,
      });
    } else if (currentLevel === 2) {
      const t3 = LEVEL_THRESHOLDS[3];
      nextLevel = TRUST_LEVELS[3];
      requirements.push({
        label: `Complete ${t3.minCompletedSessions}+ sessions (${metrics.completedCount}/${t3.minCompletedSessions})`,
        met: metrics.completedCount >= t3.minCompletedSessions,
      });
      requirements.push({
        label: `Average rating >= ${t3.minAvgRating} (current: ${metrics.avgRating || 'N/A'})`,
        met: metrics.avgRating >= t3.minAvgRating,
      });
      requirements.push({
        label: `0 unresolved reports (current: ${metrics.unresolvedReports})`,
        met: metrics.unresolvedReports <= t3.maxUnresolvedReports,
      });
      requirements.push({
        label: `Trust score >= ${t3.minScore} (current: ${currentScore})`,
        met: currentScore >= t3.minScore,
      });
    } else if (currentLevel === 3) {
      const t4 = LEVEL_THRESHOLDS[4];
      nextLevel = TRUST_LEVELS[4];
      requirements.push({
        label: `Complete ${t4.minCompletedSessions}+ sessions (${metrics.completedCount}/${t4.minCompletedSessions})`,
        met: metrics.completedCount >= t4.minCompletedSessions,
      });
      requirements.push({
        label: `Average rating >= ${t4.minAvgRating} (current: ${metrics.avgRating || 'N/A'})`,
        met: metrics.avgRating >= t4.minAvgRating,
      });
      requirements.push({
        label: `Account age >= ${t4.minAccountAgeDays} days (${metrics.accountAgeDays}/${t4.minAccountAgeDays})`,
        met: metrics.accountAgeDays >= t4.minAccountAgeDays,
      });
      requirements.push({
        label: `Trust score >= ${t4.minScore} (current: ${currentScore})`,
        met: currentScore >= t4.minScore,
      });
    }

    return {
      trust_score: currentScore,
      trust_level: currentLevel,
      level_info: levelInfo,
      next_level: nextLevel,
      requirements,
      stats: {
        verified: metrics.verified,
        profile_complete: metrics.profileComplete,
        completed_sessions: metrics.completedCount,
        avg_rating: metrics.avgRating,
        review_count: metrics.reviewCount,
        no_shows: metrics.noShowCount,
        late_cancellations: metrics.lateCancelCount,
        unresolved_reports: metrics.unresolvedReports,
        confirmed_reports: metrics.confirmedReports,
        account_age_days: metrics.accountAgeDays,
      },
    };
  }
}

module.exports = TrustService;
