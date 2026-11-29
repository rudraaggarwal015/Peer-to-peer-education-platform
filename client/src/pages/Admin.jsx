import React, { useEffect, useState, useCallback } from 'react';
import { apiFetch } from '../api/client';
import TrustBadge from '../components/TrustBadge';

export default function Admin() {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiFetch('/api/admin/reports');
      setReports(data.reports || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleResolve = async (id, action) => {
    setError('');
    setMsg('');
    try {
      const res = await apiFetch(`/api/admin/reports/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ action }),
      });
      setMsg(
        `Report #${id} ${action === 'confirm' ? 'confirmed' : 'dismissed'}. Reported user is now Level ${res.trustUpdate.trustLevel} (Score: ${res.trustUpdate.trustScore}).`
      );
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="container stack">
      <div className="page-header">
        <h1>Admin — Moderation Reports</h1>
        <p className="muted" style={{ margin: 0 }}>
          Confirming a report sharply reduces the reported user&apos;s trust score and recalculates
          their trust level.
        </p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {msg && <div className="alert alert-success">{msg}</div>}

      {loading ? (
        <div className="card">Loading reports...</div>
      ) : reports.length === 0 ? (
        <div className="card empty-state">No reports filed.</div>
      ) : (
        <div className="stack">
          {reports.map((r) => (
            <div key={r.id} className="card stack">
              <div className="row-between">
                <div>
                  <strong>Report #{r.id}: {r.reason}</strong>
                  <div className="muted" style={{ fontSize: '0.85rem' }}>
                    Reported user: <strong>{r.reported_name}</strong> ({r.reported_email}) · Filed by{' '}
                    {r.reporter_name}
                  </div>
                </div>
                <div className="row">
                  <TrustBadge level={r.reported_trust_level} score={r.reported_trust_score} />
                  <span className="chip">{r.status}</span>
                </div>
              </div>

              {r.details && <p style={{ margin: 0 }}>{r.details}</p>}

              {r.status === 'open' && (
                <div className="row">
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => handleResolve(r.id, 'confirm')}
                  >
                    Confirm Report (-25 Trust)
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => handleResolve(r.id, 'dismiss')}
                  >
                    Dismiss Report
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
