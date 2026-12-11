# DevTrack — Bug and Issue Management Platform

DevTrack is a full-stack MERN (MongoDB, Express.js, React, Node.js) bug and issue tracking platform built for engineering teams to report, prioritize, assign, and monitor software issues throughout their lifecycle.

> **Scope Notice:** Authentication and RBAC are outside the initial scope. DevTrack is a single-workspace demonstration application and is not intended for unrestricted public production use without adding authentication and role-based access control. CORS only controls which browser origins may read responses; it is not authentication or API access control.

---

## Problem Statement

Software development teams often struggle to organize, prioritize, and track bugs and technical issues across scattered spreadsheets or chat threads. DevTrack provides a centralized workspace for reporting, triaging, updating, and auditing software issues with real-time metrics.

---

## Features

- **Real-time Dashboard Overview**
  - Summary metric cards: Total Issues, Open, In Progress, Resolved, and Critical Priority.
  - Interactive Donut Chart (status distribution) and Bar Chart (priority distribution) powered by Recharts.
  - Recently reported issues feed calculated directly from MongoDB.
- **Complete Issue Management (CRUD)**
  - Create, view, edit, and delete issues with confirmation dialogs.
  - Atomic, concurrency-safe human-readable issue IDs (`DEV-101`, `DEV-102`, ...).
  - Inline status updates directly from the issue list and detail view.
  - Assignee and reporter tracking.
- **Search, Filtering & Sorting**
  - Debounced search across issue ID, title, description, reporter, and assignee.
  - Filter by status, priority, and category.
  - Sort by newest, oldest, or priority severity (`Critical > High > Medium > Low`).
  - Validated query filters and safe pagination with deterministic ordering.
  - Clear all filters and meaningful empty states.
- **Persistent Activity History**
  - Automatically logs issue creation, status changes, priority changes, and assignee updates in MongoDB.
- **Modern SaaS UI/UX**
  - Collapsible sidebar, responsive desktop/tablet/mobile layouts, and light/dark mode with saved preferences.
  - Loading skeletons, error states with retry, toast notifications, and accessible forms.

---

## Technology Stack

- **Frontend:** React.js (Vite), Tailwind CSS, React Router, Axios, Lucide React, Recharts
- **Backend:** Node.js, Express.js, Helmet, CORS, Express Rate Limit
- **Database:** MongoDB with Mongoose
- **Testing & Quality:** Vitest, Supertest, MongoDB Memory Server, ESLint

---

## Architecture Diagram

```mermaid
flowchart LR
    User["Developer Browser"] --> React["React + Vite Client"]
    React -->|"Axios REST API (/api/*)"| Express["Express.js Server"]
    Express -->|"Helmet / CORS / Rate Limit / Sanitize"| Routes["API Routes & Validators"]
    Routes --> Controllers["Controllers"]
    Controllers -->|"Mongoose ODM"| MongoDB[("MongoDB")]
```

For a beginner-friendly deep dive into how every layer works, see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

## Folder Structure

```text
DevTrack/
├── client/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── layouts/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── utils/
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── eslint.config.js
│   ├── index.html
│   ├── package.json
│   ├── postcss.config.js
│   ├── tailwind.config.js
│   └── vite.config.js
├── server/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── scripts/
│   ├── tests/
│   ├── utils/
│   ├── validators/
│   ├── app.js
│   ├── eslint.config.js
│   ├── package.json
│   ├── server.js
│   └── .env.example
├── docs/
│   ├── screenshots/
│   ├── ARCHITECTURE.md
│   ├── CODE0_USAGE.md
│   └── TESTING.md
├── .gitignore
├── package.json
└── README.md
```

---

## Prerequisites

- **Node.js** v18+ (verified on v22.22.0)
- **npm** v9+
- **MongoDB** (local MongoDB Community Server or MongoDB Atlas cluster)

---

## Installation & Environment Configuration

1. **Install dependencies** for root, server, and client:
   ```bash
   npm install
   npm install --prefix server
   npm install --prefix client
   ```

2. **Configure server environment variables:**
   Copy `server/.env.example` to `server/.env` and set your MongoDB connection string:
   ```env
   PORT=5000
   MONGODB_URI=your_mongodb_connection_string
   CLIENT_URL=http://localhost:5173
   NODE_ENV=development
   ```

