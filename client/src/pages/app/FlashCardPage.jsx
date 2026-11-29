import { useFlashcards } from "../../features/flashcards/useFlashcards";
import { Check, ChevronLeft, ChevronRight, RotateCcw, Shuffle } from "lucide-react";
import Styling from "../../components/theme/Styling";
import FlashcardStudyNav from "../../components/utils/study tools/FlashcardStudyNav";

export default function FlashCardPage() {
    const styles = Styling();
    const { activityError, cardIndex, cardIndices, cardRating, complete, completeRound, currentCard, error, flipStarted, gotItCount, loading, material, materialId, moveTo, notebookName, rateCard, ratedCount, restart, reviewCount, reviewMissed, reviewOnly, setFlipStarted, setProgress, showAnswer, shuffle } = useFlashcards();
    return (
        <div className={`study-tools-motion mx-auto w-full max-w-7xl space-y-6 ${styles.primaryText}`}>
           

            {loading && <p role="status" className={styles.secondaryText}>Loading flashcards...</p>}
            {error && (
                <div role="alert" className={`rounded-lg border px-4 py-3 text-sm ${styles.studyDanger}`}>
                    {error}
                </div>
            )}

            {material && (
                <>
                    <header className={`flex flex-col gap-4 border-b pb-6 sm:flex-row sm:items-end sm:justify-between ${styles.border}`}>
                        <div className="min-w-0">
                        <h1 className="break-words font-serif text-2xl font-semibold sm:text-3xl">{material.title}</h1>
                        
                        {notebookName.materialId === materialId && notebookName.name && <p className={`mt-1 text-sm ${styles.studyMutedText}`}>Notebook: {notebookName.name}</p>}
                        </div>
                    </header>
                    <FlashcardStudyNav activeMode="flashcards" materialId={materialId} styles={styles} />

                    {material.cards.length > 0 ? (
                        <section className="flex flex-col items-center py-2 sm:py-5" aria-label="Flashcard study">
                            <div className="mb-5 w-full max-w-7xl">
                                <div
                                    role="progressbar"
                                    aria-label="Flashcard deck progress"
                                    aria-valuemin={0}
                                    aria-valuemax={cardIndices.length}
                                    aria-valuenow={complete ? cardIndices.length : cardIndex + 1}
                                    className={`h-2 overflow-hidden rounded-full ${styles.stepTrack}`}
                                >
                                    <div
                                        className={`h-full rounded-full transition-[width] duration-150 motion-reduce:transition-none ${styles.stepProgress}`}
                                        style={{ width: `${complete ? 100 : ((cardIndex + 1) / cardIndices.length) * 100}%` }}
                                    />
                                </div>
                                <p className={`mt-2 text-center text-xs font-medium ${styles.studyMutedText}`}>
                                    {complete ? (reviewOnly ? "Review round complete" : "Deck complete") : `Card ${cardIndex + 1} of ${cardIndices.length}${reviewOnly ? " · Review again" : ""}`}
                                </p>
                            </div>

                            {complete ? (
                                <div className={`w-full max-w-7xl rounded-3xl border p-6 text-center shadow-sm sm:p-10 ${styles.border} ${styles.secondaryBg}`}>
                                    <span className={`mx-auto flex h-12 w-12 items-center justify-center rounded-full ${styles.greenBg2} ${styles.correctText}`}>
                                        <Check className="h-6 w-6" aria-hidden="true" />
                                    </span>
                                    <h2 className="mt-4 font-serif text-2xl font-semibold">Deck complete</h2>
                                    <p className={`mt-2 text-sm ${styles.secondaryText}`}>
                                        {gotItCount} got it · {reviewCount} to review · {reviewOnly ? "Focused review complete." : "Round complete."}
                                    </p>
                                    {activityError && <div role="alert" className={`mx-auto mt-4 max-w-lg rounded-lg border p-3 text-sm ${styles.studyDanger}`}><p>Round complete, but study activity could not be recorded.</p><button type="button" onClick={completeRound} className="mt-2 underline">Retry activity</button></div>}
                                    {!reviewOnly && ratedCount > gotItCount && <button type="button" onClick={reviewMissed} className={`mt-4 mr-2 min-h-11 rounded-lg px-4 text-sm font-medium ${styles.studyGhostButton} ${styles.studyFocusRing}`}>Review missed cards</button>}
                                    <button
                                        type="button"
                                        onClick={restart}
                                        className={`mt-6 inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-medium ${styles.studyPrimaryButton} ${styles.studyFocusRing}`}
                                    >
                                        <RotateCcw className="h-4 w-4" aria-hidden="true" /> Restart deck
                                    </button>
                                </div>
                            ) : currentCard ? (
                                <>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setFlipStarted(true);
                                            setProgress({ materialId, cardIndex, showAnswer: !showAnswer, complete: false });
                                        }}
                                        className={`h-[20rem] w-full max-w-7xl rounded-3xl text-center ${styles.studyFocusRing} sm:h-[25rem]`}
                                        style={{ perspective: "1000px" }}
                                        aria-label={showAnswer ? "Show question" : "Reveal answer"}
                                        aria-pressed={showAnswer}
                                    >
                                        <span className={`relative block h-full w-full [transform-style:preserve-3d] ${showAnswer ? (flipStarted ? "flashcard-flipper-back" : "[transform:rotateY(180deg)]") : (flipStarted ? "flashcard-flipper-front" : "")}`}>
                                            <span className={`absolute inset-0 flex flex-col items-center rounded-3xl border px-6 pb-6 pt-8 text-center shadow-sm [backface-visibility:hidden] sm:px-12 sm:pb-8 ${styles.border} ${styles.secondaryBg} ${styles.secondaryBgHover}`}>
                                                <span className={`shrink-0 text-sm ${styles.studyMutedText}`}>Question</span>
                                                <span className="flex min-h-0 w-full flex-1 items-center justify-center overflow-y-auto py-4 font-serif text-2xl font-semibold leading-relaxed sm:text-3xl">{currentCard.question}</span>
                                                <span className={`shrink-0 text-sm ${styles.studyMutedText}`}>Tap or press Space to flip</span>
                                            </span>
                                            <span className={`absolute inset-0 flex flex-col items-center rounded-3xl border px-6 pb-6 pt-8 text-center shadow-sm [backface-visibility:hidden] [transform:rotateY(180deg)] sm:px-12 sm:pb-8 ${styles.border} ${styles.secondaryBg}`}>
                                                <span className={`shrink-0 text-sm ${styles.studyMutedText}`}>Answer</span>
                                                <span className="flex min-h-0 w-full flex-1 items-center justify-center overflow-y-auto py-4 font-serif text-2xl font-semibold leading-relaxed sm:text-3xl">{currentCard.answer}</span>
                                                <span className={`shrink-0 text-sm ${styles.studyMutedText}`}>Tap or press Space to flip back</span>
                                            </span>
                                        </span>
                                    </button>
                                    {showAnswer && (
                                        <div className="mt-3 flex flex-wrap justify-center gap-2" role="group" aria-label="Rate this flashcard">
                                            <button
                                                type="button"
                                                aria-pressed={cardRating === "got-it"}
                                                onClick={() => rateCard("got-it")}
                                                className={`min-h-10 rounded-lg border px-4 text-sm font-medium ${styles.studyFocusRing} ${cardRating === "got-it" ? styles.studySuccess : styles.studyGhostButton}`}
                                            >
                                                Got it
                                            </button>
                                            <button
                                                type="button"
                                                aria-pressed={cardRating === "review-again"}
                                                onClick={() => rateCard("review-again")}
                                                className={`min-h-10 rounded-lg border px-4 text-sm font-medium ${styles.studyFocusRing} ${cardRating === "review-again" ? styles.studyDanger : styles.studyGhostButton}`}
                                            >
                                                Review again
                                            </button>
                                        </div>
                                    )}
                                    {activityError && <p role="alert" className={`mt-3 text-center text-sm ${styles.studyDanger}`}>{activityError}</p>}
                                    <div className="mt-4 grid gap-2 sm:gap-4 grid-cols-4">

                                        <button
                                            type="button"
                                            disabled={cardIndex === 0}
                                            aria-label="Previous card"
                                            title="Previous card"
                                            onClick={() => moveTo(cardIndex - 1)}
                                            className={`flex p-2.5 items-center justify-center rounded-xl ${styles.blueBg2} ${styles.blueBg2hover} ${styles.studyFocusRing} disabled:cursor-not-allowed disabled:opacity-40`}
                                        >
                                            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                                        </button>

                                        <button
                                            type="button"
                                            aria-label="Shuffle cards"
                                            title="Shuffle cards"
                                            onClick={shuffle}
                                            className={`flex p-2.5 items-center justify-center rounded-xl ${styles.buttonFrost} ${styles.studyFocusRing}`}
                                        >
                                            <Shuffle className="h-5 w-5" aria-hidden="true" />
                                        </button>

                                        <button
                                            type="button"
                                            aria-label="Restart flashcards"
                                            title="Restart flashcards"
                                            onClick={restart}
                                            className={`flex p-2.5 items-center justify-center rounded-xl ${styles.buttonFrost} ${styles.studyFocusRing}`}
                                        >
                                            <RotateCcw className="h-5 w-5" aria-hidden="true" />
                                        </button>

                                        <button
                                            type="button"
                                            aria-label={cardIndex === cardIndices.length - 1 ? "Complete study round" : "Next card"}
                                            title={cardIndex === cardIndices.length - 1 ? "Complete study round" : "Next card"}
                                            onClick={() => cardIndex === cardIndices.length - 1 ? completeRound() : moveTo(cardIndex + 1)}
                                            className={`flex p-2.5 items-center justify-center rounded-xl ${styles.blueBg2} ${styles.blueBg2hover} ${styles.studyFocusRing} disabled:cursor-not-allowed disabled:opacity-40`}
                                        >
                                            {cardIndex === cardIndices.length - 1 ? <Check className="h-5 w-5" aria-hidden="true" /> : <ChevronRight className="h-5 w-5" aria-hidden="true" />}
                                        </button>

                                    </div>

                                </>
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

