import { useFlashcards } from "../../../features/flashcards/useFlashcards";
import Styling from "../../theme/Styling";
import FlashcardCard from "./FlashcardCard";
import FlashcardCompletion from "./FlashcardCompletion";
import FlashcardProgress from "./FlashcardProgress";
import FlashcardStudySkeleton from "./FlashcardStudySkeleton";
import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";

export default function FlashcardStudyPage() {
    const styles = Styling();
    const {
        activityError,
        cardIndex,
        cardIndices,
        cardRating,
        complete,
        completeRound,
        currentCard,
        error,
        flipStarted,
        gotItCount,
        loading,
        material,
        materialId,
        moveTo,
        notebookName,
        rateCard,
        ratedCount,
        restart,
        reviewCount,
        reviewMissed,
        reviewOnly,
        saveError,
        saveStatus,
        retrySave,
        setFlipStarted,
        setProgress,
        showAnswer,
        shuffle,
    } = useFlashcards();

    const flipCard = () => {
        setFlipStarted(true);
        setProgress({ materialId, cardIndex, showAnswer: !showAnswer, complete: false });
    };

    const deckCardCount = material?.cards.length || 0;
    const deckRemaining = Math.max(0, deckCardCount - ratedCount);

    if (loading) return <FlashcardStudySkeleton styles={styles} />;

    return (
        <div className={`study-tools-motion mx-auto w-full max-w-7xl space-y-4 ${styles.primaryText}`}>
            {error && (
                <div role="alert" className={`rounded-lg border px-4 py-3 text-sm ${styles.studyDanger}`}>
                    {error}
                </div>
            )}

            {material && (
                <>
                    <header className="w-full max-w-7xl">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <Link
                                to="/flashcards"
                                className={`inline-flex items-center gap-2 text-sm font-semibold px-4 py-2 rounded-lg ${styles.buttonFrost}`}
                            >
                                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                                Flashcards
                            </Link>
                            {material.cards.length > 0 && (
                                <div className="flex items-center gap-2" role="group" aria-label="Secondary study actions">
                                    <button
                                        type="button"
                                        onClick={shuffle}
                                        className={`inline-flex items-center gap-2 text-sm font-semibold px-4 py-2 rounded-lg ${styles.buttonFrost}`}
                                    >
                                        Shuffle
                                    </button>
                                    <button
                                        type="button"
                                        onClick={restart}
                                        className={`inline-flex items-center gap-2 text-sm font-semibold px-4 py-2 rounded-lg ${styles.buttonFrost}`}
                                    >
                                        Restart
                                    </button>
                                </div>
                            )}
                        </div>
                        <h1 className="mt-6 break-words font-serif text-2xl font-semibold sm:text-3xl">
                            {notebookName.materialId === materialId && notebookName.name ? notebookName.name : material.title}
                        </h1>
                        {typeof material.instructions === "string" && material.instructions.trim() && (
                            <details className={`mt-2 text-sm ${styles.studyMutedText}`}>
                                <summary className={`w-fit cursor-pointer ${styles.studyFocusRing}`}>Deck instructions</summary>
                                <p className="mt-1">{material.instructions}</p>
                            </details>
                        )}
                        {material.cards.length > 0 && (
                            <FlashcardProgress
                                cardIndex={cardIndex}
                                cardIndices={cardIndices}
                                complete={complete}
                                deckCardCount={deckCardCount}
                                deckRemaining={deckRemaining}
                                gotItCount={gotItCount}
                                ratedCount={ratedCount}
                                reviewCount={reviewCount}
                                reviewOnly={reviewOnly}
                                retrySave={retrySave}
                                saveError={saveError}
                                saveStatus={saveStatus}
                                styles={styles}
                            />
                        )}
                    </header>

                    {material.cards.length > 0 ? (
                        <section className="flex flex-col items-center" aria-label="Flashcard study">
                            {complete ? (
                                <FlashcardCompletion
                                    activityError={activityError}
                                    completeRound={completeRound}
                                    gotItCount={gotItCount}
                                    restart={restart}
                                    reviewCount={reviewCount}
                                    reviewMissed={reviewMissed}
                                    reviewOnly={reviewOnly}
                                    styles={styles}
                                />
                            ) : currentCard ? (
                                <FlashcardCard
                                    activityError={activityError}
                                    cardIndex={cardIndex}
                                    cardIndices={cardIndices}
                                    cardRating={cardRating}
                                    completeRound={completeRound}
                                    currentCard={currentCard}
                                    flipCard={flipCard}
                                    flipStarted={flipStarted}
                                    moveTo={moveTo}
                                    rateCard={rateCard}
                                    showAnswer={showAnswer}
                                    styles={styles}
                                />
                            ) : null}
                        </section>
                    ) : (
                        <p className={`rounded-lg border p-6 text-center ${styles.border} ${styles.secondaryText}`}>
                            This flashcard set has no cards.
                        </p>
                    )}
                </>
            )}
        </div>
    );
}
