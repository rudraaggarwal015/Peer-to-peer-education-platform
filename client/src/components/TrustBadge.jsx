import React from 'react';

const LEVEL_META = {
  0: {
    name: 'Unverified',
    color: '#64748b',
    bg: '#f1f5f9',
    tip: 'Level 0 (Unverified): Browse only. Verify college email & complete profile to request sessions.',
  },
  1: {
    name: 'Verified Student',
    color: '#2563eb',
    bg: '#eff6ff',
    tip: 'Level 1 (Verified Student): Can request online sessions (max 2 active requests).',
  },
  2: {
    name: 'Active Learner',
    color: '#059669',
    bg: '#ecfdf5',
    tip: 'Level 2 (Active Learner): 3+ sessions & 4.0+ rating. Can book in-person meetups (max 5 active requests).',
  },
  3: {
    name: 'Trusted Peer',
    color: '#7c3aed',
    bg: '#f5f3ff',
    tip: 'Level 3 (Trusted Peer): 10+ sessions, 4.5+ rating, 0 open reports. Priority matching & workshops.',
  },
  4: {
    name: 'Community Mentor',
    color: '#d97706',
    bg: '#fffbeb',
    tip: 'Level 4 (Community Mentor): 25+ sessions, 4.7+ rating & 6+ months active. Top community trust.',
  },
};

export default function TrustBadge({ level = 0, score }) {
  const meta = LEVEL_META[level] || LEVEL_META[0];

  return (
    <span className="trust-badge-wrap" tabIndex={0}>
      <span
        className="trust-badge"
        style={{
          color: meta.color,
          backgroundColor: meta.bg,
        }}
      >
        L{level} · {meta.name}
        {typeof score === 'number' ? ` (${score})` : ''}
      </span>
      <span className="trust-tooltip" role="tooltip">
        {meta.tip}
      </span>
    </span>
  );
}
