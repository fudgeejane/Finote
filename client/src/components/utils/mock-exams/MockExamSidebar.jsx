import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";
import {
    formatAttemptDate,
    isAnswerComplete,
    isAnswerCorrect,
} from "../../../features/mock-exams/mockExamHelpers";

function formatRemainingTime(seconds) {
    const minutes = Math.floor(seconds / 60);
    const remainder = seconds % 60;
    return `${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
}

export default function MockExamSidebar({
    material,
    styles,
    answeredCount,
    answers,
    viewedAnswers,
    attempts,
    viewedAttemptKey,
    setViewedAttemptKey,
    submitted,
    viewedAttempt,
    isRetakeInProgress,
    displayScore,
    displayCorrectCount,
    gradableQuestions,
    hasStarted,
    remainingSeconds,
    timeUsedSeconds,
    retake,
}) {
    const formatCounts = material.questions.reduce((counts, question) => {
        counts.set(question.type, (counts.get(question.type) || 0) + 1);
        return counts;
    }, new Map());
    const resultAnswers = viewedAttempt ? viewedAnswers : answers;
    const incorrectCount = gradableQuestions.filter((question) => {
        const answer = resultAnswers[question.id || question.prompt];
        return isAnswerComplete(question, answer) && !isAnswerCorrect(question, answer);
    }).length;

    return (
        <aside className="order-1 space-y-2.5 lg:sticky lg:top-4" aria-label="Exam overview">
            <section className={`rounded-xl border p-6 ${styles.border} ${styles.secondaryBg}`}>
                <div className={`border-b pb-4 ${styles.border}`}>
                <Link
                    to="/mock-exams"
                    className={`inline-flex items-center gap-2 text-sm font-semibold px-4 py-2 rounded-lg ${styles.buttonFrost}`}
                >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    Back 
                </Link>
                </div>
                <h2 className="mt-4 break-words font-serif text-xl font-semibold">{material.title}</h2>
                {material.description && (
                    <p className={`mt-2 text-sm leading-5 ${styles.secondaryText}`}>{material.description}</p>
                )}
                <p className={`mt-2 text-sm leading-5 `}>
                    {!hasStarted && !submitted
                        ? "The timer begins only when you click Start Exam."
                        : submitted
                            ? "Review your answers and results below."
                            : "Answer the questions and submit when you are finished."}
                </p>
                {hasStarted && !submitted && (
                    <div
                        role="timer"
                        aria-label={`${Math.floor(remainingSeconds / 60)} minutes and ${remainingSeconds % 60} seconds remaining`}
                        className={`mt-4 rounded-lg border px-3 py-2 text-sm font-semibold tabular-nums ${styles.border} ${remainingSeconds <= 60 ? styles.studyDanger : styles.primaryBg}`}
                    >
                        Time remaining <span className="ml-1">{formatRemainingTime(remainingSeconds)}</span>
                    </div>
                )}

                <section className={`border-t ${styles.border} pt-4 mt-4`} aria-label="Exam information">
                <h3 className={`font-semibold ${styles.blueText}`}>Exam information</h3>
                <dl className="mt-3 space-y-2 text-sm">
                    <div className="flex items-center justify-between gap-3">
                        <dt className={styles.secondaryText}>Total questions</dt>
                        <dd className="font-medium">{material.questions.length}</dd>
                    </div>
                </dl>
                <ul className="mt-3 space-y-2 text-sm">
                    {[...formatCounts].map(([type, count]) => (
                        <li key={type} className="flex items-center justify-between gap-3">
                            <span className={styles.secondaryText}>{type}</span>
                            <span className="font-medium">{count}</span>
                        </li>
                    ))}
                </ul>
            </section>

            {hasStarted && !submitted && !viewedAttempt && (
                <section className={`border-t ${styles.border} pt-4 mt-4`} aria-label="Question progress">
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
                </section>
            )}

             {(submitted || viewedAttempt) && (
                <section className={`border-t ${styles.border} pt-4 mt-4`} aria-labelledby="sidebar-exam-results">
                    <h2 id="sidebar-exam-results" className={`font-semibold ${styles.blueText}`}>Exam results</h2>
                    <p className="mt-2 text-xl font-semibold">{displayScore === null ? "Self-review" : `${displayScore}%`}</p>
                    <p className={`mt-1 text-sm ${styles.secondaryText}`}>
                        {displayCorrectCount} of {gradableQuestions.length} automatically graded correct
                    </p>
                    <div className={`mt-3 grid grid-cols-3 gap-1.5 border-y ${styles.border}`}>
                        {[
                            ["Correct", displayCorrectCount, styles.studySuccess],
                            ["Incorrect", incorrectCount, styles.studyDanger],
                            ["Time used", `${Number.isFinite(timeUsedSeconds) ? Math.floor(timeUsedSeconds / 60) : 0}:${String(Number.isFinite(timeUsedSeconds) ? timeUsedSeconds % 60 : 0).padStart(2, "0")}`, styles.studyMutedText],
                        ].map(([label, count]) => (
                            <div key={label} className={`  p-2 `}>
                                <p className={`text-[10px] ${styles.studyMutedText}`}>{label}</p>
                                <p className={`mt-1 text-base font-semibold `}>{count}</p>
                            </div>
                        ))}
                    </div>
                    <div className={`w-full mt-4 `}>
                       
                    {(!viewedAttempt || submitted || !hasStarted) && (
                        <button
                            type="button"
                            onClick={retake}
                            className={`w-full text-sm font-semibold rounded-lg px-4 py-2 ${styles.buttonPrimary}`}
                        >
                            Retake Exam
                        </button>
                    )}
                    </div>
                </section>
            )}

               {attempts.length > 0 && !isRetakeInProgress && (
                <section className={`border-t ${styles.border} pt-4 mt-4`} aria-label="Past attempts">
                    <details>
                        <summary className="cursor-pointer text-xs font-medium hover:text-blue-500 hover:underline">
                            Past attempts ({attempts.length})
                        </summary>
                        <ol className="mt-2 space-y-2 text-sm">
                            {[...attempts].reverse().map((attempt, index) => {
                                const attemptIndex = attempts.length - index - 1;
                                const attemptKey = `${attempt.completedAt}-${attemptIndex}`;
                                const isCurrentAttempt = submitted && !viewedAttempt && attemptIndex === attempts.length - 1;
                                const isSelected = viewedAttemptKey === attemptKey || isCurrentAttempt;
                                return (
                                    <li key={attemptKey}>
                                        <button
                                            type="button"
                                            onClick={() => setViewedAttemptKey(attemptKey)}
                                            aria-pressed={isSelected}
                                            className={`w-full rounded-lg border p-2 text-left ${styles.border} ${isSelected ? `${styles.secondaryBgActive} ${styles.border}` : styles.secondaryBgHover} ${styles.studyFocusRing}`}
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
                </section>
            )}

            </section>

            

            

         

           
        </aside>
    );
}
