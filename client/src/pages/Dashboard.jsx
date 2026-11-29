import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import TrustBadge from '../components/TrustBadge';

export default function Dashboard() {
  const { user, trust, verifyEmail, refreshMe } = useAuth();
  const [sessions, setSessions] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [meData, sessData] = await Promise.all([
          refreshMe(),
          apiFetch('/api/sessions'),
        ]);
        if (!active) return;
        setReviews(meData?.recentReviews || []);
        setTransactions(meData?.transactions || []);
        setSessions(
          (sessData.sessions || []).filter((s) => ['pending', 'accepted'].includes(s.status))
        );
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [refreshMe]);

  const handleVerify = async () => {
    setVerifying(true);
    setMsg('');
    try {
      const res = await verifyEmail();
      setMsg(res.message || 'Email verified!');
    } finally {
      setVerifying(false);
    }
  };

  if (loading) {
    return (
      <div className="container">
        <div className="card">Loading dashboard...</div>
      </div>
    );
  }

  return (
    <div className="container stack">
      <div className="page-header row-between">
        <div>
          <h1>Welcome, {user.name}</h1>
          <div className="muted">{user.college}</div>
        </div>
        <div className="row">
          <Link to="/matches" className="btn btn-primary">
            Find Matches
          </Link>
          <Link to="/profile" className="btn btn-secondary">
            Edit Profile
          </Link>
        </div>
      </div>

      {!user.email_verified && (
        <div className="alert alert-warning row-between">
          <div>
            <strong>Verify your college email</strong> to unlock Trust Level 1 and start
            requesting online sessions.
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={handleVerify}
            disabled={verifying}
          >
            {verifying ? 'Verifying...' : 'Verify my email'}
          </button>
        </div>
      )}

      {msg && <div className="alert alert-success">{msg}</div>}

      <div className="grid grid-3">
        <div className="card">
          <div className="muted">Time Credit Balance</div>
          <div style={{ fontSize: '2rem', fontWeight: 800, margin: '0.25rem 0' }}>
            {user.time_credits} {user.time_credits === 1 ? 'credit' : 'credits'}
          </div>
          <div className="muted">1 hour taught = +1 credit · 1 hour learned = -1 credit</div>
        </div>

        <div className="card">
          <div className="muted" style={{ marginBottom: '0.4rem' }}>
            Current Trust Level
          </div>
          <div style={{ marginBottom: '0.5rem' }}>
            <TrustBadge level={user.trust_level} score={user.trust_score} />
          </div>
          <div className="progress-bar" style={{ marginBottom: '0.4rem' }}>
            <div className="progress-fill" style={{ width: `${user.trust_score}%` }} />
          </div>
          <div className="muted">Score: {user.trust_score} / 100</div>
        </div>

        <div className="card">
          <div className="muted">Activity Summary</div>
          <div style={{ fontSize: '1.35rem', fontWeight: 700, margin: '0.25rem 0' }}>
            {trust?.stats?.completed_sessions ?? 0} completed sessions
          </div>
          <div className="muted">
            Avg rating:{' '}
            {trust?.stats?.review_count > 0
              ? `${trust.stats.avg_rating} ★ (${trust.stats.review_count})`
              : 'No ratings yet'}
          </div>
        </div>
      </div>

      {trust?.next_level && (
        <div className="card">
          <h3 style={{ marginTop: 0 }}>
            Progress to Level {trust.next_level.level}: {trust.next_level.name}
          </h3>
          <div className="stack" style={{ gap: '0.45rem' }}>
            {trust.requirements.map((req) => (
              <div key={req.label} className="row">
                <span style={{ color: req.met ? 'var(--success)' : 'var(--text-muted)', fontWeight: 700 }}>
                  {req.met ? '✓' : '○'}
                </span>
                <span style={{ color: req.met ? 'var(--text)' : 'var(--text-muted)' }}>
                  {req.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-2">
        <div className="card">
          <div className="row-between" style={{ marginBottom: '0.75rem' }}>
            <h3 style={{ margin: 0 }}>Upcoming & Pending Sessions</h3>
            <Link to="/sessions" className="muted">
              View all
            </Link>
          </div>

          {sessions.length === 0 ? (
            <div className="empty-state">
              No upcoming sessions yet. <Link to="/matches">Find a match</Link> to get started!
            </div>
          ) : (
            <div className="stack">
              {sessions.slice(0, 4).map((s) => {
                const otherName = s.my_role === 'learner' ? s.provider_name : s.requester_name;
                return (
                  <div
                    key={s.id}
                    style={{
                      padding: '0.75rem',
                      border: '1px solid var(--border)',
                      borderRadius: 10,
                    }}
                  >
                    <div className="row-between">
                      <strong>{s.skill_name}</strong>
                      <span className="chip">{s.status}</span>
                    </div>
                    <div className="muted">
                      {s.my_role === 'learner' ? 'Learning from' : 'Teaching'} {otherName} ·{' '}
                      {s.mode} · {new Date(s.scheduled_at).toLocaleString()}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="card">
          <h3 style={{ marginTop: 0 }}>Recent Reviews</h3>
          {reviews.length === 0 ? (
            <div className="empty-state">No reviews received yet.</div>
          ) : (
            <div className="stack">
              {reviews.slice(0, 4).map((r) => (
                <div
                  key={r.id}
                  style={{
                    padding: '0.75rem',
                    border: '1px solid var(--border)',
                    borderRadius: 10,
                  }}
                >
                  <div className="row-between">
                    <strong>{r.reviewer_name}</strong>
                    <span>{'★'.repeat(r.rating)}</span>
                  </div>
                  <div className="muted" style={{ fontSize: '0.82rem' }}>
                    {r.skill_name}
                  </div>
                  {r.comment && <p style={{ margin: '0.35rem 0 0', fontSize: '0.9rem' }}>{r.comment}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Recent Credit Transactions</h3>
        {transactions.length === 0 ? (
          <div className="empty-state">No transactions yet.</div>
        ) : (
          <div className="stack" style={{ gap: '0.45rem' }}>
            {transactions.slice(0, 5).map((tx) => (
              <div key={tx.id} className="row-between" style={{ fontSize: '0.9rem' }}>
                <span>{tx.reason}</span>
                <strong style={{ color: tx.amount >= 0 ? 'var(--success)' : 'var(--danger)' }}>
                  {tx.amount >= 0 ? `+${tx.amount}` : tx.amount} credit(s)
                </strong>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
