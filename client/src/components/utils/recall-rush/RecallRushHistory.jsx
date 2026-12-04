import { useRef, useState } from "react";
import { Check, ChevronRight, CircleX, History, X } from "lucide-react";
import { createPortal } from "react-dom";
import useDialogFocus from "../dialogs/useDialogFocus";
import {
    isRecallRushPassing,
    statusLabel,
} from "../../../features/recall-rush/recallRushHelpers";

function AttemptSummary({
    attempt,
    styles,
    hideNoteTitle,
    onOpen,
}) {
    const date = new Date(attempt.completedAt);
    const isCompleted = attempt.status === "completed";
    const isPassing = isRecallRushPassing(attempt.accuracy);
    return (
        <button
            type="button"
            onClick={onOpen}
            aria-haspopup="dialog"
            className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 ${styles.border} ${styles.secondaryBg} ${styles.secondaryBgHover}`}
        >
            <span className="flex min-w-0 flex-1 items-center gap-3">
                <span className={`flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-lg ${isCompleted ? `${styles.greenBg2} ${styles.greenText}` : `${styles.redBg2} ${styles.redText}`}`}>
                    <span className="text-sm font-bold leading-tight">{attempt.accuracy}%</span>
                    <span className="text-[9px] font-semibold uppercase tracking-wide">score</span>
                </span>
                <span className="min-w-0 flex-1">
                    {!hideNoteTitle && (
                        <span className="block truncate font-semibold">
                            {attempt.noteTitle || attempt.materialTitle || "Recall Rush attempt"}
                        </span>
                    )}
                    <span className={`mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs ${styles.secondaryText}`}>
                        <time dateTime={date.toISOString()}>
                            {date.toLocaleString(undefined, {
                                dateStyle: "medium",
                                timeStyle: "short",
                            })}
                        </time>
                        <span aria-hidden="true">·</span>
                        <span>{attempt.score}/{attempt.totalQuestions} correct</span>
                    </span>
                    <span className="mt-2 flex flex-wrap items-center gap-1.5">
                        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${isCompleted ? `${styles.greenBg2} ${styles.greenText}` : `${styles.redBg2} ${styles.redText}`}`}>
                            {statusLabel(attempt.status)}
                        </span>
                        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${isPassing ? `${styles.greenBg2} ${styles.greenText}` : `${styles.redBg2} ${styles.redText}`}`}>
                            {isPassing ? "Passed" : "Not passed"}
                        </span>
                        {attempt.sourceType === "legacy" && (
                            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${styles.secondaryBg} ${styles.secondaryText}`}>
                                Previous flashcard attempt
                            </span>
                        )}
                    </span>
                </span>
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-gray-500 dark:text-gray-400" aria-hidden="true" />
        </button>
    );
}

function AttemptAnswers({ attempt, styles }) {
    const correctCount = attempt.answers.filter((answer) => answer.isCorrect).length;
    return (
        <div className="mt-3 space-y-3">
            <div className="flex items-center justify-between gap-3 px-1">
                <h3 className="text-sm font-semibold">Question review</h3>
                <span className={`text-xs ${styles.secondaryText}`}>
                    {correctCount} of {attempt.answers.length} correct
                </span>
            </div>
            <dl className="space-y-2">
                {attempt.answers.map((answer) => (
                    <div
                        key={`${attempt.sessionId}-${answer.questionIndex ?? answer.cardIndex}`}
                        className={`rounded-xl border p-3 text-sm ${answer.isCorrect ? `${styles.greenBorder} ${styles.greenBg2}` : `${styles.redBorder} ${styles.redBg2}`}`}
                    >
                        <dt className="flex items-start gap-2 font-medium">
                            {answer.isCorrect ? (
                                <Check className={`mt-0.5 h-4 w-4 shrink-0 ${styles.greenText}`} aria-hidden="true" />
                            ) : (
                                <CircleX className={`mt-0.5 h-4 w-4 shrink-0 ${styles.redText}`} aria-hidden="true" />
                            )}
                            <span className="min-w-0 break-words">
                                {answer.questionType && <span className={`mr-2 text-xs font-semibold uppercase tracking-wide ${styles.blueText}`}>{answer.questionType}</span>}
                                {answer.question}
                            </span>
                        </dt>
                        <dd className={`mt-2 break-words ${styles.primaryText}`}>
                            <span className="font-medium">Your answer:</span> {answer.submittedAnswer || "No answer"}
                        </dd>
                        <dd className={`mt-1 break-words ${styles.primaryText}`}>
                            <span className="font-medium">Correct answer:</span> {answer.correctAnswer}
                        </dd>
                        {answer.explanation && (
                            <dd className={`mt-2 border-t pt-2 break-words ${styles.border} ${styles.primaryText}`}>
                                <span className="font-medium">Why:</span> {answer.explanation}
                            </dd>
                        )}
                    </div>
                ))}
            </dl>
        </div>
    );
}

