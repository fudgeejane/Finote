import { Check, Clock3, RotateCcw, Target } from "lucide-react";
import { useRef } from "react";
import useDialogFocus from "../dialogs/useDialogFocus";
import { formatElapsedTime } from "../../../features/matching-type/matchingTypeHelpers";

export default function MatchingCompletionDialog({
    matchedPairs,
    totalPairs,
    attempts,
    elapsedSeconds,
    savingAttempt,
    saveError,
    onClose,
    onReviewCards,
    onRetrySave,
    onPlayAgain,
    styles,
}) {
    const dialogRef = useRef(null);
    const accuracy = Math.round((totalPairs / Math.max(attempts, 1)) * 100);
    useDialogFocus(dialogRef, onClose, savingAttempt);

    return (
        <div
            className="modal-overlay"
            style={styles.studyOverlayStyle}
            role="presentation"
            onMouseDown={(event) => event.target === event.currentTarget && onClose()}
        >
            <section
                ref={dialogRef}
                tabIndex={-1}
                role="dialog"
                aria-modal="true"
                aria-labelledby="matching-completion-title"
                aria-describedby="matching-completion-description"
                className={`relative max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl border shadow-2xl ${styles.modalBg} ${styles.border}`}
            >
                <div className={`absolute inset-x-0 top-0 h-1 ${styles.stepProgress}`} />
                <header className="flex items-start justify-between gap-4 px-6 pb-2 pt-7 sm:px-8">
                    <div className="flex items-start gap-4">
                       
                        <div>
                            <p className={`text-xs font-semibold uppercase tracking-wider ${styles.greenText}`}>Matching Type</p>
                            <h2 id="matching-completion-title" className="mt-1 text-2xl font-semibold tracking-tight">Round complete!</h2>
                            <p id="matching-completion-description" className={`mt-1 text-sm ${styles.secondaryText}`}>
                                You matched every pair. Here’s how you did.
                            </p>
                        </div>
                    </div>
                </header>

                <div className="px-6 pb-6 pt-5 sm:px-8 sm:pb-8">
                    <div className="grid grid-cols-2 gap-3">
                        <div className={`rounded-xl border p-4 ${styles.border} ${styles.secondaryBg}`}>
                            <div className={`flex items-center gap-2 text-sm ${styles.secondaryText}`}>
                                <Check className={`h-4 w-4 ${styles.greenText}`} aria-hidden="true" />
                                Matched
                            </div>
                            <p className="mt-2 text-xl font-semibold tabular-nums">{matchedPairs} <span className={`text-sm font-normal ${styles.secondaryText}`}>/ {totalPairs}</span></p>
                        </div>
                        <div className={`rounded-xl border p-4 ${styles.border} ${styles.secondaryBg}`}>
                            <div className={`flex items-center gap-2 text-sm ${styles.secondaryText}`}>
                                <Target className={`h-4 w-4 ${styles.blueText}`} aria-hidden="true" />
                                Accuracy
                            </div>
                            <p className="mt-2 text-xl font-semibold tabular-nums">{accuracy}%</p>
                        </div>
                        <div className={`rounded-xl border p-4 ${styles.border} ${styles.secondaryBg}`}>
                            <div className={`flex items-center gap-2 text-sm ${styles.secondaryText}`}>
                                <RotateCcw className={`h-4 w-4 ${styles.blueText}`} aria-hidden="true" />
                                Attempts
                            </div>
                            <p className="mt-2 text-xl font-semibold tabular-nums">{attempts}</p>
                        </div>
                        <div className={`rounded-xl border p-4 ${styles.border} ${styles.secondaryBg}`}>
                            <div className={`flex items-center gap-2 text-sm ${styles.secondaryText}`}>
                                <Clock3 className={`h-4 w-4 ${styles.blueText}`} aria-hidden="true" />
                                Time
                            </div>
                            <p className="mt-2 text-xl font-semibold tabular-nums">{formatElapsedTime(elapsedSeconds)}</p>
                        </div>
                    </div>

                    {(savingAttempt || saveError) && (
                        <div className={`mt-4 rounded-xl border p-3 text-sm ${styles.border} ${styles.secondaryBg}`}>
                            {savingAttempt ? (
                                <p role="status" className={styles.secondaryText}>Saving this result to your history…</p>
                            ) : (
                                <button
                                    type="button"
                                    onClick={onRetrySave}
                                    className={`rounded-lg px-3 py-2 text-sm font-medium ${styles.buttonFrost} ${styles.studyFocusRing}`}
                                >
                                    Retry saving
                                </button>
                            )}
                        </div>
                    )}

                    <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                        <button
                            type="button"
                            onClick={onReviewCards}
                            className={`text-sm font-semibold rounded-lg px-4 py-2 ${styles.buttonFrost}`}
                        >
                            Review Cards
                        </button>
                        <button
                            type="button"
                            onClick={onPlayAgain}
                            disabled={savingAttempt || Boolean(saveError)}
                            className={`text-sm font-semibold rounded-lg px-4 py-2 ${styles.buttonPrimary}`}
                        >
                            Play again
                        </button>
                    </div>
                </div>
            </section>
        </div>
    );
}
