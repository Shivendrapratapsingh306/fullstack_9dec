# TeamUp — Technical Specification (PS 10)

## 1. Overview
TeamUp is a hackathon teammate matching platform built with React, Node.js/Express, MongoDB, and Socket.io. Builders create rich skill/availability profiles, join hackathon spaces, swipe through a compatibility-ranked deck of solo builders and recruiting teams, match mutually without race conditions, chat in real time, and form size-bounded teams.

## 2. Roles & Permissions
- **BUILDER**: Complete profile, join hackathons, set per-event needs, swipe (LIKE/PASS/SUPER), undo last PASS (1/day), chat with matches, create/join teams, invite matches (captain), send join requests, report/block users.
- **ORGANISER** (requires Admin approval to create events): Create hackathon spaces (dates, teamMin/max, themes, teamDeadline), view own event KPIs & role supply vs demand chart, export teams CSV, broadcast announcements.
- **ADMIN**: Moderate reports (resolve/dismiss/ban), ban/unban users, manage skills taxonomy, approve/reject organiser accounts.

## 3. API Conventions (`/api/v1`)
- Auth: `Authorization: Bearer <accessToken>`
- Success envelope: `{ success: true, data: <any>, message?: string }`
- Error envelope: `{ success: false, error: { code: string, message: string, details?: any[] } }`
- Pagination query: `?page=1&limit=20&sort=-createdAt&search=...` returning `{ items, page, limit, total, totalPages }`.

## 4. Compatibility Score (0–100)
```
complement   = avg(covered(A.needs, B.roles), covered(B.needs, A.roles)) // 0..1
interests    = |A.interests ∩ B.interests| / |A.interests ∪ B.interests|
availability = |A.slots ∩ B.slots| / |A.slots ∪ B.slots|
experience   = 1 - |A.level - B.level| / 4
proximity    = sameCollege ? 1 : sameCity ? 0.6 : 0.3
rawScore     = 40*complement + 20*interests + 20*availability + 10*experience + 10*proximity
```
- **Re-ranking adjustments**: down-rank 0 availability overlap, penalise profiles shown >3 times without action, slight boost for recent activity (<24h), and feedback learning boost for roles frequently liked by user.
- **Team card scoring**: `complement` = share of `team.openRoles` covered by user's `roles`; remaining factors calculated against team captain.

## 5. Concurrency & Edge Cases
- **Idempotent swipe & exactly-once match**: Unique index `{ eventId, fromUser, targetType, targetId }` on `swipes`; unique `pairKey` (`${eventId}_${minUser}_${maxUser}`) on `matches`. Duplicate key error (`11000`) returns existing match instead of creating duplicates; `match:new` emitted once.
- **Atomic team join**: `findOneAndUpdate({ _id, status: 'OPEN', $expr: { $lt: [{ $size: '$members' }, '$maxSize'] } }, ...)` returns `409 TEAM_FULL` if race or stale invite hits a full team.
- **One team per builder per event**: Enforced via unique index on `{ eventId, userId }` in `teamMemberships` or transactional check + `teams` array validation.
- **Privacy**: Contact links (`github`, `linkedin`, `portfolio`) and `email` stripped unless viewer is the user themselves or has an active non-blocked match.
- **Safety**: Blocked users (either direction) excluded from deck, match list, and chat.
- **Deadlines**: After `event.teamDeadline`, teams lock (`LOCKED`) and swiping for that event is disabled (`409 EVENT_DEADLINE_PASSED`).
