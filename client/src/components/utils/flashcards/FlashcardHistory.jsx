import { ChevronRight, History, X } from "lucide-react";
import { useRef, useState } from "react";
import useDialogFocus from "../dialogs/useDialogFocus";

function getSessionIndices(session) {
    if (Array.isArray(session.indices)) return session.indices;
    return Array.isArray(session.cardResults)
        ? session.cardResults.map((result) => result.cardIndex)
        : [];
}

function SessionDetailModal({ cards, session, styles, onClose }) {
    const dialogRef = useRef(null);
    const date = new Date(session.completedAt);
    const ratings = new Map((session.cardResults || []).map(({ cardIndex, rating }) => [cardIndex, rating]));
    const indices = getSessionIndices(session);
    const pointsPossible = Number(session.cardsReviewed) || 0;
    const pointsEarned = Number(session.gotIt) || 0;
    const skipped = Math.max(0, pointsPossible - pointsEarned - (Number(session.reviewAgain) || 0));
    const score = pointsPossible ? Math.round((pointsEarned / pointsPossible) * 100) : 0;

    useDialogFocus(dialogRef, onClose, false, true);

    return (
        <div
            className="modal-overlay"
            role="presentation"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) onClose();
            }}
        >
            <section
                ref={dialogRef}
                tabIndex={-1}
                role="dialog"
                aria-modal="true"
                aria-labelledby="flashcard-session-title"
                className={`flex max-h-[90dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border shadow-2xl ${styles.border} ${styles.secondaryBg}`}
            >
                <header className={`flex shrink-0 items-center justify-between gap-4 border-b px-5 py-4 ${styles.border}`}>
                    <div className="min-w-0">
                        <h2 id="flashcard-session-title" className="text-lg font-semibold">
                            Flashcard round details
                        </h2>
                        <p className={`mt-1 truncate text-sm ${styles.secondaryText}`}>
                            {date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
                        </p>
                        <p className={`mt-1 text-xs ${styles.secondaryText}`}>
                            {pointsEarned} / {pointsPossible} points · {score}% score · {session.reviewAgain} to review · {skipped} skipped
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close round details"
                        className={`shrink-0 rounded-lg p-2 ${styles.secondaryBgHover}`}
                    >
                        <X className="h-5 w-5" aria-hidden="true" />
                    </button>
                </header>
                <div className="focus-session-scroll min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4 sm:px-6">
                    {indices.length ? indices.map((cardIndex, position) => {
                        const card = cards[cardIndex];
                        if (!card) return null;
                        const rating = ratings.get(cardIndex);
                        const statusClass = rating === "got-it"
                            ? `${styles.greenBg2} ${styles.greenText}`
                            : rating === "review-again"
                                ? `${styles.yellowBg2} ${styles.yellowText}`
                                : `${styles.secondaryBg} ${styles.secondaryText}`;

                        return (
                            <article
                                key={`${session.sessionId}-${cardIndex}`}
                                className={`rounded-xl border p-4 ${styles.border} ${styles.secondaryBg}`}
                            >
                                <div className="flex items-start justify-between gap-3">
                                    <h3 className="font-semibold">Card {position + 1}</h3>
                                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${statusClass}`}>
                                        {rating === "got-it" ? "Got it" : rating === "review-again" ? "Review again" : "Skipped"}
                                    </span>
                                </div>
                                <p className={`mt-3 whitespace-pre-wrap break-words text-sm font-medium ${styles.primaryText}`}>
                                    {card.question}
                                </p>
                                <p className={`mt-2 whitespace-pre-wrap break-words text-sm ${styles.secondaryText}`}>
                                    <span className="font-semibold">Answer:</span> {card.answer}
                                </p>
                            </article>
                        );
                    }) : (
                        <p className={`py-4 text-center text-sm ${styles.secondaryText}`}>
                            Card-by-card details are not available for this round.
                        </p>
                    )}
                </div>
            </section>
        </div>
    );
}

export default function FlashcardHistory({ cards, sessions, styles }) {
    const [open, setOpen] = useState(false);
    const [selectedSession, setSelectedSession] = useState(null);
    const drawerRef = useRef(null);
    const closeHistory = () => {
        setSelectedSession(null);
        setOpen(false);
    };

    useDialogFocus(drawerRef, closeHistory, false, open && !selectedSession);

    return (
        <>
            <button
                type="button"
                onClick={() => setOpen(true)}
                aria-haspopup="dialog"
                aria-expanded={open}
                className={`inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold ${styles.border} ${styles.buttonFrost} ${styles.studyFocusRing}`}
            >
                <History className="h-4 w-4" aria-hidden="true" />
                History
                
            </button>
            {open && (
                <div
                    className="drawer-overlay"
                    role="presentation"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) closeHistory();
                    }}
                >
                    <section
                        ref={drawerRef}
                        tabIndex={-1}
                        role="dialog"
                        aria-modal={!selectedSession}
                        aria-hidden={Boolean(selectedSession)}
                        aria-labelledby="flashcard-history-heading"
                        className={`flex h-dvh w-full max-w-md flex-col overflow-hidden border-l shadow-2xl ${styles.border} ${styles.secondaryBg}`}
                    >
                        <header className={`flex shrink-0 items-center justify-between gap-4 border-b px-5 py-4 ${styles.border}`}>
                            <div className="min-w-0">
                                <h2 id="flashcard-history-heading" className="truncate text-lg font-semibold">
                                    Flashcard history
                                </h2>
                                <p className={`mt-1 text-sm ${styles.secondaryText}`}>
                                    Completed rounds for this deck.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={closeHistory}
                                aria-label="Close flashcard history"
                                className={`shrink-0 rounded-lg p-2 ${styles.secondaryBgHover}`}
                            >
                                <X className="h-5 w-5" aria-hidden="true" />
                            </button>
                        </header>
                        <div className="focus-session-scroll min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-5">
                            {sessions.length ? (
                                <ol className="space-y-2">
                                    {sessions.map((session) => {
                                        const date = new Date(session.completedAt);
                                        const pointsPossible = Number(session.cardsReviewed) || 0;
                                        const pointsEarned = Number(session.gotIt) || 0;
                                        const reviewAgain = Number(session.reviewAgain) || 0;
                                        const skipped = Math.max(0, pointsPossible - pointsEarned - reviewAgain);
                                        const score = pointsPossible ? Math.round((pointsEarned / pointsPossible) * 100) : 0;
                                        return (
                                            <li key={session.sessionId}>
                                                <button
                                                    type="button"
                                                    onClick={() => setSelectedSession(session)}
                                                    aria-haspopup="dialog"
                                                    className={`w-full rounded-xl border p-4 text-left transition-colors ${styles.border} ${styles.secondaryBg} ${styles.secondaryBgHover} ${styles.studyFocusRing}`}
                                                >
                                                    <span className="flex items-start justify-between gap-3">
                                                        <span className="font-semibold">
                                                            {pointsEarned} / {pointsPossible} points · {score}% score
                                                        </span>
                                                        <ChevronRight className={`mt-0.5 h-4 w-4 shrink-0 ${styles.secondaryText}`} aria-hidden="true" />
                                                    </span>
                                                    <span className={`mt-2 block text-xs ${styles.secondaryText}`}>
                                                        {reviewAgain} to review · {skipped} skipped
                                                    </span>
                                                    <time
                                                        dateTime={date.toISOString()}
                                                        className={`mt-2 block text-xs ${styles.secondaryText}`}
                                                    >
                                                        {date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
                                                    </time>
                                                </button>
                                            </li>
                                        );
                                    })}
                                </ol>
                            ) : (
                                <p className={`py-4 text-center text-sm ${styles.secondaryText}`}>
                                    No completed rounds yet. Finish a round to see it here.
                                </p>
                            )}
                        </div>
                    </section>
                </div>
            )}
            {open && selectedSession && (
                <SessionDetailModal
                    cards={cards}
                    session={selectedSession}
                    styles={styles}
                    onClose={() => setSelectedSession(null)}
                />
            )}
        </>
    );
}
