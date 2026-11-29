# SkillSwap — Peer-to-Peer Skill Exchange for College Students

SkillSwap is a full-stack web application where college students teach skills they know and learn skills they want using **time credits** instead of money, backed by a **Trust Level** system (Levels 0–4) that governs permissions and matching priority.

## Tech Stack
- **Frontend:** React (Vite) + React Router + plain CSS
- **Backend:** Node.js + Express
- **Database:** SQLite (using Node.js built-in `node:sqlite`)
- **Auth:** College email + password with JWT (`jsonwebtoken` + `bcryptjs`)

## Environment Variables
Create `server/.env` (optional; sensible defaults are built in, or copy `server/.env.example`):
```env
PORT=5000
JWT_SECRET=skillswap-dev-secret-change-in-production
DB_PATH=./db/skillswap.db
```

## Setup & Run

1. **Install dependencies** (from the project root):
   ```bash
   npm run install:all
   ```

2. **Seed the database** (creates 12 demo users across Trust Levels 0–4, 21 skills across 7 categories, sessions, reviews, credit transactions, and a sample report):
   ```bash
   npm run seed
   ```
   All seeded demo accounts use the password: `password123`
   - Level 4 Mentor: `arjun@iitb.ac.in`
   - Level 3 Admin & Peer: `maya@stanford.edu`
   - Level 2 Active Learner: `priya@iitd.ac.in`
   - Level 1 Verified Student: `chloe@ucla.edu`
   - Level 0 Unverified: `alex@harvard.edu`

3. **Run the backend and frontend** (in two terminals):
   ```bash
   npm run dev:server
   ```
   ```bash
   npm run dev:client
   ```
   - Frontend: `http://localhost:5173`
   - Backend API: `http://localhost:5000`

## Trust Level System
All thresholds and weights are configured in `server/config/trust.js` and recalculated by `TrustService` (`server/services/TrustService.js`) after every email verification, profile/skill update, completed session, rating, cancellation, no-show, or report resolution.

| Level | Name | Requirements | Permissions |
| --- | --- | --- | --- |
| **0** | Unverified | Just signed up | Browse only. Cannot request sessions. |
| **1** | Verified Student | Email verified + bio + >=1 teach & >=1 learn skill | Request online sessions (max 2 active requests). |
| **2** | Active Learner | 3+ completed sessions & avg rating >= 4.0 | Book in-person meetups (max 5 active requests). |
| **3** | Trusted Peer | 10+ completed sessions, avg rating >= 4.5, 0 open reports | Host group workshops, priority in matching (max 8 active). |
| **4** | Community Mentor | 25+ completed sessions, avg rating >= 4.7, account age >= 6 months | Full mentor status (max 12 active requests). |

- **Score inputs (0–100):** verification (+15), complete profile (+10), completed sessions (recent 30d weighted higher, up to +45), average rating (up to +30), no-shows (-12 each), late cancellations (-6 each), confirmed reports (-25 each).
- **Bidirectional trust:** Trust score and level can go down as well as up.
- **Verified ratings only:** A rating only counts after both participants confirm the session was completed.
