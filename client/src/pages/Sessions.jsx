import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import TrustBadge from '../components/TrustBadge';
import ReportModal from '../components/ReportModal';

export default function Sessions() {
  const { refreshMe } = useAuth();
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [reviewDrafts, setReviewDrafts] = useState({});
  const [reportTarget, setReportTarget] = useState(null);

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

  const runAction = async (url, successText) => {
    setError('');
    setMsg('');
    try {
      await apiFetch(url, { method: 'PATCH' });
      setMsg(successText);
      await Promise.all([load(), refreshMe()]);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleReviewSubmit = async (e, sessionId) => {
    e.preventDefault();
    const draft = reviewDrafts[sessionId] || { rating: 5, comment: '' };
    setError('');
    setMsg('');
    try {
      await apiFetch(`/api/sessions/${sessionId}/review`, {
        method: 'POST',
        body: JSON.stringify({
          rating: Number(draft.rating || 5),
          comment: draft.comment || '',
        }),
      });
      setMsg('Review submitted and peer trust score updated!');
      await Promise.all([load(), refreshMe()]);
    } catch (err) {
      setError(err.message);
    }
  };

  const visibleSessions = sessions.filter((s) => s.status !== 'pending');

  return (
    <div className="container stack">
      <div className="page-header">
        <h1>My Sessions</h1>
        <p className="muted" style={{ margin: 0 }}>
          Both participants must mark an accepted session as completed before credits transfer and
          reviews unlock.
        </p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {msg && <div className="alert alert-success">{msg}</div>}

      {loading ? (
        <div className="card">Loading sessions...</div>
      ) : visibleSessions.length === 0 ? (
        <div className="card empty-state">
          No active or past sessions yet. <Link to="/matches">Find a match</Link> or check{' '}
          <Link to="/requests">Requests</Link>.
        </div>
      ) : (
        <div className="stack">
          {visibleSessions.map((s) => {
            const isLearner = s.my_role === 'learner';
            const otherUser = isLearner
              ? {
                  id: s.provider_id,
                  name: s.provider_name,
                  trust_level: s.provider_trust_level,
                  trust_score: s.provider_trust_score,
                }
              : {
                  id: s.requester_id,
                  name: s.requester_name,
                  trust_level: s.requester_trust_level,
                  trust_score: s.requester_trust_score,
                };

            const iMarkedComplete = isLearner ? s.requester_completed : s.provider_completed;
            const otherMarkedComplete = isLearner ? s.provider_completed : s.requester_completed;
            const draft = reviewDrafts[s.id] || { rating: 5, comment: '' };

            return (
              <div key={s.id} className="card stack">
                <div className="row-between">
                  <div>
                    <h3 style={{ margin: 0 }}>{s.skill_name}</h3>
                    <div className="muted" style={{ fontSize: '0.88rem' }}>
                      {isLearner ? 'Learning from' : 'Teaching'}{' '}
                      <Link to={`/users/${otherUser.id}`}>{otherUser.name}</Link> · {s.mode} ·{' '}
                      {new Date(s.scheduled_at).toLocaleString()} ({s.duration_hours} hr)
                    </div>
                  </div>
                  <div className="row">
                    <TrustBadge level={otherUser.trust_level} score={otherUser.trust_score} />
                    <span className="chip">{s.status}</span>
                  </div>
                </div>

                {s.status === 'accepted' && (
                  <div className="row-between" style={{ paddingTop: '0.25rem' }}>
                    <div className="muted" style={{ fontSize: '0.86rem' }}>
                      Completion status: You ({iMarkedComplete ? 'Confirmed' : 'Pending'}) ·{' '}
                      {otherUser.name} ({otherMarkedComplete ? 'Confirmed' : 'Pending'})
                    </div>

                    <div className="row">
                      {!iMarkedComplete && (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() =>
                            runAction(
                              `/api/sessions/${s.id}/complete`,
                              'Marked completed! Credits transfer once both confirm.'
                            )
                          }
                        >
                          Mark Completed
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() =>
                          runAction(`/api/sessions/${s.id}/cancel`, 'Session cancelled.')
                        }
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() =>
                          runAction(
                            `/api/sessions/${s.id}/no-show`,
                            'Marked as no-show. Peer trust score updated.'
                          )
                        }
                      >
                        Report No-Show
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setReportTarget({ user: otherUser, sessionId: s.id })}
                      >
                        Report
                      </button>
                    </div>
                  </div>
                )}

                {s.status === 'completed' && (
                  <div
                    style={{
                      borderTop: '1px solid var(--border)',
                      paddingTop: '0.75rem',
                    }}
                  >
                    {s.my_review ? (
                      <div className="row-between">
                        <div>
                          <strong>Your Review:</strong> {'★'.repeat(s.my_review.rating)}{' '}
                          <span className="muted">{s.my_review.comment}</span>
                        </div>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setReportTarget({ user: otherUser, sessionId: s.id })}
                        >
                          Report
                        </button>
                      </div>
                    ) : (
                      <form
                        onSubmit={(e) => handleReviewSubmit(e, s.id)}
                        className="row"
                        style={{ alignItems: 'flex-end' }}
                      >
                        <div className="form-group" style={{ width: 130 }}>
                          <label>Rating (1–5)</label>
                          <select
                            value={draft.rating}
                            onChange={(e) =>
                              setReviewDrafts({
                                ...reviewDrafts,
                                [s.id]: { ...draft, rating: Number(e.target.value) },
                              })
                            }
                          >
                            <option value={5}>5 ★ Excellent</option>
                            <option value={4}>4 ★ Good</option>
                            <option value={3}>3 ★ Okay</option>
                            <option value={2}>2 ★ Poor</option>
                            <option value={1}>1 ★ Very Poor</option>
                          </select>
                        </div>

                        <div className="form-group" style={{ flex: 1, minWidth: 200 }}>
                          <label>Short Review</label>
                          <input
                            placeholder="Share helpful feedback..."
                            value={draft.comment}
                            onChange={(e) =>
                              setReviewDrafts({
                                ...reviewDrafts,
                                [s.id]: { ...draft, comment: e.target.value },
                              })
                            }
                          />
                        </div>

                        <button type="submit" className="btn btn-primary btn-sm">
                          Submit Review
                        </button>
                      </form>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {reportTarget && (
        <ReportModal
          reportedUser={reportTarget.user}
          sessionId={reportTarget.sessionId}
          onClose={() => setReportTarget(null)}
          onSubmitted={() => setMsg('Report submitted for admin review.')}
        />
      )}
    </div>
  );
}
