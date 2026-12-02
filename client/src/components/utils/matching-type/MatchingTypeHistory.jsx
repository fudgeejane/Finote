import { useRef, useState } from "react";
import { History, X } from "lucide-react";
import useDialogFocus from "../dialogs/useDialogFocus";

function formatTime(seconds = 0) {
    return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

export default function MatchingTypeHistory({
    attempts,
    styles,
    notebookTitle,
    noteTitle,
    materialTitle,
    compactButton = false,
}) {
    const [open, setOpen] = useState(false);
    const drawerRef = useRef(null);
    useDialogFocus(drawerRef, () => setOpen(false), false, open);

    return (
        <>
            <button
                type="button"
                onClick={() => setOpen(true)}
                aria-haspopup="dialog"
                aria-expanded={open}
                className={`inline-flex ${compactButton ? "min-h-10 w-auto gap-1" : "min-h-11 gap-2"} shrink-0 items-center justify-center rounded-lg border px-4 py-2 text-sm font-medium ${styles.border} ${styles.buttonFrost} ${styles.studyFocusRing}`}
            >
                <History className="h-4 w-4" aria-hidden="true" />
                History
                {!compactButton && (
                    <span className={`rounded-full px-2 py-0.5 text-xs ${styles.secondaryBg} ${styles.secondaryText}`}>
                        {attempts.length}
                    </span>
                )}
            </button>
            {open && (
                <div className="drawer-overlay" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setOpen(false)}>
                    <section
                        ref={drawerRef}
                        tabIndex={-1}
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="matching-history-heading"
                        className={`flex h-dvh w-full max-w-md flex-col overflow-hidden border-l shadow-2xl ${styles.border} ${styles.secondaryBg}`}
                    >
                        <header className={`flex shrink-0 items-center justify-between gap-4 border-b px-5 py-4 ${styles.border}`}>
                            <div className="min-w-0">
                                <h2 id="matching-history-heading" className="truncate text-lg font-semibold">
                                    {noteTitle ? `${noteTitle} history` : notebookTitle ? `${notebookTitle} history` : materialTitle ? `${materialTitle} history` : "Matching Type history"}
                                </h2>
                                <p className={`mt-1 text-sm ${styles.secondaryText}`}>
                                    {noteTitle ? "Completed attempts for this note." : notebookTitle ? "Completed attempts for this notebook." : materialTitle ? "Completed attempts for this deck." : "All completed matching attempts."}
                                </p>
                            </div>
                            <button type="button" onClick={() => setOpen(false)} aria-label="Close Matching Type history" className={`shrink-0 rounded-lg p-2 ${styles.secondaryBgHover}`}>
                                <X className="h-5 w-5" aria-hidden="true" />
                            </button>
                        </header>
                        <div className="focus-session-scroll min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-5">
                            {attempts.length ? (
                                <ol className="space-y-2">
                                    {attempts.map((attempt) => {
                                        const date = new Date(attempt.completedAt);
                                        return (
                                            <li key={`${attempt.notebookId || attempt.materialId || "matching"}-${attempt.attemptId}`}>
                                                <article className={`rounded-xl border p-4 ${styles.border} ${styles.secondaryBg}`}>
                                                    <h3 className="truncate font-semibold">{attempt.noteTitle || attempt.notebookTitle || attempt.materialTitle || "Matching Type"}</h3>
                                                    <div className="mt-3 grid grid-cols-2 gap-3">
                                                        <p>
                                                            <span className={`block text-xs ${styles.secondaryText}`}>Attempts</span>
                                                            <strong className="mt-1 block">{attempt.attempts}</strong>
                                                        </p>
                                                        <p>
                                                            <span className={`block text-xs ${styles.secondaryText}`}>Time</span>
                                                            <strong className="mt-1 block tabular-nums">{formatTime(attempt.elapsedSeconds)}</strong>
                                                        </p>
                                                    </div>
                                                    <time
                                                        dateTime={date.toISOString()}
                                                        className={`mt-3 block text-xs ${styles.secondaryText}`}
                                                    >
                                                        {date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
                                                    </time>
                                                </article>
                                            </li>
                                        );
                                    })}
                                </ol>
                            ) : (
                                <p className={`py-4 text-center text-sm ${styles.secondaryText}`}>No completed Matching Type attempts yet. Finish a round to see it here.</p>
                            )}
                        </div>
                    </section>
                </div>
            )}
        </>
    );
}
