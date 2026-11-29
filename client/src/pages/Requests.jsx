import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../api/client';
import TrustBadge from '../components/TrustBadge';

export default function Requests() {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMsg, setActionMsg] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiFetch('/api/sessions');
      setSessions(data.sessions || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleRespond = async (id, action) => {
    setError('');
    setActionMsg('');
    try {
      await apiFetch(`/api/sessions/${id}/respond`, {
        method: 'PATCH',
        body: JSON.stringify({ action }),
      });
      setActionMsg(`Request ${action === 'accept' ? 'accepted' : 'declined'}.`);
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCancel = async (id) => {
    setError('');
    setActionMsg('');
    try {
      await apiFetch(`/api/sessions/${id}/cancel`, { method: 'PATCH' });
      setActionMsg('Request cancelled.');
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const incoming = sessions.filter((s) => s.my_role === 'teacher' && s.status === 'pending');
  const outgoing = sessions.filter((s) => s.my_role === 'learner' && ['pending', 'declined'].includes(s.status));

  return (
    <div className="container stack">
      <div className="page-header row-between">
        <div>
          <h1>Session Requests</h1>
          <p className="muted" style={{ margin: 0 }}>
            Review incoming teaching requests and track your outgoing requests.
          </p>
        </div>
        <Link to="/matches" className="btn btn-primary btn-sm">
          Find More Matches
        </Link>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {actionMsg && <div className="alert alert-success">{actionMsg}</div>}

      {loading ? (
        <div className="card">Loading requests...</div>
      ) : (
        <div className="grid grid-2">
          <div className="card stack">
            <h3 style={{ margin: 0 }}>Incoming Requests ({incoming.length})</h3>
            {incoming.length === 0 ? (
              <div className="empty-state">No pending incoming requests right now.</div>
            ) : (
              incoming.map((s) => (
                <div
                  key={s.id}
                  className="stack"
                  style={{
                    padding: '0.85rem',
                    border: '1px solid var(--border)',
                    borderRadius: 10,
                    gap: '0.5rem',
                  }}
                >
                  <div className="row-between">
                    <strong>{s.skill_name}</strong>
                    <span className="chip">{s.mode}</span>
                  </div>
                  <div className="row">
                    <span>From:</span>
                    <Link to={`/users/${s.requester_id}`}>{s.requester_name}</Link>
                    <TrustBadge level={s.requester_trust_level} score={s.requester_trust_score} />
                  </div>
                  <div className="muted" style={{ fontSize: '0.85rem' }}>
                    {new Date(s.scheduled_at).toLocaleString()} · {s.duration_hours} hr
                  </div>
                  {s.notes && <div style={{ fontSize: '0.9rem' }}>&ldquo;{s.notes}&rdquo;</div>}
                  <div className="row">
                    <button
                      type="button"
                      className="btn btn-success btn-sm"
                      onClick={() => handleRespond(s.id, 'accept')}
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() => handleRespond(s.id, 'decline')}
                    >
                      Decline
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="card stack">
            <h3 style={{ margin: 0 }}>Outgoing Requests ({outgoing.length})</h3>
            {outgoing.length === 0 ? (
              <div className="empty-state">
                No outgoing requests. <Link to="/matches">Browse matches</Link> to request a session.
              </div>
            ) : (
              outgoing.map((s) => (
                <div
                  key={s.id}
                  className="stack"
                  style={{
                    padding: '0.85rem',
                    border: '1px solid var(--border)',
                    borderRadius: 10,
                    gap: '0.5rem',
                  }}
                >
                  <div className="row-between">
                    <strong>{s.skill_name}</strong>
                    <span className="chip">{s.status}</span>
                  </div>
                  <div className="row">
                    <span>Teacher:</span>
                    <Link to={`/users/${s.provider_id}`}>{s.provider_name}</Link>
                    <TrustBadge level={s.provider_trust_level} score={s.provider_trust_score} />
                  </div>
                  <div className="muted" style={{ fontSize: '0.85rem' }}>
                    {s.mode} · {new Date(s.scheduled_at).toLocaleString()}
                  </div>
                  {s.status === 'pending' && (
                    <div>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => handleCancel(s.id)}
                      >
                        Cancel Request
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
