# TeamUp Matching & Recommendation Explainer (`MATCHING.md`)

## 1. Architecture: Pre-Filter in MongoDB -> Score in Memory -> Cache
Running scoring math inside MongoDB aggregation pipelines for every swipe request is expensive and hard to maintain. Instead, TeamUp uses a 3-stage pipeline in `server/src/services/deck.service.js`:
1. **MongoDB Pre-Filter (Index-Backed)**: Filters event participants, excludes self, already-swiped targets (respecting 7-day PASS cooldown), bidirectional blocks, banned accounts, and members already inside FULL/LOCKED teams. Fetches at most **500 candidates** with strict field projection.
2. **In-Memory Compatibility Scoring (`score.js`)**: Pure functions `scorePair(viewer, candidate)` and `scoreTeam(team, captain, builder)` compute the 0–100 score and human-readable `"Why?"` reasons array.
3. **Re-Ranking & 10-Minute Cache**: Applies staleness down-ranking (>3 impressions without action), schedule-mismatch down-ranking, recent-activity boost (<24h), and role-affinity feedback boost (`LEARN-1`), caches top 50 cards in `node-cache` for 600s, and invalidates immediately upon profile edit, swipe, block, or team update.

---

## 2. Scoring Formula & Weights (0–100)

| Component | Weight | Formula |
|---|---:|---|
| **Complementarity** | **40** | `avg(covered(A.needs, B.roles), covered(B.needs, A.roles))` (or `openRoles` coverage for team cards) |
| **Interests** | **20** | `|A.interests ∩ B.interests| / |A.interests ∪ B.interests|` (Jaccard similarity) |
| **Availability** | **20** | `|A.slots ∩ B.slots| / |A.slots ∪ B.slots|` (0 overlap also down-ranks by -5) |
| **Experience Balance** | **10** | `1 - |A.level - B.level| / 4` |
| **Proximity** | **10** | `1.0` if same college, `0.6` if same city, `0.3` remote |

### Re-Ranking & Simple Feedback Learning (`LEARN-1`)
- **Impressions Penalty**: If a card was shown `> 3` times without action, apply `-min(12, (count - 3) * 3)`.
- **Recency Boost**: Active within last 24h adds `+2`.
- **Feedback Learning (`roleAffinity`)**: Each `LIKE` increments `viewer.roleAffinity[role]` by 1 (`SUPER` by 2). When `roleAffinity[role] >= 2`, candidates carrying that role receive `min(6, round(count * 1.5))` boost and a `"Boosted: matches your recent likes for <ROLE>"` badge.

---

## 3. Worked Examples from Seed Data

### Example 1: Aman Verma -> Sara Khan (`GLA HackFest 2026`)
- **Aman (`aman_v`)**: Role `FRONTEND`, Needs `[BACKEND, DESIGN]`, Interests `[AI, EdTech]`, Availability `[WEEKDAY_EVE, WEEKEND_DAY]`, Level `2`, College `GLA University`.
- **Sara (`sara_k`)**: Roles `[BACKEND, ML]`, Needs `[FRONTEND]`, Interests `[AI, HealthTech]`, Availability `[WEEKDAY_EVE]`, Level `3`, College `GLA University`.
- **Calculation**:
  - Complementarity: Aman needs `{BACKEND, DESIGN}`, Sara covers `BACKEND` (`1/2 = 0.5`). Sara needs `{FRONTEND}`, Aman covers `FRONTEND` (`1/1 = 1.0`). Avg = `0.75` -> `40 * 0.75 = 30.0`
  - Interests: `|{AI}| / |{AI, EdTech, HealthTech}| = 1/3` -> `20 * 0.3333 = 6.7`
  - Availability: `|{WEEKDAY_EVE}| / |{WEEKDAY_EVE, WEEKEND_DAY}| = 1/2` -> `20 * 0.5 = 10.0`
  - Experience: `1 - |2 - 3| / 4 = 0.75` -> `10 * 0.75 = 7.5`
  - Proximity: Same college (`GLA University`) = `1.0` -> `10 * 1.0 = 10.0`
  - **Total**: `30.0 + 6.7 + 10.0 + 7.5 + 10.0 = 64.2 -> 64`
  - **Why?**: `"Covers your BACKEND need · You cover their FRONTEND need · Both into AI · Weekday Evenings overlap · Same college"`

### Example 2: Aman Verma -> Nidhi Patel (`GLA HackFest 2026`)
- **Nidhi (`nidhi_ux`)**: Roles `[DESIGN, PITCH/PM]`, Needs `[FRONTEND, BACKEND]`, Interests `[AI, EdTech, HealthTech]`, Availability `[WEEKDAY_EVE, WEEKEND_DAY]`, Level `2`, College `GLA University`.
- **Calculation**:
  - Complementarity: Aman's `[BACKEND, DESIGN]` covered `1/2 = 0.5`; Nidhi's `[FRONTEND, BACKEND]` covered `1/2 = 0.5`. Avg = `0.5` -> `40 * 0.5 = 20.0`
  - Interests: `|{AI, EdTech}| / |{AI, EdTech, HealthTech}| = 2/3` -> `20 * 0.6667 = 13.3`
  - Availability: Exact slot overlap `2/2 = 1.0` -> `20 * 1.0 = 20.0`
  - Experience: `1 - |2 - 2| / 4 = 1.0` -> `10 * 1.0 = 10.0`
  - Proximity: Same college = `1.0` -> `10.0`
  - **Total**: `20.0 + 13.3 + 20.0 + 10.0 + 10.0 = 73.3 -> 73`

### Example 3: Recruiting Team Card `CodeStorm` -> Nidhi Patel
- **CodeStorm**: `openRoles = ['DESIGN', 'ML']`, Captain at `GLA University`, Interests `[AI, EdTech]`, Availability `[WEEKDAY_EVE]`, Level `2`.
- **Calculation (`scoreTeam`)**:
  - Complementarity: Nidhi's roles `[DESIGN, PITCH/PM]` cover 1 of 2 open roles (`0.5`) -> `40 * 0.5 = 20.0`
  - Other components vs captain -> Interests `13.3`, Availability `10.0`, Experience `10.0`, Proximity `10.0`
  - **Total**: `63` with reason `"You fill their open DESIGN role"`
