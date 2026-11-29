const express = require('express');
const db = require('../db/database');
const { authenticate } = require('../middleware/auth');
const { TRUST_LEVELS } = require('../config/trust');

const router = express.Router();

/**
 * GET /api/matches
 * Suggest students whose teach list overlaps my learn list (and vice versa).
 * Query params: category, mode ('online' | 'in-person'), minTrustLevel, q
 */
router.get('/', authenticate, (req, res) => {
  const { category, mode, minTrustLevel, q } = req.query;
  const myId = req.user.id;

  const mySkills = db
    .prepare('SELECT skill_id, type FROM user_skills WHERE user_id = ?')
    .all(myId);

  const myTeachIds = new Set(mySkills.filter((s) => s.type === 'teach').map((s) => s.skill_id));
  const myLearnIds = new Set(mySkills.filter((s) => s.type === 'learn').map((s) => s.skill_id));

  const candidates = db
    .prepare(
      `SELECT id, name, college, bio, email_verified, trust_score, trust_level, created_at
       FROM users
       WHERE id != ?`
    )
    .all(myId);

  const allUserSkills = db
    .prepare(
      `SELECT us.user_id, us.skill_id, us.type, us.level, s.name, s.category
       FROM user_skills us
       JOIN skills s ON s.id = us.skill_id`
    )
    .all();

  const skillsByUser = new Map();
  for (const row of allUserSkills) {
    if (!skillsByUser.has(row.user_id)) {
      skillsByUser.set(row.user_id, []);
    }
    skillsByUser.get(row.user_id).push(row);
  }

  const ratingRows = db
    .prepare(
      `SELECT r.reviewee_id AS user_id, COUNT(*) AS review_count, AVG(r.rating) AS avg_rating
       FROM reviews r
       JOIN sessions sess ON sess.id = r.session_id
       WHERE sess.status = 'completed'
         AND sess.requester_completed = 1
         AND sess.provider_completed = 1
       GROUP BY r.reviewee_id`
    )
    .all();

  const ratingsByUser = new Map();
  for (const row of ratingRows) {
    ratingsByUser.set(row.user_id, {
      review_count: row.review_count,
      avg_rating: Number(row.avg_rating.toFixed(2)),
    });
  }

  const minLevel = minTrustLevel !== undefined && minTrustLevel !== '' ? Number(minTrustLevel) : 0;
  const searchQuery = q ? q.trim().toLowerCase() : '';

  const results = [];

  for (const candidate of candidates) {
    if (candidate.trust_level < minLevel) continue;

    // If filtering for in-person meetups, both or the candidate should support in-person (Level 2+)
    if (mode === 'in-person' && !TRUST_LEVELS[candidate.trust_level]?.permissions.canRequestInPerson) {
      continue;
    }

    const candSkills = skillsByUser.get(candidate.id) || [];
    const teachSkills = candSkills.filter((s) => s.type === 'teach');
    const learnSkills = candSkills.filter((s) => s.type === 'learn');

    // Category filter checks if candidate teaches a skill in the requested category
    if (category && !teachSkills.some((s) => s.category === category)) {
      continue;
    }

    // Search query filter checks name, college, bio, or skill names
    if (searchQuery) {
      const textMatch =
        candidate.name.toLowerCase().includes(searchQuery) ||
        candidate.college.toLowerCase().includes(searchQuery) ||
        candidate.bio.toLowerCase().includes(searchQuery) ||
        candSkills.some((s) => s.name.toLowerCase().includes(searchQuery));
      if (!textMatch) continue;
    }

    const theyTeachMeLearn = teachSkills.filter((s) => myLearnIds.has(s.skill_id));
    const iTeachTheyLearn = learnSkills.filter((s) => myTeachIds.has(s.skill_id));
    const isTwoWayMatch = theyTeachMeLearn.length > 0 && iTeachTheyLearn.length > 0;

    // Match score (0-100)
    let matchScore = 0;
    matchScore += Math.min(50, theyTeachMeLearn.length * 25);
    matchScore += Math.min(40, iTeachTheyLearn.length * 20);
    if (isTwoWayMatch) matchScore += 15;
    matchScore = Math.min(100, matchScore);

    const hasPriority = Boolean(TRUST_LEVELS[candidate.trust_level]?.permissions.matchingPriority);
    const ratingInfo = ratingsByUser.get(candidate.id) || { review_count: 0, avg_rating: 0 };

    results.push({
      id: candidate.id,
      name: candidate.name,
      college: candidate.college,
      bio: candidate.bio,
      trust_score: candidate.trust_score,
      trust_level: candidate.trust_level,
      has_priority: hasPriority,
      avg_rating: ratingInfo.avg_rating,
      review_count: ratingInfo.review_count,
      teach_skills: teachSkills,
      learn_skills: learnSkills,
      they_teach_me_learn: theyTeachMeLearn,
      i_teach_they_learn: iTeachTheyLearn,
      is_two_way_match: isTwoWayMatch,
      match_score: matchScore,
    });
  }

  // Sort by match score first, then trust level (Level 3+ priority naturally aligns), then trust score
  results.sort((a, b) => {
    if (b.match_score !== a.match_score) return b.match_score - a.match_score;
    if (b.trust_level !== a.trust_level) return b.trust_level - a.trust_level;
    return b.trust_score - a.trust_score;
  });

  return res.json({ matches: results });
});

module.exports = router;
