import React from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import TrustBadge from './TrustBadge';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link to="/" className="brand">
          <span className="brand-mark">S</span>
          <span>SkillSwap</span>
        </Link>

        {user ? (
          <>
            <nav className="nav-links">
              <NavLink to="/dashboard" className="nav-link">
                Dashboard
              </NavLink>
              <NavLink to="/matches" className="nav-link">
                Find Matches
              </NavLink>
              <NavLink to="/requests" className="nav-link">
                Requests
              </NavLink>
              <NavLink to="/sessions" className="nav-link">
                Sessions
              </NavLink>
              <NavLink to="/profile" className="nav-link">
                Profile
              </NavLink>
              {Boolean(user.is_admin) && (
                <NavLink to="/admin" className="nav-link">
                  Admin
                </NavLink>
              )}
            </nav>

            <div className="nav-actions">
              <span className="credit-pill" title="Available time credits (1 hr = 1 credit)">
                {user.time_credits} {user.time_credits === 1 ? 'credit' : 'credits'}
              </span>
              <TrustBadge level={user.trust_level} score={user.trust_score} />
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleLogout}>
                Log out
              </button>
            </div>
          </>
        ) : (
          <div className="nav-actions">
            <Link to="/login" className="btn btn-secondary btn-sm">
              Log in
            </Link>
            <Link to="/signup" className="btn btn-primary btn-sm">
              Sign up
            </Link>
          </div>
        )}
      </div>
    </header>
  );
}
