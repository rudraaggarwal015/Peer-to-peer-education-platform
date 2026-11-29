import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import TrustBadge from '../components/TrustBadge';
import ReportModal from '../components/ReportModal';

export default function PublicProfile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user: me } = useAuth();

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Session request form state
  const [skillId, setSkillId] = useState('');
  const [scheduledAt, setScheduledAt] = useState('');
  const [mode, setMode] = useState('online');
  const [notes, setNotes] = useState('');
  const [requestMsg, setRequestMsg] = useState('');
  const [requestErr, setRequestErr] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [showReport, setShowReport] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiFetch(`/api/users/${id}`)
      .then((data) => {
        if (!active) return;
        setProfile(data);
        const teachSkills = (data.skills || []).filter((s) => s.type === 'teach');
        if (teachSkills.length > 0) {
          setSkillId(String(teachSkills[0].skill_id));
        }
        // Default scheduled time: 1 hour from now
        const dt = new Date(Date.now() + 60 * 60 * 1000);
        setScheduledAt(dt.toISOString().slice(0, 16));
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="container">
        <div className="card">Loading profile...</div>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="container">
        <div className="alert alert-error">{error || 'Profile not found.'}</div>
      </div>
    );
  }

  const { user, skills, reviews, trust } = profile;
  const teachSkills = skills.filter((s) => s.type === 'teach');
  const learnSkills = skills.filter((s) => s.type === 'learn');
  const isSelf = me && me.id === user.id;

  const canRequestAny = me && me.trust_level >= 1;
  const canBookInPerson = me && me.trust_level >= 2;
  const hasCredits = me && me.time_credits >= 1;

  const handleRequestSession = async (e) => {
    e.preventDefault();
    setRequestErr('');
    setRequestMsg('');
    setSubmitting(true);
    try {
      await apiFetch('/api/sessions', {
        method: 'POST',
        body: JSON.stringify({
          provider_id: user.id,
          skill_id: Number(skillId),
          scheduled_at: new Date(scheduledAt).toISOString(),
          duration_hours: 1,
          mode,
          notes,
        }),
      });
      setRequestMsg('Session request sent! Check your Requests page for updates.');
      setNotes('');
    } catch (err) {
      setRequestErr(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container stack">
      <div className="card">
        <div className="row-between">
          <div>
            <h1 style={{ margin: '0 0 0.25rem' }}>{user.name}</h1>
            <div className="muted">{user.college}</div>
          </div>
          <div className="row">
            <TrustBadge level={user.trust_level} score={user.trust_score} />
            {!isSelf && (
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => setShowReport(true)}
              >
                Report User
              </button>
            )}
          </div>
        </div>

        <p style={{ marginTop: '0.9rem' }}>
          {user.bio || <span className="muted">No bio added yet.</span>}
        </p>

        <div className="row muted" style={{ fontSize: '0.85rem' }}>
          <span>Completed sessions: {trust?.stats?.completed_sessions ?? 0}</span>
          <span>·</span>
          <span>
            Rating:{' '}
            {trust?.stats?.review_count > 0
              ? `${trust.stats.avg_rating} ★ (${trust.stats.review_count})`
              : 'No reviews yet'}
          </span>
        </div>
      </div>

      <div className="grid grid-2">
        <div className="card stack">
          <h3 style={{ margin: 0 }}>Skills</h3>
          <div>
            <strong>Can Teach</strong>
            <div className="row" style={{ marginTop: '0.4rem' }}>
              {teachSkills.length === 0 ? (
                <span className="muted">None listed</span>
              ) : (
                teachSkills.map((s) => (
                  <span key={`t-${s.skill_id}`} className="chip chip-teach">
                    {s.name} · {s.level}
                  </span>
                ))
              )}
            </div>
          </div>
          <div>
            <strong>Wants to Learn</strong>
            <div className="row" style={{ marginTop: '0.4rem' }}>
              {learnSkills.length === 0 ? (
                <span className="muted">None listed</span>
              ) : (
                learnSkills.map((s) => (
                  <span key={`l-${s.skill_id}`} className="chip chip-learn">
                    {s.name} · {s.level}
                  </span>
                ))
              )}
            </div>
          </div>
        </div>

        {!isSelf && (
          <div className="card">
            <h3 style={{ marginTop: 0 }}>Request a 1-Hour Session</h3>

            {!canRequestAny && (
              <div className="alert alert-warning" style={{ marginBottom: '0.75rem' }}>
                Reach Level 1 (verify email &amp; complete your profile) to request sessions.
              </div>
            )}
            {canRequestAny && !hasCredits && (
              <div className="alert alert-warning" style={{ marginBottom: '0.75rem' }}>
                You have 0 time credits. Teach a skill to earn credits before requesting a session.
              </div>
            )}
            {requestErr && (
              <div className="alert alert-error" style={{ marginBottom: '0.75rem' }}>
                {requestErr}
              </div>
            )}
            {requestMsg && (
              <div className="alert alert-success" style={{ marginBottom: '0.75rem' }}>
                {requestMsg}{' '}
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => navigate('/requests')}
                >
                  View Requests
                </button>
              </div>
            )}

            {teachSkills.length === 0 ? (
              <div className="muted">This student hasn&apos;t listed any skills to teach yet.</div>
            ) : (
              <form onSubmit={handleRequestSession} className="stack">
                <div className="form-group">
                  <label htmlFor="req-skill">Skill</label>
                  <select
                    id="req-skill"
                    value={skillId}
                    onChange={(e) => setSkillId(e.target.value)}
                    disabled={!canRequestAny}
                  >
                    {teachSkills.map((s) => (
                      <option key={s.skill_id} value={s.skill_id}>
                        {s.name} ({s.level})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="req-datetime">Date &amp; Time</label>
                  <input
                    id="req-datetime"
                    type="datetime-local"
                    value={scheduledAt}
                    onChange={(e) => setScheduledAt(e.target.value)}
                    disabled={!canRequestAny}
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="req-mode">Mode</label>
                  <select
                    id="req-mode"
                    value={mode}
                    onChange={(e) => setMode(e.target.value)}
                    disabled={!canRequestAny}
                  >
                    <option value="online">Online (Video Call)</option>
                    <option value="in-person" disabled={!canBookInPerson}>
                      In-Person Meetup {!canBookInPerson ? '(Requires Level 2)' : ''}
                    </option>
                  </select>
                  {!canBookInPerson && (
                    <span className="muted" style={{ fontSize: '0.82rem' }}>
                      Reach Level 2 to book in-person meetups.
                    </span>
                  )}
                </div>

                <div className="form-group">
                  <label htmlFor="req-notes">Notes (optional)</label>
                  <textarea
                    id="req-notes"
                    rows={2}
                    placeholder="What would you like to focus on?"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    disabled={!canRequestAny}
                  />
                </div>

                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={!canRequestAny || !hasCredits || submitting}
                >
                  {submitting ? 'Sending Request...' : 'Request Session (1 Credit)'}
                </button>
              </form>
            )}
          </div>
        )}
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Reviews ({reviews.length})</h3>
        {reviews.length === 0 ? (
          <div className="empty-state">No reviews yet.</div>
        ) : (
          <div className="stack">
            {reviews.map((r) => (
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
                  {r.skill_name} · {new Date(r.created_at).toLocaleDateString()}
                </div>
                {r.comment && <p style={{ margin: '0.35rem 0 0' }}>{r.comment}</p>}
              </div>
            ))}
          </div>
        )}
      </div>

      {showReport && (
        <ReportModal
          reportedUser={user}
          onClose={() => setShowReport(false)}
          onSubmitted={() => alert('Report submitted for admin review.')}
        />
      )}
    </div>
  );
}
