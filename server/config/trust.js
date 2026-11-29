// Single source of truth for Trust Level thresholds, permissions, and score weights.

const TRUST_LEVELS = {
  0: {
    level: 0,
    name: 'Unverified',
    color: '#64748b',
    bgColor: '#f1f5f9',
    description: 'Just signed up. Can browse only. Verify email and complete your profile to request sessions.',
    permissions: {
      canRequestOnline: false,
      canRequestInPerson: false,
      canHostWorkshops: false,
      maxActiveRequests: 0,
      matchingPriority: false,
    },
  },
  1: {
    level: 1,
    name: 'Verified Student',
    color: '#2563eb',
    bgColor: '#eff6ff',
    description: 'Email verified & profile complete. Can request online sessions (max 2 active requests).',
    permissions: {
      canRequestOnline: true,
      canRequestInPerson: false,
      canHostWorkshops: false,
      maxActiveRequests: 2,
      matchingPriority: false,
    },
  },
  2: {
    level: 2,
    name: 'Active Learner',
    color: '#059669',
    bgColor: '#ecfdf5',
    description: '3+ completed sessions & 4.0+ avg rating. Can book in-person meetups (max 5 active requests).',
    permissions: {
      canRequestOnline: true,
      canRequestInPerson: true,
      canHostWorkshops: false,
      maxActiveRequests: 5,
      matchingPriority: false,
    },
  },
  3: {
    level: 3,
    name: 'Trusted Peer',
    color: '#7c3aed',
    bgColor: '#f5f3ff',
    description: '10+ completed sessions, 4.5+ avg rating & no unresolved reports. Can host group workshops and gets priority in matching.',
    permissions: {
      canRequestOnline: true,
      canRequestInPerson: true,
      canHostWorkshops: true,
      maxActiveRequests: 8,
      matchingPriority: true,
    },
  },
  4: {
    level: 4,
    name: 'Community Mentor',
    color: '#d97706',
    bgColor: '#fffbeb',
    description: '25+ completed sessions, 4.7+ avg rating & account older than 6 months. Highest community trust.',
    permissions: {
      canRequestOnline: true,
      canRequestInPerson: true,
      canHostWorkshops: true,
      maxActiveRequests: 12,
      matchingPriority: true,
    },
  },
};

const LEVEL_THRESHOLDS = {
  1: {
    requireVerified: true,
    requireCompleteProfile: true,
  },
  2: {
    minCompletedSessions: 3,
    minAvgRating: 4.0,
    minScore: 45,
  },
  3: {
    minCompletedSessions: 10,
    minAvgRating: 4.5,
    maxUnresolvedReports: 0,
    minScore: 65,
  },
  4: {
    minCompletedSessions: 25,
    minAvgRating: 4.7,
    minAccountAgeDays: 180,
    maxUnresolvedReports: 0,
    minScore: 85,
  },
};

const SCORE_WEIGHTS = {
  VERIFIED_BONUS: 15,
  COMPLETE_PROFILE_BONUS: 10,
  RECENT_SESSION_DAYS: 30,
  RECENT_SESSION_POINTS: 4,
  OLDER_SESSION_POINTS: 2,
  MAX_SESSION_POINTS: 45,
  MAX_RATING_POINTS: 30,
  NO_SHOW_PENALTY: 12,
  LATE_CANCEL_PENALTY: 6,
  CONFIRMED_REPORT_PENALTY: 25,
  MIN_SCORE: 0,
  MAX_SCORE: 100,
};

module.exports = {
  TRUST_LEVELS,
  LEVEL_THRESHOLDS,
  SCORE_WEIGHTS,
};
