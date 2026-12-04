import { RotateCcw } from "lucide-react";

export default function FlashcardCompletion({
    pointsEarned,
    pointsPossible,
    restart,
    reviewCount,
    reviewOnly,
    scorePercent,
    skippedCount,
    styles,
}) {
    return (
        <div className={`w-full max-w-7xl rounded-3xl border p-6 text-center shadow-sm sm:p-10 ${styles.border} ${styles.secondaryBg}`}>
           
            <h2 className="mt-4 font-serif text-2xl font-semibold">
                {reviewOnly ? "Review round complete" : "Deck round complete"}
            </h2>
            <div className={`mx-auto mt-5 w-full max-w-sm rounded-2xl`}>
                <p className="mt-1 text-4xl font-bold tabular-nums">{scorePercent}%</p>
                <p className={`mt-2 text-sm ${styles.secondaryText}`}>
                    {pointsEarned} / {pointsPossible} points earned
                </p>
            </div>
            <p className={`mt-4 text-xs ${styles.secondaryText}`}>
                {pointsEarned} got it · {reviewCount} to review · {skippedCount} skipped 
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-2">
                <button
                    type="button"
                    onClick={restart}
                    className={`inline-flex py-2 items-center gap-2 rounded-lg px-4 text-sm font-medium ${reviewCount > 0 ? styles.buttonPrimary : styles.buttonPrimary} `}
                >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" /> Restart
                </button>
            </div>
        </div>
    );
}
