# Schema

## Database overview

The backend uses MongoDB through Mongoose. Schemas are defined in `server/models/`; the model files are the authoritative source for field definitions, defaults, validation, references, and indexes. MongoDB stores documents in collections rather than relational tables.

The model set includes `User`, `Session`, `LoginHistory`, `Notebook`, `Note`, `StudyMaterial`, `Schedule`, `UpcomingEvent`, `EventReminder`, `ScheduleReminder`, `LearningActivity`, `StudyProgress`, `RecallRushProgress`, `NotebookMatchingBatch`, `NotebookMatchingProgress`, `Notification`, `Conversation`, and `Suggestion`. Some user-facing state may still be browser-local and therefore is not represented by these collections.

## Core entities and relationships

```mermaid
erDiagram
  USER ||--o{ SESSION : owns
  USER ||--o{ LOGIN_HISTORY : records
  USER ||--o{ NOTEBOOK : owns
  USER ||--o{ NOTE : owns
  NOTEBOOK ||--o{ NOTE : contains
  USER ||--o{ STUDY_MATERIAL : owns
  NOTEBOOK ||--o{ STUDY_MATERIAL : source
  NOTE ||--o{ STUDY_MATERIAL : referenced_by
  USER ||--o{ SCHEDULE : owns
  USER ||--o{ UPCOMING_EVENT : owns
  UPCOMING_EVENT ||--o{ EVENT_REMINDER : schedules
  USER ||--o{ NOTIFICATION : receives
  USER ||--o{ LEARNING_ACTIVITY : records
```

This is a conceptual view of principal references, not an exhaustive field-level diagram. See individual model schemas for the exact current shape and any additional relationships.

| Entity | Purpose and key relationships |
| --- | --- |
| `User` | Account, role, profile, notification preferences, and focus-session settings |
| `Session` | Refresh-session metadata and hashed refresh-token material; references a user |
| `LoginHistory` | Login/logout activity, device metadata, approximate location, and retention expiry; references a user |
| `Notebook` | User-owned notebook |
| `Note` | User-owned note in a notebook; optional imported-file metadata/data |
| `StudyMaterial` | User-owned flashcard or mock-exam material with source notebook and source-note references |
| `Schedule` | User-owned recurring class schedule |
| `UpcomingEvent` / `EventReminder` | User events and associated reminder information |
| `LearningActivity` / `StudyProgress` / `RecallRushProgress` | Learning and study activity/progress records |
| `Notification` | User notification and delivery/read state |
| Matching models | Matching practice batch and progress data |
| `Conversation` / `Suggestion` | Finnie conversation data and user feedback/suggestion records |

## Validation, keys, and indexes

- Mongoose schemas declare required fields, enums, string limits, defaults, and numeric/date constraints. These validations complement, but do not replace, request-level authorization and validation.
- MongoDB ObjectIds are used for model references unless a schema specifies otherwise.
- Timestamps are enabled for many core records; verify each schema rather than assuming every model has them.
- Unique and query indexes are declared in model files. Examples include unique user email, unique session identifiers, and user-scoped notebook/note lookup indexes.
- Login history and session expiry use TTL indexes; TTL cleanup is asynchronous. API authorization and explicit expiry checks remain necessary.
- Sensitive authentication values are stored as hashes or excluded from normal selection where configured. Do not include secrets or raw tokens in exports or documentation.

## Access control and RLS equivalent

MongoDB does not provide PostgreSQL-style Row Level Security policies in this application. Access control is enforced in the Express API:

- Authentication middleware establishes the caller identity.
- Admin middleware checks privileged routes.
- Feature handlers must scope reads, writes, updates, and deletes to the authenticated user and validate ownership of referenced notebooks, notes, and materials.
- A client-provided user ID is not proof of ownership.
- Keep authorization checks on every relevant operation, including nested resources and bulk operations.

Review the route, controller, and middleware together when changing access rules; schema references alone do not enforce user isolation.

## ERD maintenance

The Mermaid diagram above shows major relationships. Update it when a persistent entity or ownership relationship changes. For exact fields and indexes, link to or inspect the corresponding model file; avoid copying schema details into multiple documents where they can drift.

## Migrations and schema changes

No dedicated migration directory or migration runner is present in the repository at the time of writing. Mongoose schema updates do not automatically constitute a reviewed, reversible database migration.

For a database change:

1. Update the relevant Mongoose model and any affected API/controller logic.
2. Assess existing documents, defaults, indexes, data backfill, and compatibility with deployed code.
3. Provide a deliberate, repeatable migration/backfill plan when existing data must change; do not rely on destructive automatic recreation.
4. Test against representative data and a disposable/test database.
5. Document rollout order, verification, and recovery/rollback steps.
6. Never run destructive production data changes without an approved backup and explicit deployment procedure.
