const express = require('express');
const db = require('../db/database');

const router = express.Router();

const CATEGORIES = ['Tech', 'Creative', 'Languages', 'Academics', 'Music', 'Fitness', 'Soft Skills'];

/**
 * GET /api/skills
 */
router.get('/', (req, res) => {
  const skills = db.prepare('SELECT id, name, category FROM skills ORDER BY category, name').all();
  res.json({ categories: CATEGORIES, skills });
});

module.exports = router;
