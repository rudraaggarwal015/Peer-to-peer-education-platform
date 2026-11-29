import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const DEMO_ACCOUNTS = [
  { label: 'Level 4 Mentor (Arjun)', email: 'arjun@iitb.ac.in' },
  { label: 'Level 3 Admin (Maya)', email: 'maya@stanford.edu' },
  { label: 'Level 2 Active (Priya)', email: 'priya@iitd.ac.in' },
  { label: 'Level 1 Verified (Chloe)', email: 'chloe@ucla.edu' },
  { label: 'Level 0 Unverified (Alex)', email: 'alex@harvard.edu' },
];

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
      navigate('/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (demoEmail) => {
    setEmail(demoEmail);
    setPassword('password123');
  };

  return (
    <div className="container" style={{ maxWidth: 480 }}>
      <div className="card">
        <h1 style={{ marginTop: 0 }}>Welcome back</h1>
        <p className="muted">Log in to manage your sessions, credits, and skill matches.</p>

        {error && (
          <div className="alert alert-error" style={{ marginBottom: '1rem' }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="stack">
          <div className="form-group">
            <label htmlFor="login-email">College Email</label>
            <input
              id="login-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="login-password">Password</label>
            <input
              id="login-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Logging in...' : 'Log in'}
          </button>
        </form>

        <div style={{ marginTop: '1.25rem', paddingTop: '1rem', borderTop: '1px solid var(--border)' }}>
          <div className="muted" style={{ marginBottom: '0.5rem', fontWeight: 600 }}>
            Quick-fill demo accounts (password: <code>password123</code>):
          </div>
          <div className="row">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => fillDemo(acc.email)}
              >
                {acc.label}
              </button>
            ))}
          </div>
        </div>

        <p className="muted" style={{ marginTop: '1rem', marginBottom: 0 }}>
          New to SkillSwap? <Link to="/signup">Sign up</Link>
        </p>
      </div>
    </div>
  );
}
