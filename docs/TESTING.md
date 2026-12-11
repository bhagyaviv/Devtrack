# DevTrack Testing & Verification Report

This document records the automated and end-to-end test cases for DevTrack, along with the commands to run them and actual observed results.

---

## 1. Commands to Run Tests & Checks

From the repository root (`d:\frigg`):

```bash
# Run backend automated tests (Vitest + Supertest + MongoDB Memory Server)
npm test

# Run ESLint across server and client
npm run lint

# Build the React frontend for production
npm run build
```

---

## 2. Automated Backend API Tests (`server/tests/issues.test.js`)

Executed with `npm test` (`vitest run`) using an isolated `mongodb-memory-server` database instance.

The table groups related scenarios; parameterized cases within a row can account for multiple individual Vitest tests. The runner summary is the authoritative total.

| # | Test Case | Expected Result | Actual Observed Result | Status |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `GET /api/health` | Returns `200`, `status: "ok"`, `database: "connected"` | Returned `200` with `database: "connected"` | **Pass** |
| 2 | `POST /api/issues` — valid payload | Returns `201`, generates `DEV-101`, logs `'created'` activity | Returned `201` with `DEV-101` and 1 activity record | **Pass** |
| 3 | `POST /api/issues` — concurrent creation (5 parallel requests) | All 5 succeed (`201`) with unique `DEV-xxx` IDs | All 5 returned `201` with 5 distinct `issueId` values | **Pass** |
| 4 | `POST /api/issues` — missing required fields | Returns `400` with validation error details | Returned `400` with field-level errors | **Pass** |
| 5 | `POST /api/issues` — invalid `priority` and `status` enums | Returns `400` citing `priority` and `status` | Returned `400` with `priority` and `status` errors | **Pass** |
| 6 | `GET /api/issues` — retrieve all issues | Returns `200` with all 3 created issues and pagination metadata | Returned `200`, 3 issues, `total: 3` | **Pass** |
| 7 | `GET /api/issues` — filter by status, priority, category, search | Each query returns only matching issues | All 4 filtered queries returned exact expected subsets | **Pass** |
| 8 | `GET /api/issues?sort=priority` | Sorts `Critical > High > Low` | Returned `['Critical', 'High', 'Low']` | **Pass** |
| 9 | `GET /api/issues/:id` — lookup by `_id` and `issueId` | Returns `200` for both MongoDB `_id` and `DEV-101` | Both lookups returned `200` for the same issue | **Pass** |
| 10 | `GET /api/issues/:id` — invalid & nonexistent IDs | `400` for malformed ID, `404` for nonexistent ObjectId | Returned `400` and `404` respectively | **Pass** |
| 11 | `PUT /api/issues/:id` — edit issue & record activity | Updates fields and logs `priority_changed` & `assignee_changed` | Returned `200` and recorded both activity events | **Pass** |
| 12 | `PUT /api/issues/:id` — unexpected update fields | Rejects `isAdmin` / `issueId` with `400` | Returned `400` with `Unexpected field(s)` message | **Pass** |
| 13 | `PATCH /api/issues/:id/status` — update status & log activity | Updates status to `Resolved` and logs `status_changed` | Returned `200` and logged `Open -> Resolved` | **Pass** |
| 14 | `DELETE /api/issues/:id` — delete issue & activity | Deletes issue and cascades delete to its `Activity` records | Returned `200`; subsequent `GET` returned `404` and 0 activities remained | **Pass** |
| 15 | `GET /api/dashboard/stats` | Computes accurate totals, distributions, and recent issues | Returned exact counts (`totalIssues: 3`, `openIssues: 1`, `inProgressIssues: 1`, `resolvedIssues: 1`, `criticalIssues: 1`) | **Pass** |
| 16 | `POST /api/issues` — title, description, and reporter length boundaries (12 cases) | Accepts each minimum/maximum length and rejects values just outside each boundary | All 12 boundary cases returned the expected `201` or `400` and field-specific errors | **Pass** |
| 17 | `POST /api/issues` — whitespace-only required fields | Rejects blank title, description, and reporter with field errors | Returned `400` with all three field errors | **Pass** |
| 18 | `POST /api/issues` — invalid category | Rejects category outside the allowed enum | Returned `400` with a category error | **Pass** |
| 19 | `POST /api/issues` — omitted optional values | Applies defaults for category, priority, status, and assignee | Returned `201` with `Bug`, `Medium`, `Open`, and `Unassigned` | **Pass** |
| 20 | Model validation — issue ID and counter sequence | Rejects malformed issue IDs, null/negative/fractional counter values; normalizes lowercase valid IDs | Invalid values failed validation; `dev-101` normalized to `DEV-101` | **Pass** |
| 21 | `GET /api/issues` — strict query validation | Rejects invalid filters, unsupported sorts, repeated, non-scalar, and unknown parameters; accepts empty optional filters | Invalid requests returned `400`; empty frontend filters returned the expected successful result | **Pass** |
| 22 | `GET /api/issues` — pagination validation | Rejects malformed, zero, negative, decimal, partial, unsafe, and excessive-offset values; keeps defaults and limit cap | Invalid inputs returned `400`; omitted defaults were page 1/limit 50; limit remained capped at 100 | **Pass** |
| 23 | `GET /api/issues` — deterministic pagination | Uses `_id` tie-breakers for date and priority sorting | Equal-key records appeared in stable order across pages for all supported sorts | **Pass** |
| 24 | `DELETE /api/issues/:id` — concurrent deletion | Returns `404` to the request that finds the issue already deleted and cleans up activity | Parallel delete requests returned one `200` and one `404`; issue and activity records were absent | **Pass** |
| 25 | `GET /api/dashboard/stats` — all-document total | Counts issues with legacy statuses in `totalIssues` while preserving known status breakdown | Total included the `Archived` document; known status counts remained unchanged | **Pass** |
| 26 | Unknown route — safe 404 | Excludes query values from route-not-found message | Returned `404`; supplied query value was not echoed | **Pass** |
| 27 | `PATCH /api/issues/:id/status` — actor attribution and validation | Does not persist caller-supplied identity; rejects invalid or oversized actor input | Forged actor was stored as `System`; object and >80-character actor inputs returned `400` | **Pass** |

