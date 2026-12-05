# Finote Developer Documentation

Finote is a student study workspace that combines note-taking, class scheduling, flashcards, mock exams, and learning-progress views. The application is a React single-page application backed by an Express API and MongoDB.

> [!IMPORTANT]
> The repository is still under development. Authentication uses the Express API, MongoDB accounts, in-memory access tokens, and rotating refresh-token cookies. Notes, schedules, and study materials are still stored in browser `localStorage` unless a feature explicitly uses an API.

## Project Overview

Finote helps students organize and review study material through the following features:

- Rich-text note creation, editing, search, undo/redo, formatting, and deletion
- Flashcard generation from selected notes
- Timed Recall Rush challenges with lives and saved attempt history
- Mock-exam generation from note sections
- Multiple mock-exam question formats
- Matching Type practice generated from saved flashcard decks
- Weekly class schedules with recurring classes and overlap prevention
- Workspace search across pages and study tools
- Learning-progress dashboards with sample assessment data
- Account and settings interfaces
- In-app Terms of Service and Privacy Policy review from Settings
- Light and dark themes

Most visual and study features run entirely in the browser. Authentication and profile data use MongoDB through the API. Configure secrets, email delivery, and the production cookie settings before deployment.

## Tech Stack

### Frontend

| Technology | Purpose |
| --- | --- |
| React 19 | Component-based user interface |
| Vite 8 | Development server and production builds |
| React Router 7 | Public and private route management |
| Tailwind CSS 4 | Styling and responsive layout |
| Lucide React | Interface icons |
| Motion | Interface animations |
| `styled-components` | Available styling dependency |

The rich-text editor UI uses browser content editing in `NotesPage.jsx`; Editor.js and Vaadin rich-text packages are also included as dependencies.

### Backend

| Technology | Purpose |
| --- | --- |
| Node.js | JavaScript server runtime |
| Express 5 | HTTP API framework |
| Mongoose 9 | MongoDB schema and data access |
| MongoDB | Account and session persistence |
| CORS | Cross-origin browser access |
| dotenv | Environment variable loading |
| Nodemon | Backend development process |

### Document imports

The notes importer converts PDF, DOCX, and PPTX files to sanitized editable HTML. TXT imports remain supported. Original uploads are retained on the note for download and visual reference. Parsing runs in a memory-limited worker with an 8 MB upload cap, ZIP decompression limits, a conversion timeout, and a per-user import rate limit. Generated HTML is allowlist-sanitized before preview and persistence; embedded images are subject to a strict aggregate size cap.

Legacy DOC and PPT files require LibreOffice (`soffice`) on the server. Set `LIBREOFFICE_PATH` when the executable is not on `PATH`. Conversion runs headlessly in a temporary profile with a timeout and temporary-file cleanup. Without LibreOffice, the importer asks users to save the file as DOCX or PPTX.

PDF import recovers document structure where possible, including reading order, columns, headings, lists, and tables; it is not pixel-perfect. Scanned PDFs without selectable text are rejected with an OCR notice because OCR is not enabled. PowerPoint slides are represented as separate flowing sections; animations, transitions, and absolute canvas layout are not retained. Unsupported or oversized embedded images and other parser limitations are reported as import warnings. No CDN resources are fetched during parsing.

### AI study tools

Finnie is the general-purpose AI assistant in Finote. It knows Finote's study tools, can use the student's saved notes, and searches public Wikipedia articles for relevant external information on general questions. Public-source links are included in answers; personal, note-specific, and Finote-specific prompts are not sent to that lookup. Finnie uses GroqCloud's OpenAI-compatible Chat Completions API through the shared server-side `GroqClient`. The API key is never sent to the browser. Requests retry transient rate-limit and upstream errors once against the same configured model; there is no model or provider fallback. The default model is `openai/gpt-oss-20b`; the server restricts model configuration to the GPT-OSS Free Plan models `openai/gpt-oss-20b` and `openai/gpt-oss-120b`.

### Authentication

`client/src/auth/AuthContext.jsx` restores sessions from an HTTP-only refresh cookie and keeps access tokens in memory. `RouteGuards.jsx` protects workspace routes and redirects signed-in users away from public pages. The auth modal calls `/api/auth` for registration, email verification, login, code resend, and password recovery. After verification, users sign in and complete their profile through `/api/users/complete-profile` before entering the workspace.

The API stores password and one-time-code hashes, expires verification and reset codes, rotates refresh tokens, revokes sessions on password reset, and rate-limits sensitive auth requests. Access tokens expire after 15 days and cannot outlive their refresh session. Refresh sessions last 15 days by default, or 30 days when “Remember me” is selected. Concurrent API requests share a refresh in each tab, and browser tabs serialize refreshes with Web Locks; browsers without Web Locks cannot coordinate between tabs, while server replay detection remains enabled. A temporary startup API/network failure displays a retryable error instead of being treated as a confirmed sign-out.

