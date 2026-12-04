# Development Rules

## Coding rules

- Follow the existing language and module conventions: the client uses JavaScript/JSX modules; the server currently uses CommonJS.
- Keep changes focused on the requested feature and reuse existing components, hooks, middleware, and helpers.
- Use descriptive names and preserve the repository's file/folder organization.
- Validate untrusted input at the API boundary. Do not rely solely on browser validation or Mongoose validation.
- Make authorization and ownership checks explicit for every protected resource operation.
- Return clear errors and user feedback. Do not hide failures behind success-shaped fallbacks or silent catches.
- Keep credentials and provider secrets in server environment configuration. Never put secrets in frontend variables, source control, logs, or examples.
- Treat imported HTML/files and user-provided content as untrusted; preserve the existing sanitization, size, timeout, and rate-limit protections.
- Respect both light and dark themes, keyboard use, responsive layouts, and reduced-motion preferences when changing UI.
- Avoid unrelated refactors and generated artifacts in feature changes.

## Implementation rules

1. Read the relevant route/page, feature helpers, tests, and existing documentation before editing.
2. Trace persistence and authorization boundaries end to end; clearly distinguish browser-local and server-backed data.
3. Implement the smallest complete change, including directly dependent call sites and user-visible loading/error/success states.
4. Add focused tests for new behavior and for regressions the change could introduce. Use the existing test layout and helpers.
5. Run the smallest relevant checks first, then expand validation if results indicate risk.
6. Update documentation when API behavior, data shape, configuration, or operational procedures change.
7. Review the final diff for unrelated edits, secrets, and accidental changes to generated files.

## Validation commands

Run commands from the repository root unless noted:

| Command | Purpose |
| --- | --- |
| `npm test` | Backend tests using Node's built-in test runner |
| `npm run lint` | Client ESLint checks |
| `npm --prefix client run build` | Client production build |
| `npm --prefix server test` | Same backend test suite, explicit package form |

Run the check most relevant to the change; a documentation-only change does not require a build unless documentation validation is configured.

## Security and operations

- Keep production secrets in the deployment's protected environment configuration.
- Configure `CLIENT_URL` to the exact trusted frontend origin and set cookie security options appropriately for HTTPS and same-site deployment.
- Configure proxy trust only for the actual trusted reverse-proxy hop count.
- Keep sensitive endpoints rate-limited and preserve authentication/session revocation behavior.
- Do not add a public endpoint for changing privileged roles.
- Before deploying database or auth changes, review the operational guidance in the root [README](../README.md) and [Client-Server Connection](../documents/Client-Server-Connection.md).
