import React, { useState } from 'react';
import { apiFetch } from '../api/client';

const REASONS = [
  'No-show without notice',
  'Inappropriate behavior',
  'Misrepresented skill level',
  'Spam or solicitation',
  'Safety concern',
  'Other',
];

export default function ReportModal({ reportedUser, sessionId = null, onClose, onSubmitted }) {
  const [reason, setReason] = useState(REASONS[0]);
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await apiFetch('/api/reports', {
        method: 'POST',
        body: JSON.stringify({
          reported_user_id: reportedUser.id,
          session_id: sessionId,
          reason,
          details,
        }),
      });
      if (onSubmitted) onSubmitted();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="row-between" style={{ marginBottom: '0.75rem' }}>
          <h3 style={{ margin: 0 }}>Report {reportedUser.name}</h3>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
            Close
          </button>
        </div>

        {error && (
          <div className="alert alert-error" style={{ marginBottom: '0.75rem' }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="stack">
          <div className="form-group">
            <label htmlFor="report-reason">Reason</label>
            <select
              id="report-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              required
            >
              {REASONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="report-details">Details</label>
            <textarea
              id="report-details"
              rows={3}
              placeholder="Share what happened so our student moderators can review it..."
              value={details}
              onChange={(e) => setDetails(e.target.value)}
            />
          </div>

          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-danger" disabled={submitting}>
              {submitting ? 'Submitting...' : 'Submit Report'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
