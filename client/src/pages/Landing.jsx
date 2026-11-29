import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const CATEGORIES = [
  'Tech',
  'Creative',
  'Languages',
  'Academics',
  'Music',
  'Fitness',
  'Soft Skills',
];

export default function Landing() {
  const { user } = useAuth();

  return (
    <div className="container">
      <section className="hero">
        <div className="row" style={{ marginBottom: '0.75rem' }}>
          <span className="chip chip-teach">For College Students</span>
          <span className="chip chip-two-way">0 Money · 100% Time Credits</span>
        </div>
        <h1>Teach what you know. Learn what you want.</h1>
        <p className="muted" style={{ maxWidth: 640, fontSize: '1.05rem', marginBottom: '1.25rem' }}>
          SkillSwap connects verified college students to exchange skills 1-on-1. Every hour you
          teach earns 1 time credit; every hour you learn costs 1 credit. Build your Trust Level
          from Unverified to Community Mentor as you complete sessions.
        </p>
        <div className="row">
          {user ? (
            <>
              <Link to="/dashboard" className="btn btn-primary">
                Go to Dashboard
              </Link>
              <Link to="/matches" className="btn btn-secondary">
                Find Skill Matches
              </Link>
            </>
          ) : (
            <>
              <Link to="/signup" className="btn btn-primary">
                Join with College Email
              </Link>
              <Link to="/login" className="btn btn-secondary">
                Log in
              </Link>
            </>
          )}
        </div>
      </section>

      <section className="grid grid-3" style={{ marginBottom: '1.5rem' }}>
        <div className="card">
          <h3 style={{ marginTop: 0 }}>1. Start with 2 Time Credits</h3>
          <p className="muted" style={{ marginBottom: 0 }}>
            Every new student gets 2 free credits. Teach 1 hour to earn +1 credit, or spend 1
            credit to book a 1-hour session.
          </p>
        </div>
        <div className="card">
          <h3 style={{ marginTop: 0 }}>2. Smart Two-Way Matching</h3>
          <p className="muted" style={{ marginBottom: 0 }}>
            We highlight peers who teach what you want to learn and want to learn what you teach,
            sorted by match score and Trust Level.
          </p>
        </div>
        <div className="card">
          <h3 style={{ marginTop: 0 }}>3. Progressive Trust Levels</h3>
          <p className="muted" style={{ marginBottom: 0 }}>
            Verify your <code>.edu</code> or <code>.ac.in</code> email to unlock online sessions
            (Level 1), earn 4.0+ ratings for in-person meetups (Level 2), and gain matching
            priority at Level 3+.
          </p>
        </div>
      </section>

      <section className="card">
        <h3 style={{ marginTop: 0 }}>Skill Categories</h3>
        <div className="row">
          {CATEGORIES.map((cat) => (
            <span key={cat} className="chip">
              {cat}
            </span>
          ))}
        </div>
      </section>
    </div>
  );
}
