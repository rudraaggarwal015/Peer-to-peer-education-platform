import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import TrustBadge from '../components/TrustBadge';

const CATEGORIES = [
  'Tech',
  'Creative',
  'Languages',
  'Academics',
  'Music',
  'Fitness',
  'Soft Skills',
];

export default function Matches() {
  const { user } = useAuth();
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [category, setCategory] = useState('');
  const [mode, setMode] = useState('');
  const [minTrustLevel, setMinTrustLevel] = useState('0');
  const [q, setQ] = useState('');

  const loadMatches = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (category) params.set('category', category);
      if (mode) params.set('mode', mode);
      if (minTrustLevel) params.set('minTrustLevel', minTrustLevel);
      if (q.trim()) params.set('q', q.trim());

      const data = await apiFetch(`/api/matches?${params.toString()}`);
      setMatches(data.matches || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [category, mode, minTrustLevel, q]);

  useEffect(() => {
    loadMatches();
  }, [loadMatches]);

  return (
    <div className="container stack">
      <div className="page-header">
        <h1>Find Skill Matches</h1>
        <p className="muted" style={{ margin: 0 }}>
          Sorted by match score first, then Trust Level. Level 3+ peers receive priority in matching.
        </p>
      </div>

      {user && user.trust_level === 0 && (
        <div className="alert alert-info">
          You are at <strong>Level 0 (Unverified)</strong>. You can browse matches now, and{' '}
          <Link to="/profile">verify your email &amp; complete your profile</Link> to request sessions.
        </div>
      )}

      <div className="card">
        <div className="grid grid-3" style={{ gap: '0.75rem' }}>
          <div className="form-group">
            <label htmlFor="filter-q">Search name, college, or skill</label>
            <input
              id="filter-q"
              placeholder="e.g. Python, Stanford, Guitar..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label htmlFor="filter-category">Category</label>
            <select
              id="filter-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="">All Categories</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-2" style={{ gap: '0.5rem' }}>
            <div className="form-group">
              <label htmlFor="filter-mode">Mode</label>
              <select id="filter-mode" value={mode} onChange={(e) => setMode(e.target.value)}>
                <option value="">Any Mode</option>
                <option value="online">Online</option>
                <option value="in-person">In-Person (L2+)</option>
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="filter-trust">Min Trust</label>
              <select
                id="filter-trust"
                value={minTrustLevel}
                onChange={(e) => setMinTrustLevel(e.target.value)}
              >
                <option value="0">Any (L0+)</option>
                <option value="1">Level 1+</option>
                <option value="2">Level 2+</option>
                <option value="3">Level 3+</option>
                <option value="4">Level 4</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="card">Searching for matches...</div>
      ) : matches.length === 0 ? (
        <div className="card empty-state">
          No students match your current filters. Try clearing a filter or adding more skills to your{' '}
          <Link to="/profile">profile</Link>.
        </div>
      ) : (
        <div className="grid grid-2">
          {matches.map((m) => (
            <div key={m.id} className="card stack">
              <div className="row-between">
                <div>
                  <h3 style={{ margin: 0 }}>
                    <Link to={`/users/${m.id}`}>{m.name}</Link>
                  </h3>
                  <div className="muted" style={{ fontSize: '0.85rem' }}>
                    {m.college}
                  </div>
                </div>
                <TrustBadge level={m.trust_level} score={m.trust_score} />
              </div>

              <div className="row">
                <span className="chip">Match Score: {m.match_score}%</span>
                {m.is_two_way_match && <span className="chip chip-two-way">Two-Way Match</span>}
                {m.has_priority && <span className="chip chip-priority">Priority Peer</span>}
                {m.review_count > 0 && (
                  <span className="muted" style={{ fontSize: '0.85rem' }}>
                    ★ {m.avg_rating} ({m.review_count})
                  </span>
                )}
              </div>

              {m.bio && (
                <p className="muted" style={{ margin: 0, fontSize: '0.9rem' }}>
                  {m.bio}
                </p>
              )}

              <div>
                <div style={{ fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.25rem' }}>
                  Teaches:
                </div>
                <div className="row">
                  {m.teach_skills.length === 0 ? (
                    <span className="muted">None listed</span>
                  ) : (
                    m.teach_skills.map((s) => (
                      <span key={`t-${s.skill_id}`} className="chip chip-teach">
                        {s.name} ({s.level})
                      </span>
                    ))
                  )}
                </div>
              </div>

              {m.i_teach_they_learn.length > 0 && (
                <div>
                  <div style={{ fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.25rem' }}>
                    Wants to learn from you:
                  </div>
                  <div className="row">
                    {m.i_teach_they_learn.map((s) => (
                      <span key={`l-${s.skill_id}`} className="chip chip-learn">
                        {s.name}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="row-between" style={{ marginTop: 'auto', paddingTop: '0.5rem' }}>
                <Link to={`/users/${m.id}`} className="btn btn-primary btn-sm">
                  View Profile &amp; Request
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
