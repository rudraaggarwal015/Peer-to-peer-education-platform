import React, { useEffect, useState } from 'react';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import TrustBadge from '../components/TrustBadge';

export default function Profile() {
  const { user, skills, verifyEmail, refreshMe } = useAuth();

  const [name, setName] = useState(user?.name || '');
  const [college, setCollege] = useState(user?.college || '');
  const [bio, setBio] = useState(user?.bio || '');

  const [catalog, setCatalog] = useState([]);
  const [mySkills, setMySkills] = useState([]);
  const [selectedSkillId, setSelectedSkillId] = useState('');
  const [selectedType, setSelectedType] = useState('teach');
  const [selectedLevel, setSelectedLevel] = useState('Intermediate');

  const [savingProfile, setSavingProfile] = useState(false);
  const [savingSkills, setSavingSkills] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setName(user?.name || '');
    setCollege(user?.college || '');
    setBio(user?.bio || '');
  }, [user]);

  useEffect(() => {
    setMySkills(
      (skills || []).map((s) => ({
        skill_id: s.skill_id,
        name: s.name,
        category: s.category,
        type: s.type,
        level: s.level,
      }))
    );
  }, [skills]);

  useEffect(() => {
    apiFetch('/api/skills').then((data) => {
      setCatalog(data.skills || []);
      if (data.skills?.length) {
        setSelectedSkillId(String(data.skills[0].id));
      }
    });
  }, []);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    setError('');
    setMessage('');
    try {
      await apiFetch('/api/users/me', {
        method: 'PUT',
        body: JSON.stringify({ name, college, bio }),
      });
      await refreshMe();
      setMessage('Profile updated and trust score recalculated!');
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingProfile(false);
    }
  };

  const addSkill = () => {
    const skillObj = catalog.find((s) => String(s.id) === String(selectedSkillId));
    if (!skillObj) return;
    if (mySkills.some((s) => s.skill_id === skillObj.id && s.type === selectedType)) {
      return;
    }
    setMySkills([
      ...mySkills,
      {
        skill_id: skillObj.id,
        name: skillObj.name,
        category: skillObj.category,
        type: selectedType,
        level: selectedLevel,
      },
    ]);
  };

  const removeSkill = (skillId, type) => {
    setMySkills(mySkills.filter((s) => !(s.skill_id === skillId && s.type === type)));
  };

  const handleSaveSkills = async () => {
    setSavingSkills(true);
    setError('');
    setMessage('');
    try {
      await apiFetch('/api/users/me/skills', {
        method: 'PUT',
        body: JSON.stringify({
          skills: mySkills.map((s) => ({
            skill_id: s.skill_id,
            type: s.type,
            level: s.level,
          })),
        }),
      });
      await refreshMe();
      setMessage('Skills saved and trust level updated!');
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingSkills(false);
    }
  };

  const teachList = mySkills.filter((s) => s.type === 'teach');
  const learnList = mySkills.filter((s) => s.type === 'learn');

  return (
    <div className="container stack">
      <div className="page-header row-between">
        <div>
          <h1>My Profile</h1>
          <div className="muted">{user.email}</div>
        </div>
        <div className="row">
          <TrustBadge level={user.trust_level} score={user.trust_score} />
          {!user.email_verified && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={async () => {
                await verifyEmail();
                setMessage('Email verified!');
              }}
            >
              Verify my email
            </button>
          )}
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      <div className="grid grid-2">
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Basic Details</h3>
          <form onSubmit={handleSaveProfile} className="stack">
            <div className="form-group">
              <label htmlFor="prof-name">Name</label>
              <input
                id="prof-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="prof-college">College</label>
              <input
                id="prof-college"
                value={college}
                onChange={(e) => setCollege(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="prof-bio">Bio (required for Trust Level 1)</label>
              <textarea
                id="prof-bio"
                rows={4}
                placeholder="Tell fellow students what you study and how you like to learn or teach..."
                value={bio}
                onChange={(e) => setBio(e.target.value)}
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={savingProfile}>
              {savingProfile ? 'Saving...' : 'Save Profile'}
            </button>
          </form>
        </div>

        <div className="card stack">
          <h3 style={{ margin: 0 }}>Skills I Teach &amp; Want to Learn</h3>
          <p className="muted" style={{ margin: 0 }}>
            Add at least 1 teach skill and 1 learn skill to reach Level 1 and unlock matching.
          </p>

          <div className="grid grid-3" style={{ gap: '0.5rem' }}>
            <select value={selectedSkillId} onChange={(e) => setSelectedSkillId(e.target.value)}>
              {catalog.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.category})
                </option>
              ))}
            </select>
            <select value={selectedType} onChange={(e) => setSelectedType(e.target.value)}>
              <option value="teach">I Can Teach</option>
              <option value="learn">I Want to Learn</option>
            </select>
            <select value={selectedLevel} onChange={(e) => setSelectedLevel(e.target.value)}>
              <option value="Beginner">Beginner</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Advanced">Advanced</option>
            </select>
          </div>

          <button type="button" className="btn btn-secondary" onClick={addSkill}>
            + Add Skill
          </button>

          <div>
            <strong>Skills I Can Teach ({teachList.length})</strong>
            <div className="row" style={{ marginTop: '0.4rem' }}>
              {teachList.length === 0 ? (
                <span className="muted">None added yet</span>
              ) : (
                teachList.map((s) => (
                  <span key={`teach-${s.skill_id}`} className="chip chip-teach">
                    {s.name} · {s.level}
                    <button
                      type="button"
                      onClick={() => removeSkill(s.skill_id, 'teach')}
                      style={{
                        border: 'none',
                        background: 'transparent',
                        cursor: 'pointer',
                        fontWeight: 700,
                      }}
                      aria-label={`Remove ${s.name}`}
                    >
                      ×
                    </button>
                  </span>
                ))
              )}
            </div>
          </div>

          <div>
            <strong>Skills I Want to Learn ({learnList.length})</strong>
            <div className="row" style={{ marginTop: '0.4rem' }}>
              {learnList.length === 0 ? (
                <span className="muted">None added yet</span>
              ) : (
                learnList.map((s) => (
                  <span key={`learn-${s.skill_id}`} className="chip chip-learn">
                    {s.name} · {s.level}
                    <button
                      type="button"
                      onClick={() => removeSkill(s.skill_id, 'learn')}
                      style={{
                        border: 'none',
                        background: 'transparent',
                        cursor: 'pointer',
                        fontWeight: 700,
                      }}
                      aria-label={`Remove ${s.name}`}
                    >
                      ×
                    </button>
                  </span>
                ))
              )}
            </div>
          </div>

          <button
            type="button"
            className="btn btn-primary"
            onClick={handleSaveSkills}
            disabled={savingSkills}
          >
            {savingSkills ? 'Saving Skills...' : 'Save Skills'}
          </button>
        </div>
      </div>
    </div>
  );
}
