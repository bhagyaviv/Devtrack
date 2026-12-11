# DevTrack Architecture Guide

This document explains how DevTrack works in clear, approachable terms—from the React user interface in the browser to the Express API and MongoDB database on the server.

---

## 1. Why This Architecture Was Chosen

DevTrack uses a **decoupled MERN architecture** (MongoDB, Express.js, React, Node.js):

- **Single language across the stack:** JavaScript is used in both the React frontend and the Node.js/Express backend, reducing context switching.
- **Clear separation of concerns:** The frontend handles presentation, user input, and client-side state, while the backend owns validation, business rules, database persistence, and security controls.
- **Modular backend structure:** Splitting `routes`, `controllers`, `validators`, `models`, and `middleware` makes each file small, focused, and easy to test independently.

---

## 2. How the Frontend Communicates with the Backend

1. In `client/src/services/api.js`, an **Axios** instance is configured with `baseURL` set to `import.meta.env.VITE_API_URL || '/api'`.
2. During local development (`npm run dev`), Vite's proxy in `client/vite.config.js` forwards `/api/*` requests to `http://localhost:5000`, avoiding CORS friction while still supporting explicit `VITE_API_URL` configuration in production.
3. Page components call helper functions in `client/src/services/issueService.js` (e.g., `fetchIssues`, `createIssue`, `updateIssueStatus`).
4. An Axios response interceptor normalizes server and network errors into a consistent `Error` object so pages can display clear toast notifications or retry banners.

---

## 3. How Express Routes and Controllers Work

- **Routes** (`server/routes/*.js`) map HTTP methods and URL paths (such as `GET /api/issues` or `PATCH /api/issues/:id/status`) to controller functions.
- **Middleware** runs before routes in `server/app.js`:
  - `helmet()` sets security HTTP headers.
  - `cors()` restricts browser origins to `CLIENT_URL`.
  - `express-rate-limit` limits `/api` traffic to 300 requests per 15 minutes.
  - `express.json({ limit: '100kb' })` parses JSON bodies while capping payload size.
  - `sanitizeRequest` strips any keys starting with `$` or containing `.` to block MongoDB operator injection.
- **Controllers** (`server/controllers/*.js`) validate input, query MongoDB via Mongoose models, log activity records, and send standardized JSON responses (`{ success: true, data: ... }`).

---

## 4. How MongoDB Stores Issues and How Mongoose Validates Data

DevTrack uses three Mongoose collections:

1. **`issues` (`server/models/Issue.js`):** Stores each issue's unique `issueId` (e.g., `DEV-101`), `title`, `description`, `category`, `priority`, `status`, `reporter`, `assignee`, and automatic `createdAt` / `updatedAt` timestamps.
2. **`activities` (`server/models/Activity.js`):** Stores audit events linked to an issue's `_id` (`created`, `status_changed`, `priority_changed`, `assignee_changed`, `updated`).
3. **`counters` (`server/models/Counter.js`):** Stores a single atomic sequence counter used by `getNextIssueId()`. Using MongoDB's `findOneAndUpdate` with `$inc: { seq: 1 }` guarantees that even if two users submit issues at the exact same millisecond, they receive distinct IDs (`DEV-101`, `DEV-102`).

**Two-layer validation:**
- First, `server/validators/issueValidator.js` whitelists allowed fields, rejects unexpected properties, trims strings, and checks enums (`Bug`, `Feature Request`, `Improvement`, `Task`; `Low`, `Medium`, `High`, `Critical`; `Open`, `In Progress`, `Resolved`).
- Second, Mongoose enforces schema rules (`required`, `minlength`, `maxlength`, `enum`, `unique`) before writing to MongoDB.

---

## 5. How CRUD Operations Work

- **Create (`POST /api/issues`):** Validates payload -> generates atomic `DEV-xxx` ID -> saves `Issue` -> creates `'created'` `Activity` -> returns HTTP `201`.
- **Read (`GET /api/issues`, `GET /api/issues/:id`):** Queries MongoDB with optional filters and pagination, or looks up a single issue by `_id` or `issueId`.
- **Update (`PUT /api/issues/:id`, `PATCH /api/issues/:id/status`):** Validates whitelisted fields -> compares old vs. new `status`, `priority`, and `assignee` -> saves updated `Issue` -> writes corresponding `Activity` records -> returns HTTP `200`.
- **Delete (`DELETE /api/issues/:id`):** Deletes both the `Issue` document and all linked `Activity` documents so no orphaned history remains.

