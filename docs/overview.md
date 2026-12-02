# Finote Overview

Finote is a student-focused study workspace for organizing course notes and turning them into guided study activities. Students can keep notes in notebooks, use Finnie for study support, practice with AI-generated materials, and plan focused study sessions. The application is a React single-page client backed by an Express API and MongoDB.

## Study features

### Notes and notebooks

Notebooks group notes by course or subject. The Notes workspace provides:

- Create, rename, search, edit, and delete notes within a notebook
- A rich-text editor with headings, paragraphs, lists, quotes, code blocks, text formatting and color, highlights, images, tables, and equations
- Undo and redo, keyboard save, and safeguards for unsaved edits when changing notes or leaving the page
- Export notes and import PDF, DOC, DOCX, PPT, PPTX, and TXT documents as editable notes, with a preview before the import is committed
- Finnie Insights that extract a glossary of important terms from a saved note

Notes are the primary source material for the study tools. Generated content is based on the notes selected by the student.

### Focus Session

Focus Session is a timed study workspace organized around a selected notebook and its notes:

- Configure study and break durations; the defaults are 25 minutes of study and 5 minutes of break
- Follow alternating study and break timer phases, with controls to pause, resume, or finish
- Read the selected notebook’s study materials alongside the timer
- Open Finnie Insights for key concepts and study guidance based on the notebook’s saved notes
- Open a Finnie chat in the study workspace for notebook-related questions
- See motivational prompts during a session and receive confirmation before leaving an active session

Finishing a session sends its completion to the learning-activity API. An unfinished session is not presented as a completed activity.

### Finnie

Finnie is Finote’s AI study companion. The main Finnie chat supports general questions as well as questions about saved notes:

- Searches relevant passages from the student’s notes across notebooks to answer note-specific questions
- Identifies the notebook and note used for note-grounded answers
- Can use public Wikipedia sources for relevant general-information questions and link to those sources
- Maintains saved conversations with controls to start a chat, reopen history, rename conversations, and delete them

Finnie does not have general access to private account information. Note context is retrieved for a request as needed; the assistant should not be treated as having access to unrelated account details or activity.

### Flashcards

Flashcard decks are generated from one or more selected notes in a notebook. Students can name a deck and provide optional generation instructions. Generated cards are saved as study material and can be:

- Studied one card at a time by revealing its answer
- Rated while studying to track progress through the deck
- Shuffled or restarted
- Reviewed again as a separate review of missed cards

Decks can be searched by deck or notebook name, sorted, and deleted. Flashcards are designed to cover study-worthy information from the selected notes.

### Mock exams

Mock exams are generated from selected notes in a notebook. When creating an exam, students can choose its title, difficulty, question count, question formats, and optional instructions. Supported formats are:

- Multiple Choice
- True or False
- Identification
- Enumeration
- Problem Solving

Students can work through questions, navigate between questions, and submit an exam. The exam view provides saved attempts, scores, and answer review, including explanations where available. Exams can be retaken, and the exam workspace also offers an action to make flashcards.

### Matching Type

Matching Type turns terms and definitions from a selected note into a matching round:

- Choose a notebook and note; each round uses that note’s content
- Review term-definition pairs in sections, matching each term with its definition to unlock the next section
- See round progress, incorrect matches, number of attempts, and elapsed time
- Review the completed-round result and retry saving if needed
- Revisit saved attempt history for a notebook or note

Only completed rounds are saved to matching history; leaving or restarting an unfinished round discards its progress.

### Recall Rush

Recall Rush is a timed active-recall challenge based on one selected note. Questions are prepared from that note, then presented one at a time:

- Answer each question before its one-minute timer expires; a timeout counts as an incorrect answer
- Start with ten lives; incorrect answers and timeouts reduce the remaining lives
- See whether an answer is correct, along with the expected answer and explanation
- Review the attempt’s accuracy, missed questions, and past attempts for the selected note
- Retry question preparation or retry saving an attempt if a request fails

The challenge displays its passing-score threshold before play. Attempt outcomes, including completion or running out of lives, are available in Recall Rush history.

## Other workspace features

- **Dashboard and progress:** View notebooks, recent completed study activity, and the current streak. Learning Progress includes saved-result progress by subject, Finnie recommendations based on saved study aggregates, an activity heatmap, weekday patterns, performance trends, and chronological study history. Flashcards, Mock Exams, Recall Rush, and Matching Type have tool-specific metrics. Note creation and Focus Sessions are excluded from learning-progress activity, streaks, and statistics.
- **Scheduling:** Manage recurring classes and upcoming events, with configurable reminders and notification support.
- **Accounts and settings:** Register and verify an account, sign in, recover a password, manage profile and preferences, and choose light or dark appearance.
- **General experience:** Responsive workspace layouts, public landing and legal pages, and in-app feedback.

## Technical overview

- **Client:** React, Vite, React Router, and Tailwind CSS
- **API:** Node.js and Express, with authenticated routes for account and study features
- **Persistence:** MongoDB through Mongoose for application data, including notes, notebooks, study materials, conversations, and activity records
- **AI:** Server-side GroqCloud integration for Finnie and AI-generated study materials; provider credentials are kept on the server
- **Document import:** Server-side text extraction for supported document formats, followed by a client preview and explicit confirmation
- **Profile media:** Cloudinary support for profile picture uploads
