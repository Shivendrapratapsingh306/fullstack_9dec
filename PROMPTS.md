# Vibe Coding Prompt Log (`PROMPTS.md`)

1. **Architecture & Spec Extraction (`SPEC.md`)**
   - *Prompt*: "Extract all P0/P1/P2 requirements, roles, collections, API envelopes, scoring math, and edge cases from PS 10 into `SPEC.md` and scaffold `client/` and `server/` with `.env.example`."
   - *Output*: Created `SPEC.md`, workspace `.gitignore`, `server/package.json`, `client/package.json`, and environment templates.

2. **Database Design & Utilities**
   - *Prompt*: "Create Mongoose schemas for User, Skill, Event, Swipe (unique compound index), Match (unique `pairKey`), Message (`clientId` partial unique index), Team, Invite, JoinRequest, Report, Block, Notification, Announcement, plus profile completeness, profanity filter, URL shortener scanner, and JPEG/PNG EXIF stripper."
   - *Output*: Created `server/src/models/*` and `server/src/utils/*`.

3. **Explainable Compatibility Scoring Engine**
   - *Prompt*: "Implement `score.js` with pure `scorePair(viewer, candidate)` and `scoreTeam(team, captain, builder)` functions matching the 40/20/20/10/10 weights, re-ranking adjustments, and `LEARN-1` feedback boost, verified against the Aman -> Sara = 64 example."
   - *Output*: Created `server/src/services/score.js` and `server/tests/score.test.js`.

4. **Pre-Filtered Deck Service & 10-Minute Cache**
   - *Prompt*: "Implement `deck.service.js` to pre-filter participants in MongoDB (exclude swiped, blocked, banned, full teams) with field projection, score up to 500 candidates + open recruiting teams in memory, cache top 50 in `node-cache`, and paginate by cursor."
   - *Output*: Created `server/src/services/deck.service.js`.

5. **Idempotent Swipes & Concurrency-Safe Match Creation**
   - *Prompt*: "Implement `swipe.service.js` with idempotent swipe upserts, daily rate limits, 1/day PASS undo, team join-request creation on TEAM swipes, and atomic Match creation using unique `pairKey` duplicate-key recovery so concurrent right-swipes emit `match:new` once."
   - *Output*: Created `server/src/services/swipe.service.js`.

6. **Atomic Team Lifecycle & Seat Cap**
   - *Prompt*: "Implement `team.service.js` enforcing one team per builder per event, 48h invite expiry, `findOneAndUpdate` `$expr: { $lt: [{ $size: '$members' }, '$maxSize'] }` atomic seat checks (returning `409 TEAM_FULL`), leave/captain transfer, and deadline locking."
   - *Output*: Created `server/src/services/team.service.js`.

7. **Socket.io Real-Time Chat & Deduplication**
   - *Prompt*: "Build `realtime/index.js` and `chat.service.js` with JWT socket auth, match membership verification, `clientId` message dedupe, `chat:typing`, `chat:read` receipts, and notification pushes."
   - *Output*: Created `server/src/realtime/*` and `server/src/services/chat.service.js`.

8. **Auth, Profile, Safety, Organiser & Admin Controllers**
   - *Prompt*: "Implement Zod-validated Express routes under `/api/v1` with helmet, CORS, input sanitization, rate limits, EXIF-stripped photo upload, GitHub language skill suggestions, privacy-gated public profiles, organiser CSV export & announcements, and admin moderation."
   - *Output*: Created `server/src/validators/*`, `server/src/middlewares/*`, `server/src/controllers/*`, and `server/src/routes/*`.

9. **Realistic Unbalanced Crowd Seed & Concurrency Tests**
   - *Prompt*: "Write `scripts/seed.js` seeding 150 builders with unbalanced roles, Aman/Sara/Nidhi walkthrough personas, 2 events, 20 matches with chats, 10 teams in varied states, and 3 reports; write `tests/concurrency.test.js` proving single match creation and `409 TEAM_FULL`."
   - *Output*: Created `server/scripts/seed.js` and `server/tests/concurrency.test.js`.

10. **Playful-Professional React UI & Gesture Swipe Deck**
    - *Prompt*: "Build the React + Tailwind + Framer Motion frontend covering Landing, Auth, 4-step Onboarding wizard with live card preview, Events & Needs, Drag-physics Swipe deck with keyboard shortcuts and Why? bottom sheet, Match celebration overlay, Real-time Socket.io Chat, Team dashboard, Organiser Recharts analytics, and Admin console."
    - *Output*: Created `client/src/pages/*`, `client/src/components/*`, and `client/src/context/*`.