**Latest Run Summary (`npm test`):** `1` test file passed, `53` tests passed (`0` failed, `0` skipped) in `6.67s`. This includes the 15-test baseline, 16 Activity 1 additions, 21 Activity 2 additions, and 1 Activity 3 addition.

---

## 3. Linting & Production Build Verification

| Check | Command | Expected Result | Actual Observed Result | Status |
| :--- | :--- | :--- | :--- | :--- |
| Server & Client ESLint | `npm run lint` | Lint completes successfully | Server and client ESLint commands completed successfully (exit code 0) | **Pass** |
| Frontend Production Build | `npm run build` | `vite build` succeeds and emits `client/dist/` | Built `2089` modules into `dist/index.html`, `dist/assets/index-EIs0oL3J.css`, `dist/assets/index-BX_CSdfo.js`; Vite warned that a minified chunk exceeds 500 kB | **Pass** |

---

## 4. End-to-End Verification (Live MongoDB Atlas + Playwright Browser)

The following is a pre-existing verification record. It was not rerun as part of the three Code0 assessment activities documented here, and is not presented as independent verification of those changes.

| # | Workflow | Expected Result | Actual Observed Result | Status |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Live MongoDB Atlas health & seeding | `/api/health` returns `database: "connected"`; `npm run seed` populates 14 issues | `/api/health` returned `database: "connected"`; 14 sample issues seeded | **Pass** |
| 2 | Dashboard overview & live stats | Summary cards, donut chart, bar chart, and recent issues reflect DB | Total Issues = 14 (Open: 6, In Progress: 3, Resolved: 5, Critical: 3); charts rendered cleanly | **Pass** |
| 3 | Search, filters, sorting, and empty state | Search (`OAuth`), status/priority/category filters, priority sort, and empty state work | Filtered results updated dynamically; unmatched query showed empty state with `Clear all filters` | **Pass** |
| 4 | Frontend form validation & issue creation | Empty submit shows field errors; valid submit creates issue in MongoDB Atlas | Validation errors displayed; valid submit created issue and redirected to detail view | **Pass** |
| 5 | Edit, inline status, activity history & refresh persistence | Edits and status updates log activity and persist after page reload | Priority/assignee edits and `Open -> In Progress` status persisted across reload with full timeline | **Pass** |
| 6 | Issue deletion with confirmation dialog | Modal confirms deletion and removes issue from list and DB | Confirmation dialog removed test issue; absent from `/issues` | **Pass** |
| 7 | Dark mode persistence & mobile responsive layout | Dark mode persists across reload; 375px viewport renders without horizontal overflow | Dark mode persisted (`html.dark`); 375px mobile viewport had `0` horizontal overflow; `0` console/page errors | **Pass** |

---

## 5. Known Limitations

- Authentication and RBAC are outside the demonstration scope; this is a single-workspace app without verified user identities.
- Activity attribution uses `System`, not a verified user identity. Issue and activity persistence is non-atomic, so a failed activity write can leave issue state and its history inconsistent.
- Deployments behind a reverse proxy need deployment-specific trusted-proxy configuration, including for accurate rate limiting.
- `recharts` contributes to a Vite minified chunk-size warning above 500 kB during `npm run build`; the production build still succeeds.
