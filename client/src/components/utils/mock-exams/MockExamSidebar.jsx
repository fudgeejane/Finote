import { formatAttemptDate, isAnswerComplete } from "../../../features/mock-exams/mockExamHelpers";

export default function MockExamSidebar({
    material,
    styles,
    answeredCount,
    answers,
    activeQuestion,
    isCurrentQuestionAnswered,
    goToQuestion,
    attempts,
    viewedAttemptKey,
    setViewedAttemptKey,
    submitted,
    viewedAttempt,
    displayScore,
    displayCorrectCount,
    gradableQuestions,
    retake,
    makeFlashcards,
}) {
    return (
        <aside className="order-2 space-y-2.5 lg:sticky lg:top-20 lg:order-1" aria-label="Exam overview">
            <section className={`rounded-lg border p-4 ${styles.border} ${styles.secondaryBg}`} aria-label="Question progress">
                <div className="flex items-center justify-between text-sm">
                    <span className={`font-medium ${styles.blueText}`}>Questions</span>
                    <span className={styles.studyMutedText}>{answeredCount}/{material.questions.length} answered</span>
                </div>
                <div
                    role="progressbar"
                    aria-label="Exam completion"
                    aria-valuemin={0}
                    aria-valuemax={material.questions.length}
                    aria-valuenow={answeredCount}
                    className={`mt-3 h-1.5 overflow-hidden rounded-full ${styles.stepTrack}`}
                >
                    <div
                        className={`h-full rounded-full transition-[width] duration-150 motion-reduce:transition-none ${styles.stepProgress}`}
                        style={{ width: `${material.questions.length ? (answeredCount / material.questions.length) * 100 : 0}%` }}
                    />
                </div>
                <nav className="mt-4 grid grid-cols-5 gap-1 sm:grid-cols-6" aria-label="Question navigator">
                    {material.questions.map((question, index) => {
                        const key = question.id || question.prompt;
                        const isAnswered = isAnswerComplete(question, answers[key]);
                        const isCurrent = activeQuestion === index;
                        const blockedAhead = index > activeQuestion && !isCurrentQuestionAnswered;
                        return (
                            <button
                                key={key}
                                type="button"
                                disabled={blockedAhead}
                                aria-current={isCurrent ? "step" : undefined}
                                aria-label={`Go to question ${index + 1}, ${isAnswered ? "answered" : "not answered"}${blockedAhead ? ", answer the current question first" : ""}`}
                                onClick={() => goToQuestion(index)}
                                className={`flex h-10 items-center justify-center rounded-lg border text-sm font-semibold ${isCurrent ? styles.studySelected : isAnswered ? styles.studySuccess : `${styles.border} ${styles.secondaryText} ${styles.secondaryBgHover}`} ${styles.studyFocusRing} disabled:cursor-not-allowed disabled:opacity-40`}
                            >
                                {index + 1}
                            </button>
                        );
                    })}
                </nav>

                {attempts.length > 0 && (
                    <details className="mt-4">
                        <summary className="cursor-pointer text-xs font-medium hover:text-blue-500 hover:underline">
                            Past attempts ({attempts.length})
                        </summary>
                        <ol className="mt-2 space-y-2 text-sm">
                            {[...attempts].reverse().map((attempt, index) => {
                                const attemptIndex = attempts.length - index - 1;
                                const attemptKey = `${attempt.completedAt}-${attemptIndex}`;
                                const isSelected = viewedAttemptKey === attemptKey;
                                return (
                                    <li key={attemptKey}>
                                        <button
                                            type="button"
                                            onClick={() => setViewedAttemptKey(attemptKey)}
                                            aria-pressed={isSelected}
                                            className={`w-full rounded-lg border p-2 text-left ${styles.border} ${isSelected ? styles.studySelected : styles.secondaryBgHover} ${styles.studyFocusRing}`}
                                        >
                                            <span className="block">{formatAttemptDate(attempt.completedAt)}</span>
                                            <span className={`mt-1 block text-xs ${styles.studyMutedText}`}>
                                                {attempt.score === null ? "Self-review" : `${attempt.score}%`} · View answers
                                            </span>
                                        </button>
                                    </li>
                                );
                            })}
                        </ol>
                    </details>
                )}
            </section>

            {(submitted || viewedAttempt) && (
                <section className={`rounded-lg border p-4 ${styles.border} ${styles.secondaryBg}`} aria-labelledby="sidebar-exam-results">
                    <h2 id="sidebar-exam-results" className={`font-semibold ${styles.blueText}`}>Exam results</h2>
                    <p className="mt-2 text-xl font-semibold">{displayScore === null ? "Self-review" : `${displayScore}%`}</p>
                    {displayScore !== null && (
                        <p className={`mt-1 text-sm ${styles.secondaryText}`}>
                            {displayCorrectCount} of {gradableQuestions.length} graded correct
                        </p>
                    )}
                    <button
                        type="button"
                        onClick={retake}
                        className={`mt-4 min-h-10 w-full rounded-lg px-3 text-sm font-medium ${styles.buttonFrost}`}
                    >
                        Retake exam
                    </button>
                    {submitted && !viewedAttempt && (
                        <button
                            type="button"
                            onClick={makeFlashcards}
                            className={`mt-2 min-h-10 w-full rounded-lg px-3 text-sm font-medium ${styles.studyGhostButton} ${styles.studyFocusRing}`}
                        >
                            Make flashcards from missed answers
                        </button>
                    )}
                </section>
            )}
        </aside>
    );
}