Successful logins also create a `LoginHistory` record linked to the refresh session. The backend uses `ua-parser-js` to identify browser, operating system, and device details. The record includes a name/email snapshot, server-detected IP address, approximate IP-based location, and login/logout timestamps. Precise browser GPS is not requested. Records are automatically retained for 365 days using a MongoDB TTL index. Configure `TRUST_PROXY_HOPS` to the exact number of trusted reverse proxies in front of the API (leave it unset when requests connect directly); never trust client-supplied forwarding headers from an untrusted proxy. `IPINFO_TOKEN` is optional: when configured, the server uses IPinfo for approximate geolocation with a 1.5-second timeout and falls back to the installed local `geoip-lite` database. The token must only be stored in `server/.env`.

The admin page is `/admin/login-activity`. Admin-only list access is available at `GET /api/login-history/admin`; `GET /api/login-history` returns the signed-in user's history (or all history to an admin), and `GET /api/login-history/:userId` returns the requested user's history only to that user or an admin. List endpoints accept `page`, `limit` (maximum 100), `sort` (`asc` or `desc`), `search`, `from`, `to`, `browser`, `operatingSystem`, `device`, `country`, `city`, and `status` filters. Login/logout remain part of the existing `/api/auth/login` and `/api/auth/logout` flow.

The authenticated `/api/users/export` response includes the account owner's login history, and account deletion removes those records along with the other account data.

Users default to the `user` role. To grant administrator access, update a trusted account directly in MongoDB after verifying its identity, for example:

```js
db.users.updateOne(
  { email: "admin@example.com" },
  { $set: { role: "admin" } }
)
```

Role changes take effect on the next authenticated request; have the account sign in again to refresh the dashboard profile. Do not expose a public role-editing endpoint.

Set the following values in `server/.env`: `MONGODB_URI`, `CODE_PEPPER`, `JWT_ACCESS_SECRET`, `EMAIL_USER`, `EMAIL_PASS`, `GROQ_API_KEY`, and `GROQ_BASE_URL` (normally `https://api.groq.com/openai/v1`). Public contact messages are delivered to `CONTACT_EMAIL` when set, or to `EMAIL_USER` otherwise. `GROQ_MODEL` defaults to `openai/gpt-oss-20b`. Profile picture uploads also require `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`. Optional cookie/session settings include `COOKIE_NAME`, `COOKIE_SECURE`, `COOKIE_SAME_SITE`, `REFRESH_TOKEN_DAYS` (15 by default), and `REMEMBER_ME_DAYS` (30 by default). Login monitoring can use optional `IPINFO_TOKEN` and `TRUST_PROXY_HOPS` settings. Set `CLIENT_URL` to the exact deployed frontend origin. For local Vite development, the `/api` proxy targets `http://localhost:5000`; override it with `VITE_API_PROXY` if needed. Set `VITE_API_URL` in the frontend when the deployed API is hosted on a different origin.

When the frontend and API are cross-site, serve both over HTTPS and set `COOKIE_SAME_SITE=none` and `COOKIE_SECURE=true`. Credentialed CORS must allow the exact frontend origin through `CLIENT_URL` (scheme, hostname, and port). Set `VITE_API_URL` to the API origin for the frontend build. Browsers may block third-party cookies even with these settings, so same-site frontend/API hosting is more reliable.

Address lookup uses explicit searches against the public Nominatim service, with attribution, in-process caching, and a one-request-per-second queue. Run this API as a single instance to respect the [Nominatim usage policy](https://operations.osmfoundation.org/policies/nominatim/); use a managed or self-hosted geocoder before scaling to multiple instances.

### Deployment

- Vercel is the intended deployment platform.
- The frontend is a Vite application.
- The backend must be deployed as a serverless-compatible Express entry point or as a separately hosted Node.js API.


## Prerequisites

Install the following before starting development:

- Node.js 18 or newer
- npm
- Git
- A MongoDB Atlas cluster or another MongoDB deployment
- A modern browser
- A Vercel account for production deployment

## How It Works

### Application Flow

```text
Browser
  |
  | React routes and component state
  v
Vite/React frontend
  |
  | /api requests for authentication and account data
  v
Express API
  |
  | Mongoose
  v
MongoDB
```

Authentication endpoints are mounted under `/api/auth` (`register`, `verify-email`, `resend-verification`, `login`, `refresh`, `logout`, `forgot-password`, `verify-reset-code`, and `reset-password`). Authenticated account endpoints are mounted under `/api/users` (`me`, `complete-profile`, `address-search`, and `profile-picture`).

### Theme

`DarkModeContext` checks the saved `darkMode` value first, then the operating-system preference. It updates the document color scheme and persists future changes.
