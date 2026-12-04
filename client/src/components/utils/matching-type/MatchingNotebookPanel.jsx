import { RotateCcw } from "lucide-react";
import { formatElapsedTime } from "../../../features/matching-type/matchingTypeHelpers";

export default function MatchingNotebookPanel({
    note,
    pairCount,
    generationStatus,
    generationProgress,
    generationError,
    progressPercent,
    onRetryGeneration,
    gameStats,
    activeRound,
    roundComplete,
    completionDismissed,
    onViewResults,
    onPlayAgain,
    onRestart,
    readyToStart,
    countdown,
    onStart,
    styles,
}) {
    return (
        <section aria-label="Note matching exercise" className="w-full">
            <div>
                <p className={`text-xs font-semibold uppercase tracking-wide ${styles.blueText}`}>Matching Type</p>
                <h2 className="mt-1 break-words text-2xl font-semibold tracking-tight">{note.title}</h2>
                <p className={`mt-4 text-sm leading-relaxed ${styles.primaryText}`}>
                    Finnie builds term-definition pairs from this note only. Match each term with its definition; each checked pair counts as one attempt.
                </p>

                {generationError && (
                    <div className={`mt-4 flex justify-end`}>
                        <button
                            type="button"
                            onClick={onRetryGeneration}
                            className={`mt-3 rounded-lg px-3 py-2 text-sm ${styles.buttonFrost} ${styles.studyFocusRing}`}
                        >
                            Retry processing
                        </button>
                    </div>
                )}

                <dl className={`mt-4 divide-y border-y ${styles.border} ${styles.divide}`}>
                    {gameStats ? (
                        <>
                            <div className="flex items-center justify-between gap-3 py-3">
                                <dt className={`text-xs ${styles.secondaryText}`}>Matched</dt>
                                <dd className="text-sm font-semibold tabular-nums">{gameStats.matched}/{gameStats.total}</dd>
                            </div>
                            <div className="flex items-center justify-between gap-3 py-3">
                                <dt className={`text-xs ${styles.secondaryText}`}>Elapsed</dt>
                                <dd className="text-sm font-semibold tabular-nums">{formatElapsedTime(gameStats.elapsedSeconds)}</dd>
                            </div>
                            <div className="flex items-center justify-between gap-3 py-3">
                                <dt className={`text-xs ${styles.secondaryText}`}>Attempts</dt>
                                <dd className="text-sm font-semibold tabular-nums">{gameStats.attempts}</dd>
                            </div>
                        </>
                    ) : (
                        <>
                            <div className="flex items-center justify-between gap-3 py-3">
                                <dt className={`text-xs ${styles.secondaryText}`}>Matching pairs</dt>
                                <dd className="text-sm font-semibold tabular-nums">{pairCount}</dd>
                            </div>
                            <div className="flex items-center justify-between gap-3 py-3">
                                <dt className={`text-xs ${styles.secondaryText}`}>Time per round</dt>
                                <dd className="text-sm font-semibold">Untimed</dd>
                            </div>
                        </>
                    )}
                </dl>

                {gameStats && activeRound && (
                    <div className={` pt-4 ${styles.border}`}>
                        <button
                            type="button"
                            onClick={onRestart}
                            aria-label="Shuffle and restart matching"
                            className={`inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg px-3 text-sm font-medium ${styles.buttonFrost} ${styles.studyFocusRing}`}
                        >
                            <RotateCcw className="h-4 w-4" aria-hidden="true" />
                            Shuffle and restart
                        </button>
                    </div>
                )}

                {roundComplete && completionDismissed && (
                    <div className="mt-4 flex items-center justify-between gap-2">
                        <button
                            type="button"
                            onClick={onViewResults}
                            className={`min-h-10 flex-1 rounded-lg px-3 text-sm font-semibold ${styles.buttonPrimary} ${styles.studyFocusRing}`}
                        >
                            View results
                        </button>
                        <button
                            type="button"
                            onClick={onPlayAgain}
                            className={`min-h-10 flex-1 rounded-lg px-3 text-sm font-semibold ${styles.buttonFrost} ${styles.studyFocusRing}`}
                        >
                            Play again
                        </button>
                    </div>
                )}

                {(generationStatus === "processing" || generationError) && generationProgress.totalBatches > 0 && (
                    <div className="mt-5" role="status" aria-live="polite">
                        <div
                            role="progressbar"
                            aria-label="Selected note processing progress"
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={progressPercent}
                            aria-valuetext={`${generationProgress.completedBatches} of ${generationProgress.totalBatches} content batches processed`}
                            className={`mt-2 h-2 overflow-hidden rounded-full ${styles.stepTrack}`}
                        >
                            <div
                                className={`h-full rounded-full transition-[width] duration-300 ${styles.stepProgress}`}
                                style={{ width: `${progressPercent}%` }}
                            />
                        </div>
                        <div className="mt-2 flex items-center justify-between gap-3 text-sm">
                            <span className={styles.secondaryText}>
                                {generationError
                                    ? `Stopped on section ${generationError.batchIndex} of ${generationError.noteTitle}.`
                                    : generationProgress.completedBatches >= generationProgress.totalBatches
                                        ? "Preparing your matching round…"
                                        : generationProgress.noteTitle
                                        ? `Preparing your matching round…`
                                        : `Preparing your matching round…`}
                            </span>
                            <span className="shrink-0 font-semibold tabular-nums">{progressPercent}%</span>
                        </div>
                    </div>
                )}

                {readyToStart && (
                    <section className="mt-4">
                        {countdown === null ? (
                            <div className={`rounded-lg border border-dashed p-4 ${styles.border} ${styles.secondaryBg}`}>
                                <h3 className="text-base font-semibold">Ready to match</h3>
                                <p className={`mt-1 text-sm ${styles.secondaryText}`}>
                                    {pairCount} pairs generated from this note. Start when you’re ready.
                                </p>
                                <div className="mt-3">
                                    <button
                                        type="button"
                                        onClick={onStart}
                                        className={`min-h-10 rounded-lg px-4 text-sm font-semibold ${styles.buttonPrimary} ${styles.studyFocusRing}`}
                                    >
                                        Start matching
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <div className={`flex min-h-28 flex-col items-center justify-center rounded-lg border border-dashed p-4 text-center ${styles.border} ${styles.secondaryBg}`}>
                                <p className={`text-sm font-semibold uppercase tracking-wide ${styles.blueText}`}>Starting in</p>
                                <p role="status" aria-live="assertive" className="mt-2 text-6xl font-bold tabular-nums">{countdown}</p>
                               
                            </div>
                        )}
                    </section>
                )}

            </div>
        </section>
    );
}