function AttemptDetailModal({ attempt, styles, onClose }) {
    const modalRef = useRef(null);
    const date = new Date(attempt.completedAt);
    useDialogFocus(modalRef, onClose, false, true);

    return createPortal(
        <div
            className="modal-overlay"
            role="presentation"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) onClose();
            }}
        >
            <section
                ref={modalRef}
                tabIndex={-1}
                role="dialog"
                aria-modal="true"
                aria-labelledby="recall-attempt-heading"
                className={`flex max-h-[90dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border shadow-2xl ${styles.border} ${styles.secondaryBg}`}
            >
                <header className={`flex shrink-0 items-center justify-between gap-4 border-b px-5 py-4 ${styles.border}`}>
                    <div className="min-w-0">
                        <h2 id="recall-attempt-heading" className="text-lg font-semibold">
                            Attempt details
                        </h2>
                        <p className={`mt-1 truncate text-sm ${styles.secondaryText}`}>
                            {attempt.noteTitle || attempt.materialTitle || "Recall Rush attempt"} ·{" "}
                            {date.toLocaleString(undefined, {
                                dateStyle: "medium",
                                timeStyle: "short",
                            })}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close attempt details"
                        className={`shrink-0 rounded-lg p-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 ${styles.secondaryBgHover}`}
                    >
                        <X className="h-5 w-5" aria-hidden="true" />
                    </button>
                </header>
                <div className="focus-session-scroll min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
                    <AttemptAnswers attempt={attempt} styles={styles} />
                </div>
            </section>
        </div>,
        document.body
    );
}

export default function RecallRushHistory({ attempts, styles, noteTitle, compactButton = false }) {
    const [open, setOpen] = useState(false);
    const [selectedAttempt, setSelectedAttempt] = useState(null);
    const drawerRef = useRef(null);
    const finishedAttempts = attempts.filter(
        (attempt) => attempt.status === "completed" || attempt.status === "out-of-lives",
    );
    useDialogFocus(drawerRef, () => setOpen(false), false, open && !selectedAttempt);

    return (
        <>
            <button
                type="button"
                onClick={() => setOpen(true)}
                className={`inline-flex min-h-11 ${compactButton ? "w-auto" : "w-full sm:w-auto"} shrink-0 items-center justify-center gap-1 rounded-lg border px-4 py-2 text-sm font-medium ${styles.border} ${styles.buttonFrost} ${styles.studyFocusRing}`}
                aria-haspopup="dialog"
                aria-expanded={open}
            >
                <History className="h-4 w-4" aria-hidden="true" />
                 History
                
            </button>
            {open && createPortal(
                <div
                    className="drawer-overlay"
                    role="presentation"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) setOpen(false);
                    }}
                >
                    <section
                        ref={drawerRef}
                        tabIndex={-1}
                        role="dialog"
                        aria-modal={!selectedAttempt}
                        aria-hidden={Boolean(selectedAttempt)}
                        aria-labelledby="recall-history-heading"
                        className={`flex h-dvh w-full max-w-md flex-col overflow-hidden border-l shadow-2xl ${styles.border} ${styles.secondaryBg}`}
                    >
                        <header className={`flex shrink-0 items-center justify-between gap-4 border-b px-5 py-4 ${styles.border}`}>
                            <div className="min-w-0">
                                <h2 id="recall-history-heading" className="truncate text-lg font-semibold">
                                    {noteTitle ? `${noteTitle} history` : "Recall Rush history"}
                                </h2>
                                <p className={`mt-1 text-sm ${styles.secondaryText}`}>
                                    {noteTitle
                                        ? "All saved attempts for this note."
                                        : "All saved attempts across your notes."}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setOpen(false)}
                                aria-label="Close Recall Rush history"
                                className={`shrink-0 rounded-lg p-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 ${styles.secondaryBgHover}`}
                            >
                                <X className="h-5 w-5" aria-hidden="true" />
                            </button>
                        </header>
                        <div className="focus-session-scroll min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-5">
                            {finishedAttempts.length ? (
                                <ol className="space-y-2">
                                    {finishedAttempts.map((attempt) => {
                                        const attemptKey = `${attempt.noteId || attempt.materialId}-${attempt.sessionId}`;

                                        return (
                                            <li key={attemptKey}>
                                                <AttemptSummary
                                                    attempt={attempt}
                                                    styles={styles}
                                                    hideNoteTitle={Boolean(noteTitle)}
                                                    onOpen={() => setSelectedAttempt(attempt)}
                                                />
                                            </li>
                                        );
                                    })}
                                </ol>
                            ) : (
                                <p className={`py-4 text-sm text-center ${styles.secondaryText}`}>No Recall Rush attempts yet.</p>
                            )}
                        </div>
                    </section>
                </div>,
                document.body
            )}
            {open && selectedAttempt && (
                <AttemptDetailModal
                    attempt={selectedAttempt}
                    styles={styles}
                    onClose={() => setSelectedAttempt(null)}
                />
            )}
        </>
    );
}
