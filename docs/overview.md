# Finote Overview

Finote is a student-focused study workspace that brings class organization, note-taking, active recall, practice assessments, and learning progress into one application. It is delivered as a React single-page application with an Express API and MongoDB-backed account services.

## Core features

### Account and profile management

- User registration, email verification, login, logout, and password recovery
- Protected workspace routes for signed-in users
- Profile completion and profile picture uploads
- “Remember me” sessions, refresh-token rotation, and secure session handling
- Account, notification, and preference settings

### Notes and study materials

- Create, edit, search, format, and delete rich-text notes
- Organize notes in notebooks
- Undo and redo note changes
- Import PDF, DOCX, PPTX, and TXT files into editable notes
- Download and retain original imported files for reference
- Sanitize imported content before preview and storage
- Search across notes and other study content

### AI-powered study support

- Finnie, Finote’s study assistant, for general questions and study guidance
- Use saved notes as context for note-specific assistance
- Public Wikipedia lookups for relevant general-information questions
- Markdown-formatted responses with public-source links when external information is used
- Finnie chat history with conversation management features such as rename and delete

### Flashcards and active recall

- Generate flashcards from selected notes
- Study saved flashcard decks
- Track flashcard study progress
- Review cards through a timed Recall Rush challenge
- Recall Rush lives, results, and saved attempt history
- Practice matching questions generated from flashcard decks

### Mock exams and practice

- Generate mock exams from note sections
- Support multiple question formats
- Take practice exams and review results
- Use practice activity as part of the wider learning-progress view

### Focus sessions

- Start timed, structured study sessions
- Configure study and break durations
- Work with selected notes and study materials in one workspace
- View key concepts and focus insights during or after a session
- Chat with Finnie while studying
- Receive motivational prompts and session guidance

### Class scheduling and reminders

- Create and manage weekly class schedules
- Support recurring classes and upcoming events
- Prevent overlapping schedule entries
- Configure event and class reminders
- Receive notification and email reminder support where configured

### Dashboard and learning progress

- View a central dashboard for study activity and upcoming work
- Track learning activity across study tools
- Review progress summaries and assessment information
- View recent activity, study statistics, and progress-oriented insights

### Experience and support features

- Responsive layouts for the main workspace
- Light and dark themes with saved preferences and system-theme support
- Public landing, contact, Terms of Service, and Privacy Policy pages
- Feedback submission from the application
- Toast notifications, loading states, empty states, and retryable error handling

## System characteristics

- **Frontend:** React, Vite, React Router, Tailwind CSS, and reusable feature components
- **Backend:** Node.js, Express, and Mongoose
- **Database:** MongoDB for account and session persistence
- **File processing:** Server-side document extraction with size, timeout, decompression, and rate limits
- **AI provider:** GroqCloud through a server-side client; API keys are not exposed to the browser
- **Profile media:** Cloudinary support for profile picture uploads
- **Deployment target:** Vercel for the frontend, with the API deployed as a serverless-compatible Express service or a separately hosted Node.js service

## Data and storage notes

Authentication, profile, and session data are handled through the API and MongoDB. Several study experiences, including notes, schedules, and study materials, currently use browser `localStorage` unless a feature explicitly uses an API endpoint. This means browser-local study data should be treated separately from account data when planning backups, synchronization, or deployment changes.

## Typical student workflow

1. Create and verify an account, then complete the profile.
2. Add notes manually or import course documents.
3. Organize material in notebooks and search it when needed.
4. Generate flashcards or mock exams from the material.
5. Use Recall Rush, Matching Type, or a Focus Session for active practice.
6. Review dashboard and progress information to identify areas that need more study.
7. Use the schedule and reminders to plan upcoming classes and study sessions.

