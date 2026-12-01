import { Link } from "react-router-dom";
import { RotateCcw } from "lucide-react";
import { formatRecallTime } from "../../../features/recall-rush/recallRushHelpers";
import { statusLabel } from "./recallRushStatus";

export function RecallRushAttemptHistory({ attempts, styles, onRetry }) {
    if (!attempts.length) {
        return <p className={`mt-3 text-sm ${styles.secondaryText}`}>Your completed attempts will appear here.</p>;
    }

    return (
        <ol className="mt-3 space-y-3">
            {attempts.map((attempt) => (
                <li key={attempt.sessionId} className={`rounded-xl border p-4 ${styles.border} ${styles.secondaryBg}`}>
                    <details>
                        <summary className="cursor-pointer list-inside text-sm font-medium">
                            <span>{new Date(attempt.completedAt).toLocaleString()}</span>
                            <span className={`ml-2 font-normal ${styles.secondaryText}`}>
                                {attempt.score}/{attempt.totalQuestions} · {attempt.accuracy}% · {formatRecallTime(attempt.timeUsedSeconds)} · {attempt.remainingLives}/10 lives · {statusLabel(attempt.status)}
                            </span>
                        </summary>
                        <dl className="mt-3 space-y-2">
                            {attempt.answers.map((answer) => (
                                <div
                                    key={`${attempt.sessionId}-${answer.cardIndex}`}
                                    className={`rounded-lg border p-3 text-sm ${answer.isCorrect ? styles.greenBorder : styles.redBorder}`}
                                >
                                    <dt className="font-medium">{answer.question}</dt>
                                    <dd className={`mt-1 ${styles.secondaryText}`}>
                                        Your answer: {answer.submittedAnswer || "No answer"}
                                    </dd>
                                    <dd className={`mt-1 ${styles.secondaryText}`}>
                                        Correct answer: {answer.correctAnswer}
                                    </dd>
                                    {answer.explanation && <dd className={`mt-1 ${styles.secondaryText}`}>Explanation: {answer.explanation}</dd>}
                                </div>
                            ))}
                        </dl>
                        {attempt.answers.some((answer) => !answer.isCorrect) && onRetry && (
                            <button
                                type="button"
                                onClick={() => onRetry(attempt)}
                                className={`mt-3 inline-flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm ${styles.buttonPrimary}`}
                            >
                                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                                Retry missed questions
                            </button>
                        )}
                    </details>
                </li>
            ))}
        </ol>
    );
}

export default function RecallRushHistory({ attempts, styles }) {
    return (
        <section className={`rounded-xl border p-4 sm:p-5 ${styles.border} ${styles.secondaryBg}`} aria-labelledby="recall-history-heading">
            <h2 id="recall-history-heading" className="text-lg font-semibold">History</h2>
            <p className={`mt-1 text-sm ${styles.secondaryText}`}>Your previous Recall Rush attempts, saved across visits.</p>
            {attempts.length ? (
                <ol className="mt-3 space-y-3">
                    {attempts.map((attempt) => (
                        <li key={`${attempt.materialId}-${attempt.sessionId}`} className={`rounded-xl border p-4 ${styles.border} ${styles.secondaryBg}`}>
                            <details>
                                <summary className="cursor-pointer list-inside text-sm font-medium">
                                    {attempt.materialTitle} · {new Date(attempt.completedAt).toLocaleString()}
                                    <span className={`ml-2 font-normal ${styles.secondaryText}`}>
                                        {attempt.score}/{attempt.totalQuestions} · {attempt.accuracy}% · {formatRecallTime(attempt.timeUsedSeconds)} · {attempt.remainingLives}/10 lives · {statusLabel(attempt.status)}
                                    </span>
                                </summary>
                                <dl className="mt-3 space-y-2">
                                    {attempt.answers.map((answer) => (
                                        <div key={`${attempt.sessionId}-${answer.cardIndex}`} className={`rounded-lg border p-3 text-sm ${answer.isCorrect ? styles.greenBorder : styles.redBorder}`}>
                                            <dt className="font-medium">{answer.question}</dt>
                                            <dd className={`mt-1 ${styles.secondaryText}`}>Your answer: {answer.submittedAnswer || "No answer"}</dd>
                                            <dd className={`mt-1 ${styles.secondaryText}`}>Correct answer: {answer.correctAnswer}</dd>
                                            {answer.explanation && <dd className={`mt-1 ${styles.secondaryText}`}>Explanation: {answer.explanation}</dd>}
                                        </div>
                                    ))}
                                </dl>
                                {attempt.answers.some((answer) => !answer.isCorrect) && (
                                    <Link
                                        to={`/recall-rush/${encodeURIComponent(attempt.materialId)}`}
                                        state={{ retryAttempt: attempt }}
                                        className={`mt-3 inline-flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm ${styles.buttonPrimary}`}
                                    >
                                        <RotateCcw className="h-4 w-4" aria-hidden="true" /> Retry missed questions
                                    </Link>
                                )}
                            </details>
                        </li>
                    ))}
                </ol>
            ) : (
                <p className={`mt-3 text-sm ${styles.secondaryText}`}>No Recall Rush attempts yet.</p>
            )}
        </section>
    );
}
