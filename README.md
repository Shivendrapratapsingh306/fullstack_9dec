# TeamUp — PS 10 | Hackathon Teammate Matching

Swipe right on the backend dev your team is missing. TeamUp matches hackathon builders using an explainable 100-point compatibility score (role complementarity, shared interests, schedule overlap, experience balance, and proximity), enforces concurrency-safe mutual matching & atomic team seats, and provides real-time Socket.io chat.

## Team
| Name | Roll No. | GitHub | Primary responsibility |
|------|----------|--------|------------------------|
| Shivendra Pratap Singh | — | [@Shivendrapratapsingh306](https://github.com/Shivendrapratapsingh306) | Full-Stack Architecture, Matching Engine, Real-time Chat, UI/UX |

## Live Links
- Frontend (Local Preview): `http://localhost:5173`
- Backend API (Local Preview): `http://localhost:5000/api/v1`
- Demo Video: _Record 3–5 min walkthrough using Aman → Sara → ChaiOps → Organiser flow_

## Tech Stack
- **Frontend**: React 18 (Vite), Tailwind CSS, Framer Motion (swipe drag physics), TanStack Query, Recharts (supply vs demand chart), Socket.io-client, Canvas Confetti, Lucide React
- **Backend**: Node.js, Express, Socket.io, Mongoose (MongoDB / embedded `mongodb-memory-server` fallback), Zod validation, `node-cache` (10-min deck cache), `bcryptjs`, `jsonwebtoken`, `helmet`, `express-rate-limit`, `multer` + EXIF stripper

## Features
- [x] `AUTH-1` JWT auth (access + refresh tokens), bcrypt hashing, role-based access (Builder / Organiser / Admin), Admin & Organiser seeded
- [x] `PROF-1` / `PROF-2` / `PROF-3` 4-step onboarding wizard, completeness meter (<60% swipe gate), EXIF-stripped photo upload, GitHub repository language skill import
- [x] `EVT-1` Hackathon spaces with team min/max size, themes, deadline lock, per-event role needs
- [x] `DECK-1` / `DECK-2` / `DECK-3` MongoDB pre-filter + 5-component compatibility scoring + "Why?" sheet + filters (role, skill level, availability, type)
- [x] `SWIPE-1` Drag gestures + accessible buttons + keyboard shortcuts (`←`, `→`, `↑`, `I`, `Z`), 1/day PASS undo, Super-like (`P2`)
- [x] `MATCH-1` Idempotent swipes & concurrency-safe mutual match creation via unique `pairKey`
- [x] `CHAT-1` Real-time Socket.io chat with `clientId` dedupe, typing dots, read ticks, unread badges, profile peek, URL shortener scanning
- [x] `TEAM-1` / `TEAM-2` Atomic team seat checks (`$expr: $lt`), 48h invites, join requests, open team cards in deck, leave & captain transfer
- [x] `ORG-1` Organiser command center: KPIs, Recharts role supply vs demand chart, solo builders list, CSV export, real-time announcements
- [x] `SAFE-1` Report/block (closes match & hides user), daily swipe rate limit, profanity filter, links hidden until match
- [x] `LEARN-1` Simple feedback learning boosting roles a user repeatedly likes

## Architecture
```mermaid
flowchart LR
    Client["React + Vite + Framer Motion + Socket.io-client"] -->|REST /api/v1 Bearer JWT| API["Express API + Zod + Helmet + Rate Limit"]
    Client <-->|WebSocket JWT Auth| Socket["Socket.io Realtime (match:new, chat, notify)"]
    API --> Services["Services (score.js, deck.service, swipe.service, team.service)"]
    Services --> Cache["node-cache (10m Deck Cache)"]
    Services --> Mongo[("MongoDB (Unique pairKey, Atomic $expr seats)")]
    Socket --> Mongo
```

## Local Setup
1. `git clone https://github.com/Shivendrapratapsingh306/fullstack_9dec.git && cd fullstack_9dec`
2. `cd server && npm install && cp .env.example .env`
   *(Leave `MONGO_URI` empty and `USE_MEMORY_DB=true` to auto-boot embedded MongoDB, or point `MONGO_URI` at MongoDB Atlas)*
3. `npm run seed && npm run dev`
4. In a new terminal: `cd ../client && npm install && cp .env.example .env && npm run dev`
5. Open `http://localhost:5173`

## Test Credentials
| Role | Email | Password | Notes |
|------|-------|----------|-------|
| Builder (Walkthrough Lead) | `aman@demo.com` | `Builder@123` | FRONTEND dev; Sara already liked him in GLA HackFest 2026 |
| Builder (Top Match) | `sara@demo.com` | `Builder@123` | BACKEND + ML; score 64 with Aman |
| Builder (Designer) | `nidhi@demo.com` | `Builder@123` | Figma 5/5 DESIGN; has pending team invite |
| Organiser (Approved) | `organiser@demo.com` | `Organiser@123` | Owns GLA HackFest 2026 & BuildForBharat AI Sprint |
| Admin | `admin@demo.com` | `Admin@123` | Reports queue, taxonomy, organiser approvals |

## API Documentation
Import [`postman_collection.json`](./postman_collection.json) into Postman or inspect key endpoints under `/api/v1`:
- **Auth**: `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `GET /auth/me`
- **Profile & Skills**: `GET/PUT /profile/me`, `POST /profile/me/photo`, `GET /profile/github-skills/:username`, `GET /users/:username`, `GET /skills`
- **Events & Deck**: `GET/POST /events`, `GET /events/:id`, `POST /events/:id/join`, `GET /events/:id/deck`, `POST /events/:id/swipes`, `POST /swipes/undo`
- **Matches & Chat**: `GET /matches`, `GET /matches/:id`, `GET/POST /matches/:id/messages`
- **Teams**: `POST /teams`, `GET /teams/mine`, `GET/PATCH /teams/:id`, `POST /teams/:id/invites`, `POST /invites/:id/respond`, `POST /teams/:id/requests`, `POST /requests/:id/respond`, `POST /teams/:id/leave`, `POST /teams/:id/transfer-captain`
- **Safety & Notifications**: `POST /reports`, `POST /blocks`, `GET /notifications`, `PATCH /notifications/read-all`
- **Organiser & Admin**: `GET /org/events/:id/stats`, `GET /org/events/:id/export.csv`, `POST /org/events/:id/announcements`, `GET/PATCH /admin/reports`, `GET/PATCH /admin/users/:id`, `GET/POST/PATCH /admin/skills`

### Socket.io Events
| Direction | Event | Payload |
|---|---|---|
| S → C | `match:new` | `{ matchId, user }` |
| Both | `chat:message` | `{ matchId, text, clientId }` |
| Both | `chat:typing` / `chat:read` | `{ matchId, isTyping }` / `{ matchId, upToMessageId }` |
| S → C | `team:invite` / `team:updated` | `{ inviteId, teamId, teamName, role }` / `{ teamId }` |
| S → C | `notify` | `{ type, title, body, link }` |

## Known Limitations
- Embedded `mongodb-memory-server` is enabled by default for zero-dependency local evaluation; configure a persistent MongoDB Atlas `MONGO_URI` in `server/.env` before deploying to Render/Railway.
- Email verification (`AUTH-1` P1) and digest emails (`NOTIF-1` P2) are stubbed as verified in local dev mode (no SMTP server bundled).
