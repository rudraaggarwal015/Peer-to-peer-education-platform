// Authentication & college email domain configuration

const ALLOWED_EMAIL_DOMAINS = ['.edu', '.ac.in'];

const JWT_SECRET = process.env.JWT_SECRET || 'skillswap-dev-secret-change-in-production';
const JWT_EXPIRES_IN = '7d';

/**
 * Check if an email address belongs to an allowed college domain.
 * @param {string} email
 * @returns {boolean}
 */
function isAllowedCollegeEmail(email) {
  if (typeof email !== 'string') return false;
  const normalized = email.trim().toLowerCase();
  const basicEmailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!basicEmailRegex.test(normalized)) return false;

  const domainPart = normalized.split('@')[1];
  return ALLOWED_EMAIL_DOMAINS.some((suffix) => domainPart.endsWith(suffix));
}

module.exports = {
  ALLOWED_EMAIL_DOMAINS,
  JWT_SECRET,
  JWT_EXPIRES_IN,
  isAllowedCollegeEmail,
};