3. **Configure client environment variables:**
   Copy `client/.env.example` to `client/.env`:
   ```env
   VITE_API_URL=http://localhost:5000/api
   ```

> **Security Note:** Never commit `.env` files or database credentials. Both `server/.env` and `client/.env` are excluded via `.gitignore`.

---

## MongoDB Setup & Seeding

1. Start your local MongoDB service (or create a free cluster on MongoDB Atlas and whitelist your IP).
2. Set `MONGODB_URI` in `server/.env`.
3. **(Optional)** Seed 14 realistic sample issues into an empty database:
   ```bash
   npm run seed
   ```
   The seed script checks whether issues already exist and skips seeding if the collection is non-empty so it never overwrites your data.

---

## Running the Application

Run both the Express backend and React frontend concurrently from the repository root:

```bash
npm run dev
```

- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:5000/api`

To build the frontend for production:
```bash
npm run build
```

---

## REST API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Health check and MongoDB connection status |
| `GET` | `/api/issues` | List issues (supports `search`, `status`, `priority`, `category`, `sort`, `page`, `limit`) |
| `GET` | `/api/issues/:id` | Get a single issue by MongoDB `_id` or `DEV-xxx` ID |
| `POST` | `/api/issues` | Create a new issue |
| `PUT` | `/api/issues/:id` | Update issue fields (rejects unexpected fields) |
| `PATCH` | `/api/issues/:id/status` | Update issue status and log activity |
| `DELETE` | `/api/issues/:id` | Delete an issue and its activity history |
| `GET` | `/api/issues/:id/activity` | Retrieve persistent activity history for an issue |
| `GET` | `/api/dashboard/stats` | Aggregated counts, status/priority distributions, and recent issues |

---

## Testing & Linting

Run automated backend tests (Vitest + Supertest + isolated in-memory MongoDB; progressed 15 → 31 → 52 → **53 tests**):
```bash
npm test
```

Run ESLint across both server and client:
```bash
npm run lint
```

Latest recorded verification on merged `main` (`61565e0`, Antigravity-assisted audit): all **53 automated tests passed** in `5.93s`, ESLint completed with **0 errors and 0 warnings** across server and client, the production frontend build succeeded in `10.46s` (`2,089` modules; Vite reports a minified bundle chunk above 500 kB), and **6/6 Playwright live E2E workflows** passed (`0` console errors, `0` page errors, `375px` mobile responsiveness verified). See [docs/TESTING.md](docs/TESTING.md) for detailed test cases, provenance, and observed results.

---

## Screenshots

### Workspace Overview (Light Mode)
![Workspace Overview](docs/screenshots/dashboard-overview.png)

### Workspace Overview (Dark Mode)
![Workspace Overview Dark Mode](docs/screenshots/dark-mode.png)

### All Issues & Filtering
![All Issues](docs/screenshots/all-issues.png)

### Create Issue Form
![Create Issue](docs/screenshots/create-issue.png)

### Issue Detail & Activity History
![Issue Detail](docs/screenshots/issue-detail.png)

---

## AI Development Experience & Code0 Usage

Code0 VS Code extension assessment activities and their outcomes are documented in [docs/CODE0_USAGE.md](docs/CODE0_USAGE.md). Activities 1–3 are completed; the remaining planned reviews are pending.

---

## Known Limitations

- Single-workspace demonstration without user authentication or role-based permissions (RBAC).
- Activity actor is recorded as `System` rather than a verified user identity because authentication is outside the current scope.
- Issue and activity persistence is non-atomic; a failed activity write can leave issue data and its history inconsistent.
- Live runtime persistence requires configuring a valid `MONGODB_URI` in `server/.env`.
- Reverse-proxy deployments require deliberate, deployment-specific trusted-proxy configuration so rate limiting uses the correct client address.
- The production build succeeds with a Vite warning for a minified bundle chunk above 500 kB.

## Future Enhancements

- Authentication, RBAC, verified user identity for trustworthy activity attribution, and multi-workspace support.
- Deliberate, deployment-specific trusted reverse-proxy configuration for production deployments.
- Comments and file attachments on issues.
- Real-time updates via WebSockets or Server-Sent Events.
- CSV export and saved filter presets.
