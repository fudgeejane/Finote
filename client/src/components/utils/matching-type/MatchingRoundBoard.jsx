import { Award, Clock3 } from "lucide-react";
import { useState } from "react";
import MatchingCard from "./MatchingCard";
import MatchingCompletionDialog from "./MatchingCompletionDialog";
import { formatElapsedTime } from "../../../features/matching-type/matchingTypeHelpers";

export default function MatchingRoundBoard({
    currentSection,
    currentSectionComplete,
    matchedPairs,
    totalPairs,
    attemptId,
    selectedTerm,
    selectedDefinition,
    wrongPair,
    roundComplete,
    attempts,
    elapsedSeconds,
    savingAttempt,
    saveError,
    onSelectTerm,
    onSelectDefinition,
    onRetrySave,
    onPlayAgain,
    styles,
}) {
    const [dismissedAttemptId, setDismissedAttemptId] = useState("");
    const completionDismissed = dismissedAttemptId === attemptId;
    const progressPercent = totalPairs ? Math.round((matchedPairs.size / totalPairs) * 100) : 0;

    const cardClassName = (cardIndex, side) => {
        const matched = matchedPairs.has(cardIndex);
        const incorrect = wrongPair?.[side === "term" ? "termIndex" : "definitionIndex"] === cardIndex;
        const selected = side === "term" ? selectedTerm === cardIndex : selectedDefinition === cardIndex;
        if (matched) return `${styles.greenBorder} ${styles.greenBg2}`;
        if (incorrect) return `${styles.redBorder} ${styles.redBg2}`;
        if (selected) return `${styles.blueBorder} bg-blue-500/10`;
        return `${styles.border} ${styles.secondaryBgHover}`;
    };

    return (
        <>
            <section aria-label="Matching round progress" className="space-y-4">
               

                <section className={`rounded-2xl border p-4 ${styles.border} ${styles.secondaryBg}`}>
                    <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
                        <div>
                            <p className={`text-xs font-semibold uppercase tracking-wide ${styles.blueText}`}>
                                Section {currentSection.index + 1} of {currentSection.count}
                            </p>
                            <h2 className="mt-1 text-lg font-semibold tracking-tight">Match each term with its definition</h2>
                        </div>
                        <p className={`text-sm ${styles.secondaryText}`}>
                            {currentSectionComplete
                                ? "Section complete"
                                : `${matchedPairs.size} of ${totalPairs} pairs matched`}
                        </p>
                    </div>

                    <div role="group" aria-label="Matching terms and definitions" className="grid auto-rows-fr grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                        {currentSection.cards.map((card) => {
                            const isTerm = card.cardType === "term";
                            const selected = isTerm
                                ? selectedTerm === card.cardIndex
                                : selectedDefinition === card.cardIndex;
                            const matched = matchedPairs.has(card.cardIndex);
                            const incorrect = wrongPair?.[isTerm ? "termIndex" : "definitionIndex"] === card.cardIndex;
                            return (
                                <MatchingCard
                                    key={`${card.cardType}-${card.cardIndex}`}
                                    card={card}
                                    selected={selected}
                                    matched={matched}
                                    incorrect={incorrect}
                                    disabled={matched || Boolean(wrongPair) || roundComplete}
                                    onSelect={() => (isTerm
                                        ? onSelectTerm(card.cardIndex)
                                        : onSelectDefinition(card.cardIndex))}
                                    className={cardClassName(card.cardIndex, card.cardType)}
                                    styles={styles}
                                />
                            );
                        })}
                    </div>

                    {currentSection.index < currentSection.count - 1 && (
                        <p role="status" aria-live="polite" className={`mt-6 pt-2 ${styles.border} border-t text-center text-xs ${styles.secondaryText}`}>
                            {currentSectionComplete
                                ? "Section complete. Moving to the next section…"
                                : "Match every pair in this section to unlock the next one."}
                        </p>
                    )}
                </section>
            </section>

            {roundComplete && !completionDismissed && (
                <MatchingCompletionDialog
                    matchedPairs={matchedPairs.size}
                    totalPairs={totalPairs}
                    attempts={attempts}
                    elapsedSeconds={elapsedSeconds}
                    savingAttempt={savingAttempt}
                    saveError={saveError}
                    onClose={() => setDismissedAttemptId(attemptId)}
                    onRetrySave={onRetrySave}
                    onPlayAgain={onPlayAgain}
                    styles={styles}
                />
            )}

            {roundComplete && completionDismissed && (
                <div className={`mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 ${styles.border} ${styles.secondaryBg}`}>
                    <div className="flex items-center gap-2">
                        <Award className={`h-5 w-5 ${styles.greenText}`} aria-hidden="true" />
                        <span className="font-semibold">Round complete</span>
                    </div>
                    <button
                        type="button"
                        onClick={() => setDismissedAttemptId("")}
                        className={`min-h-10 rounded-lg px-4 text-sm font-medium ${styles.buttonFrost} ${styles.studyFocusRing}`}
                    >
                        View results
                    </button>
                </div>
            )}
        </>
    );
}
