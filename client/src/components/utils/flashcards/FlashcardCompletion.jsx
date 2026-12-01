import { Check, RotateCcw } from "lucide-react";
import { Link } from "react-router-dom";

export default function FlashcardCompletion({
    activityError,
    completeRound,
    gotItCount,
    restart,
    reviewCount,
    reviewMissed,
    reviewOnly,
    styles,
}) {
    return (
        <div className={`w-full max-w-7xl rounded-3xl border p-6 text-center shadow-sm sm:p-10 ${styles.border} ${styles.secondaryBg}`}>
            <span className={`mx-auto flex h-12 w-12 items-center justify-center rounded-full ${styles.greenBg2} ${styles.correctText}`}>
                <Check className="h-6 w-6" aria-hidden="true" />
            </span>
            <h2 className="mt-4 font-serif text-2xl font-semibold">
                {reviewOnly ? "Review round complete" : "Deck round complete"}
            </h2>
            <p className={`mt-2 text-sm ${styles.secondaryText}`}>
                {gotItCount} got it · {reviewCount} to review · {reviewOnly ? "Focused missed-card review finished." : "Full-deck round finished."}
            </p>
            {activityError && (
                <div role="alert" className={`mx-auto mt-4 max-w-lg rounded-lg border p-3 text-sm ${styles.studyDanger}`}>
                    <p>Round complete, but study activity could not be recorded.</p>
                    <button type="button" onClick={completeRound} className="mt-2 underline">Retry activity</button>
                </div>
            )}
            <div className="mt-5 flex flex-wrap justify-center gap-2">
                {reviewCount > 0 && (
                    <button
                        type="button"
                        onClick={reviewMissed}
                        className={`min-h-11 rounded-lg px-4 text-sm font-medium ${styles.studyPrimaryButton} ${styles.studyFocusRing}`}
                    >
                        Review {reviewOnly ? "remaining " : "missed "}cards ({reviewCount})
                    </button>
                )}
                <button
                    type="button"
                    onClick={restart}
                    className={`inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-medium ${reviewCount > 0 ? styles.studyGhostButton : styles.studyPrimaryButton} ${styles.studyFocusRing}`}
                >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" /> Restart deck
                </button>
                <Link
                    to="/flashcards"
                    className={`inline-flex min-h-11 items-center rounded-lg px-4 text-sm font-medium ${styles.studyGhostButton} ${styles.studyFocusRing}`}
                >
                    Back to decks
                </Link>
            </div>
        </div>
    );
}
