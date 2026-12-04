// These documents are shown only inside the authenticated Settings area.
// Keep the descriptions tied to behavior implemented by the current Finote build.
export const legalLastUpdated = "December 4, 2026";

export const terms = [
    {
        title: "What Finote provides",
        paragraphs: [
            "Finote is a study workspace for creating and organizing notebooks and rich-text notes, importing supported documents, and turning selected notes into study activities. Current tools include flashcards, mock exams, Recall Rush, Matching Type, Focus Sessions, Finnie, schedules and events, reminders, and learning-progress views.",
            "Features can change as Finote is maintained. Some generated or imported content may require review before you rely on it for study or other decisions.",
        ],
    },
    {
        title: "Your account",
        paragraphs: [
            "You need an account to use the private workspace. Registration uses email verification, and you are responsible for keeping your password and active sessions secure. Keep your account information accurate and do not share access in a way that exposes your data or another person’s data.",
            "You can manage your profile, email, password, active sessions, notification preferences, and appearance from Settings. Finote may require a profile to be completed before the workspace can be used.",
        ],
    },
    {
        title: "Your content and AI-assisted features",
        paragraphs: [
            "You keep responsibility for the notes, files, profile information, schedules, feedback, and other content you add to Finote. Only upload or enter content that you have the right to use and that is appropriate for the service.",
            "Finnie and the study-material generators can use the notes you select, or relevant notes in your account, to produce explanations, glossary entries, flashcards, mock exams, and study suggestions. AI output can be incomplete or inaccurate; review it before using it. Finnie is a study aid, not a substitute for a teacher, professional advice, or your own judgment.",
        ],
    },
    {
        title: "Acceptable use",
        paragraphs: [
            "Use Finote lawfully and for its intended study and productivity purposes. Do not attempt unauthorized access, bypass account or administrator controls, interfere with the service, upload malicious code, abuse automated or AI features, infringe another person’s rights, or use Finote to harm another person.",
        ],
    },
    {
        title: "Availability, deletion, and exports",
        paragraphs: [
            "Finote may be changed, limited, interrupted, or unavailable while it is maintained or improved. Keep your own copies of information you need. The Data and privacy section lets you export available account, note, notebook, login-history, and learning-progress data, and lets you permanently delete your account after confirmation.",
            "Deleting an account removes the account and associated Finote data described in the deletion flow, including notes, notebooks, study materials, schedules, progress, conversations, notifications, feedback, sessions, and login history. Account deletion cannot be undone.",
        ],
    },
    {
        title: "Third-party services",
        paragraphs: [
            "Finote relies on configured service providers for parts of authentication email, database hosting, profile-picture storage, AI generation, public-source lookup, address lookup, and approximate login-location lookup. Their services may have separate terms and privacy notices. Finote does not promise that a third-party service will always be available.",
        ],
    },
    {
        title: "Feedback and changes to these terms",
        paragraphs: [
            "Use the in-app Feedback form to report a problem or suggest an improvement. Finote may update these terms when features, data practices, or legal requirements change. The current version is available in Settings > Data and privacy and Settings > Legal.",
        ],
    },
];

export const privacySections = [
    {
        title: "Information you provide",
        paragraphs: [
            "Finote stores the account information you submit, including your email address, email-verification and password-recovery state, password-derived hashes, and profile details such as your name, profile type, date of birth, gender, phone number, address, education or professional information, and profile picture when you choose to provide them.",
            "The workspace can store notebooks, notes and imported note files, generated flashcards and mock exams, study attempts and progress, schedules, upcoming events, reminders, Finnie conversations, notification preferences, and feedback you send to the Finote team.",
        ],
    },
    {
        title: "Information collected automatically",
        paragraphs: [
            "When you sign in, Finote records account and session security information such as the server-observed IP address, browser, operating system, device type, approximate IP-based location, login and logout times, session status, and session-expiration information. Finote does not request precise GPS location from your browser.",
            "Login history is retained for up to 365 days and is available to you in the account security area. Authorized administrators may access login-activity records for account-security and support purposes.",
        ],
    },
    {
        title: "How Finote uses information",
        paragraphs: [
            "Finote uses information to authenticate accounts, provide the workspace, save and retrieve your content, generate study materials, show progress, send configured reminders and account emails, respond to feedback, maintain sessions, prevent misuse, and troubleshoot or improve the service.",
            "Finnie receives the note context needed for a request. General-information questions may use public Wikipedia lookup through the server; private account details and unrelated account activity are not supplied to that lookup. Note content and AI prompts may be processed by the configured server-side AI provider to answer or generate the requested result.",
        ],
    },
    {
        title: "When information is shared",
        paragraphs: [
            "Finote shares information with service providers only as needed to operate requested features. Depending on configuration and use, these may include MongoDB for application data, Cloudinary for profile pictures, an email provider for verification, password-reset, feedback, and reminder messages, GroqCloud for Finnie and AI study generation, Wikipedia for general-information lookup, Nominatim for address searches, and IPinfo or the server’s local geolocation database for approximate IP location.",
            "Finote does not sell your personal information. Information may also be disclosed when reasonably necessary to protect the service, enforce these terms, comply with law, or respond to a valid legal process.",
        ],
    },
    {
        title: "Storage and security",
        paragraphs: [
            "Account and workspace data are stored through the Finote server and its configured database services. Finote uses password and one-time-code hashing, HTTP-only refresh-session cookies, in-memory access tokens, session rotation, access controls, and rate limits as part of its current account-security design.",
            "No online service is completely risk-free. Protect your password, review active sessions, sign out sessions you do not recognize, and avoid placing highly sensitive information in notes or AI prompts unless you are comfortable with the service providers required for that feature.",
        ],
    },
    {
        title: "Your controls",
        paragraphs: [
            "From Settings, you can update profile information, change your email or password, manage sessions and notifications, delete notes and study materials, rename or delete Finnie conversations, export available data, and permanently delete your account. You can also use the in-app Feedback form to ask about a data issue or report a privacy concern.",
            "Account deletion requires your password and an exact confirmation. It removes the Finote account data covered by the deletion flow, including login history and associated workspace records. Profile-picture cleanup is also requested from the configured media provider when applicable.",
        ],
    },
    {
        title: "Policy updates",
        paragraphs: [
            "This policy describes the current Finote features and data flows. It may be updated when the application, providers, or applicable requirements change. The effective version is kept inside the authenticated Settings area so it can be reviewed alongside the controls it describes.",
        ],
    },
];
