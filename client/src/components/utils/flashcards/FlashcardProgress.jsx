export default function FlashcardProgress({
    cardIndex,
    cardIndices,
    complete,
    deckCardCount,
    deckRemaining,
    gotItCount,
    ratedCount,
    reviewCount,
    reviewOnly,
    retrySave,
    saveError,
    saveStatus,
    styles,
}) {
    const roundLabel = complete
        ? `${reviewOnly ? "Focused review" : "Full-deck"} round complete`
        : reviewOnly ? "Focused missed-card review" : "Full-deck round";
    const saveLabel = saveStatus === "saved"
        ? "progress saved"
        : saveStatus === "saving" || saveStatus === "pending"
            ? "saving progress..."
            : "";

    return (
        <div className="mt-1 w-full max-w-7xl">
            <p role="status" className={`text-sm ${styles.studyMutedText}`}>
                {roundLabel}{saveLabel ? ` · ${saveLabel}` : ""}
            </p>
            <div
                role="progressbar"
                aria-label={reviewOnly ? "Focused review progress" : "Flashcard deck progress"}
                aria-valuemin={0}
                aria-valuemax={cardIndices.length}
                aria-valuenow={complete ? cardIndices.length : cardIndex + 1}
                className={`mt-4 h-2 overflow-hidden rounded-full ${styles.stepTrack}`}
            >
                <div
                    className={`h-full rounded-full transition-[width] duration-150 motion-reduce:transition-none ${styles.stepProgress}`}
                    style={{ width: `${complete ? 100 : ((cardIndex + 1) / cardIndices.length) * 100}%` }}
                />
            </div>
            <div className={`mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs font-medium ${styles.studyMutedText}`}>
                <p>
                    {complete
                        ? "Round complete"
                        : `Card ${cardIndex + 1} of ${cardIndices.length}`}
                </p>
                <p aria-label={`${gotItCount} marked as known. ${ratedCount} of ${deckCardCount} rated; ${deckRemaining} remaining; ${reviewCount} to review`}>
                    {gotItCount} marked as known
                </p>
            </div>
            {saveStatus === "error" && saveError && (
                <div role="alert" className={`mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${styles.studyDanger}`}>
                    <span>Progress could not be saved: {saveError}</span>
                    <button type="button" onClick={retrySave} className={`rounded px-2 py-1 font-medium underline ${styles.studyFocusRing}`}>
                        Retry save
                    </button>
                </div>
            )}
        </div>
    );
}
