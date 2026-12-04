import { ChevronLeft, ChevronRight } from "lucide-react";

export default function FlashcardCard({
    cardIndex,
    cardIndices,
    cardRating,
    completeRound,
    currentCard,
    flipCard,
    flipStarted,
    moveTo,
    rateCard,
    showAnswer,
    styles,
}) {
    const nextCard = () => cardIndex === cardIndices.length - 1
        ? completeRound()
        : moveTo(cardIndex + 1);

    return (
        <>
            <button
                type="button"
                onClick={flipCard}
                className={`relative h-[44vh] min-h-[20rem] max-h-[34rem] w-full max-w-7xl rounded-2xl text-center ${styles.studyFocusRing}`}
                style={{ perspective: "1000px" }}
                aria-label={showAnswer ? "Show question" : "Reveal answer"}
                aria-pressed={showAnswer}
            >
                <span className={`relative block h-full w-full [transform-style:preserve-3d] ${showAnswer ? (flipStarted ? "flashcard-flipper-back" : "[transform:rotateY(180deg)]") : (flipStarted ? "flashcard-flipper-front" : "")}`}>
                    <span className={`absolute inset-0 flex flex-col items-center rounded-2xl border px-5 py-6 text-center shadow-sm [backface-visibility:hidden] sm:px-10 sm:py-8 ${styles.border} ${styles.secondaryBg} ${styles.secondaryBgHover}`}>
                        <span className={`shrink-0 text-sm font-medium ${styles.studyMutedText}`}>Question</span>
                        <span className="flex min-h-0 w-full flex-1 items-center justify-center overflow-y-auto py-4">
                            <span className="w-full max-w-xl whitespace-pre-wrap break-words font-serif text-xl font-medium leading-relaxed sm:text-2xl">{currentCard.question}</span>
                        </span>
                        <span className={`shrink-0 text-xs sm:text-sm ${styles.studyMutedText}`}>Tap the card to reveal the answer</span>
                    </span>
                    <span className={`absolute inset-0 flex flex-col items-center rounded-2xl border px-5 py-6 text-center shadow-sm [backface-visibility:hidden] [transform:rotateY(180deg)] sm:px-10 sm:py-8 ${styles.border} ${styles.secondaryBg}`}>
                        <span className={`shrink-0 text-sm font-medium ${styles.studyMutedText}`}>Answer</span>
                        <span className="flex min-h-0 w-full flex-1 items-center justify-center overflow-y-auto py-4">
                            <span className="w-full max-w-xl whitespace-pre-wrap break-words font-serif text-xl font-medium leading-relaxed sm:text-2xl">{currentCard.answer}</span>
                        </span>
                        <span className={`shrink-0 text-xs sm:text-sm ${styles.studyMutedText}`}>Tap the card to see the question</span>
                    </span>
                </span>
                {cardRating && (
                    <span
                        className={`absolute right-4 top-4 z-10 rounded-full border px-3 py-1 text-xs font-semibold shadow-sm ${
                            cardRating === "got-it"
                                ? `${styles.greenBorder} ${styles.greenBg2} ${styles.greenText}`
                                : `${styles.yellowBorder} ${styles.yellowBg2} ${styles.yellowText}`
                        }`}
                    >
                        {cardRating === "got-it" ? "Got it" : "Review again"}
                    </span>
                )}
            </button>
            <p role="status" aria-live="polite" className="sr-only">
                {cardRating
                    ? `Marked ${cardRating === "got-it" ? "Got it" : "Review again"}.`
                    : showAnswer ? "Answer revealed" : "Question shown"}
            </p>

            <div className="mt-4 grid w-full max-w-7xl grid-cols-2 gap-2" role="group" aria-label="Self-rate your recall">
                <button
                    type="button"
                    disabled={!showAnswer || Boolean(cardRating)}
                    aria-pressed={cardRating === "review-again"}
                    onClick={() => rateCard("review-again")}
                    className={`text-sm font-semibold inline-flex gap-2 cursor-pointer items-center justify-center px-4 py-2 rounded-lg border text-center ${styles.yellowText} ${styles.yellowBorder} ${styles.yellowBg2} ${styles.yellowBg2hover} disabled:cursor-not-allowed disabled:opacity-40`}
                >
                    Review again
                </button>
                <button
                    type="button"
                    disabled={!showAnswer || Boolean(cardRating)}
                    aria-pressed={cardRating === "got-it"}
                    onClick={() => rateCard("got-it")}
                    className={`text-sm font-semibold inline-flex gap-2 items-center justify-center px-4 py-2 rounded-lg border text-center ${styles.greenText} ${styles.greenBorder} ${styles.greenBg2} ${styles.greenBg2Hover} disabled:cursor-not-allowed disabled:opacity-40`}
                >
                    Got it
                </button>
            </div>

            <div className="mt-4 flex w-full max-w-7xl items-center justify-between gap-3" role="group" aria-label="Card navigation">
                <button
                    type="button"
                    disabled={cardIndex === 0}
                    aria-label="Previous card"
                    onClick={() => moveTo(cardIndex - 1)}
                    className={`text-sm font-semibold inline-flex gap-2 items-center px-4 py-2 rounded-lg ${styles.buttonFrost}  disabled:cursor-not-allowed disabled:opacity-40`}
                >
                    <ChevronLeft className="mr-1 inline h-4 w-4" aria-hidden="true" />
                    Previous
                </button>
                <button
                    type="button"
                    aria-label={cardIndex === cardIndices.length - 1 ? "Complete study round" : "Next card"}
                    onClick={nextCard}
                    className={`text-sm font-semibold inline-flex gap-2 items-center px-4 py-2 rounded-lg disabled:cursor-not-allowed disabled:opacity-40
                            ${cardIndex === cardIndices.length - 1 ? styles.buttonPrimary : styles.buttonFrost}
                        `}
                >
                    {cardIndex === cardIndices.length - 1 ? "Finish round" : "Next card"}
                    <ChevronRight className="ml-1 inline h-4 w-4" aria-hidden="true" />
                </button>
            </div>
            <p className={`mt-1 text-center text-xs ${styles.studyMutedText}`}>
                Keyboard: On the card, Space or Enter flips · ← / → moves between cards
            </p>
        </>
    );
}