---

## 6. How Dashboard Statistics Are Calculated

`GET /api/dashboard/stats` (`server/controllers/dashboardController.js`) runs three queries in parallel against MongoDB:

1. `Issue.aggregate` grouped by `$status` to count `Open`, `In Progress`, and `Resolved`.
2. `Issue.aggregate` grouped by `$priority` to count `Low`, `Medium`, `High`, and `Critical`.
3. `Issue.find().sort({ createdAt: -1 }).limit(5)` to retrieve the 5 most recently reported issues.

Nothing is hardcoded; every card and chart on the Overview page reflects live database records.

---

## 7. How Search, Filtering, and Sorting Work

`GET /api/issues` builds a MongoDB `filter` object from query parameters:

- `status`, `priority`, and `category` add exact-match filters when provided.
- `search` escapes special regex characters (`server/utils/escapeRegex.js`) and performs a case-insensitive `$or` match across `title`, `description`, `issueId`, `assignee`, and `reporter`.
- `sort=newest` or `sort=oldest` sorts by `createdAt`.
- `sort=priority` uses a MongoDB aggregation pipeline with `$switch` to assign numeric weights (`Critical: 4`, `High: 3`, `Medium: 2`, `Low: 1`) so priorities sort by severity rather than alphabetically.

---

## 8. How Activity History Is Recorded

Whenever an issue is created, edited, or has its status changed:
- The controller compares the existing document values with the incoming updates.
- For each tracked change (`status`, `priority`, `assignee`), an `Activity` document is inserted with `oldValue`, `newValue`, `actor`, and a human-readable `description`.
- `GET /api/issues/:id/activity` returns those records sorted newest-first for the Issue Detail timeline.

---

## 9. How Error Handling Works

Controllers wrap async logic in `try / catch` and pass any thrown error to `next(error)`. `server/middleware/errorHandler.js` inspects the error type:

- `AppError` -> uses its explicit `statusCode` (e.g., `400` for unexpected fields, `404` for missing issue).
- Mongoose `CastError` -> returns `400` for malformed MongoDB IDs.
- Mongoose `ValidationError` -> returns `400` with field-level messages.
- MongoDB `11000` duplicate key -> returns `409`.
- Malformed JSON `SyntaxError` -> returns `400`.
- Unexpected `500` errors -> returns a generic message in production without leaking stack traces or connection strings.

---

## 10. How Automated Testing Works

Backend tests (`server/tests/issues.test.js`) use **Vitest**, **Supertest**, and **mongodb-memory-server**:

- Before tests run, `mongodb-memory-server` spins up an isolated in-memory MongoDB instance.
- Between tests, collections are cleared so every test starts from a clean slate.
- Supertest sends real HTTP requests directly to the Express `app` (`server/app.js`) without needing a separate running server or external database credentials.

---

## 11. End-to-End Walkthrough: Creating an Issue

1. **User clicks "Create Issue"** in the sidebar and fills out the form in `CreateIssuePage.jsx` (`IssueForm.jsx`).
2. **Client-side validation** checks that `title`, `description`, and `reporter` meet length rules before making a network call.
3. **API request:** `issueService.createIssue()` sends `POST /api/issues` with the JSON payload via Axios.
4. **Express middleware:** `helmet`, `cors`, `express.json`, and `sanitizeRequest` process the request.
5. **Controller & validation:** `createIssue` calls `validateCreateIssue(req.body)`, which whitelists fields and validates enums.
6. **ID generation & persistence:** `getNextIssueId()` atomically increments the `Counter` document to produce e.g. `DEV-101`. `Issue.create()` saves the issue in MongoDB, and `Activity.create()` logs the `'created'` event.
7. **Response & UI update:** Express returns HTTP `201` with the saved issue. The React app shows a success toast, navigates to `/issues/:id`, and subsequent visits to Overview (`GET /api/dashboard/stats`) immediately reflect the updated counts and charts.
