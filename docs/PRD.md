# Product Requirements Document

## Product

**Finote** is a student study workspace for organizing course material, studying it with interactive tools, and keeping track of study activity. Its primary users are students; the account profile also supports professional users.

## Problem and goals

Study materials and planning are often scattered across separate tools. Finote brings notes, review activities, schedules, and progress views into one workspace.

Product goals:

- Help users create, organize, search, import, and review study notes.
- Turn notes into reusable flashcards, matching exercises, and mock exams.
- Support study planning with class schedules, focus sessions, and reminders.
- Give users a private account and a consistent experience across sessions.
- Provide optional study assistance through Finnie, with clear source attribution for public information.

## Project scope

### In scope

- Public landing and contact pages, account registration and recovery, email verification, and profile setup.
- Authenticated workspace pages for notes, flashcards, mock exams, Recall Rush, Matching Type, Finnie, progress, schedules, focus sessions, and settings.
- Notebook and note management, including supported document imports.
- Account, profile, login-session, and notification functionality backed by the API.
- Responsive layouts, light and dark themes, and accessible interaction patterns.

### Out of scope or not guaranteed

- Native iOS or Android applications.
- Offline synchronization or cross-device synchronization for features that only persist in browser storage.
- OCR for scanned PDFs.
- Pixel-perfect conversion of imported documents or preservation of slide animations and layouts.
- A production analytics/telemetry system; success metrics below are proposed product measures, not currently instrumented guarantees.
- A claim that every study feature is AI-generated or requires a network connection.

## MVP

The smallest useful release should let a user:

1. Register, verify an email address, sign in, and complete a profile.
2. Create and organize notes in notebooks, then search and edit them.
3. Generate and use at least one review activity from saved study material.
4. Open the workspace reliably on common desktop and mobile browsers.
5. Recover an account and sign out securely.

The current application goes beyond this baseline with additional study modes, schedules, progress pages, settings, admin login activity, and Finnie. Data persistence varies by feature; see [Architecture](Architecture.md) and [Schema](Schema.md).

## Functional requirements

- Users can register, verify and recover accounts, manage profile information, and sign out.
- Authenticated users can create and manage notebooks, notes, and supported study materials.
- Study workflows preserve their relevant source-note context where supported.
- Users can access study tools, scheduling, focus, progress, settings, and assistant experiences through protected workspace routes.
- Administrative login-history views are restricted to administrators.
- The system reports temporary API/database unavailability instead of treating it as a successful operation.

## Technical requirements

| Area | Current implementation |
| --- | --- |
| Frontend | React 19, Vite 8, React Router 7, Tailwind CSS 4 |
| Backend | Node.js, Express 5, CommonJS server modules |
| Data | MongoDB with Mongoose 9 |
| Authentication | Short-lived in-memory access tokens in the browser and HTTP-only refresh-token cookies |
| Email | Nodemailer and React Email templates |
| File/media services | Multer and Officeparser for imports; Cloudinary for profile images |
| AI | Server-side Groq-compatible Chat Completions client; API key stays on the server |
| Quality | ESLint, Node's built-in test runner, and Playwright configuration |
| Local development | `npm run dev` from the repository root starts API and client processes |

Use the repository's package manifests and README as the source of truth when updating versions or deployment requirements. Required environment variables and deployment settings are described in the root [README](../README.md).

## Success metrics

These are recommended measures for product evaluation. Establish baselines before setting launch targets.

| Metric | Definition |
| --- | --- |
| Activation | Percentage of new accounts that verify email, complete their profile, and create a first note within 7 days |
| Study-tool adoption | Percentage of active users who complete at least one review activity in a 7-day period |
| Return usage | Weekly returning users divided by users active in the preceding week |
| Task completion | Successful completion rate for note creation, import, and study-session flows |
| Reliability | API availability and error rate, reported separately for database-dependent and browser-only experiences |
| Performance | Median and 95th-percentile initial workspace load and key API response time |
| Satisfaction | User feedback rating and categorized feedback trends |

Do not treat these metrics as currently collected unless instrumentation is explicitly added and privacy-reviewed.
