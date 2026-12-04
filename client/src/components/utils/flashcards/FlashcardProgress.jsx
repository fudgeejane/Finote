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
    styles,
}) {
    return (
        <div className="mt-12 w-full max-w-7xl">
           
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
        </div>
    );
}
