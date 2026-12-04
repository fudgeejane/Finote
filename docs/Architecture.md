# Architecture

## Top-level system overview

Finote is a browser-based React single-page application with an Express API and MongoDB persistence. Authentication, profile data, and selected workspace features use the API. Other UI state and feature data may remain in browser storage; persistence is feature-specific.

```mermaid
flowchart LR
  User[Student or administrator] --> Browser[Browser]
  Browser --> Client[React client]
  Client -->|/api requests| API[Express API]
  API --> Mongo[(MongoDB via Mongoose)]
  API --> Email[Email provider]
  API --> Cloudinary[Cloudinary profile images]
  API --> Groq[Groq-compatible AI API]
  Client --> BrowserStore[Browser localStorage]
```

External integrations are feature- and configuration-dependent. The diagram does not mean every request uses every service.

## Design methodology

The repository does not declare a formal Agile, Waterfall, or other prescribed methodology. Work should follow a small iterative workflow:

1. Confirm the user-facing requirement and affected feature.
2. Trace the existing page, API, model, and shared patterns.
3. Implement the smallest cohesive change.
4. Add focused tests for new or corrected behavior.
5. Run the relevant lint, build, and test commands.
6. Update documentation when system behavior or operating requirements change.

## Design patterns

- **Client:** React component composition, route-level lazy loading, context providers for shared concerns, and feature-focused hooks/utilities.
- **Routing:** React Router public/private route guards; admin routes have an additional role guard.
- **Server:** Express routes/controllers/middleware with Mongoose models; shared operations are placed in services or utilities where the existing feature does so.
- **Persistence:** Mongoose models define MongoDB document structures and indexes. API handlers must enforce ownership and role checks in addition to validating request data.
- **External services:** server-side adapters/configuration keep credentials out of browser code.

Follow local feature conventions rather than adding a second competing abstraction.

## Data flow

1. The browser renders a route and collects user input.
2. Client-side forms validate for usability; server-side validation remains authoritative.
3. API requests are sent to `/api/...`. In local development, Vite proxies these requests to Express.
4. Express applies security and request middleware, then routes requests through authentication/authorization and feature handlers.
5. Handlers validate access and perform operations through Mongoose or configured external services.
6. The API returns a response or explicit error; the client updates its state and provides visible feedback.

For authenticated requests, the client uses an in-memory access token and the refresh flow uses an HTTP-only cookie. Never store raw refresh tokens in client-managed storage.

## System architecture and boundaries

```text
client/
  src/
    auth/          Authentication context and route guards
    components/    Shared UI and feature components
    features/      Feature hooks and domain logic
    layout/        Public and private layouts
    pages/          Route-level screens
    utils/          Shared client helpers

server/
  index.js          Express startup, middleware, API mounts, DB lifecycle
  routes/           HTTP route definitions
  controllers/      Request handling
  middlewares/      Authentication and authorization
  models/           Mongoose schemas and indexes
  services/         Background and domain services
  config/           External-service configuration
```

Local development starts the API on port `5000` and the Vite client on port `5173` by default. `client/vite.config.js` configures the `/api` proxy. Production origins, cookies, CORS, and environment variables must be configured for the deployment; see [Client-Server Connection](../documents/Client-Server-Connection.md) and the root [README](../README.md).

### Persistence boundary

Persistence is mixed by design/current implementation. MongoDB-backed API routes exist for accounts and multiple workspace domains, while some feature state and preferences use `localStorage`. Check the specific page, hook, API route, and model before assuming data is server-backed or synchronized across devices. Do not represent browser-only data as durable account data.

### Availability and background work

The API exposes `/api/health`, retries MongoDB connections, and returns a service-unavailable response for database-dependent API requests while disconnected. Schedule reminders and notification email workers start after a successful database connection.
