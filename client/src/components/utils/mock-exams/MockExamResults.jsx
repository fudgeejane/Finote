import { CheckCircle2, CircleHelp, XCircle } from "lucide-react";
import {
    isAnswerComplete,
    isAnswerCorrect,
    isAutomaticallyGradable,
    normalizeAnswer,
    parseEnumerationAnswer,
    parseMatchingAnswer,
} from "../../../features/mock-exams/mockExamHelpers";

function AnswerValue({ question, value, styles }) {
    if (!String(value || "").trim()) {
        return <span className={styles.studyMutedText}>No answer</span>;
    }
    if (question.type === "Enumeration") {
        return (
            <ol className="list-inside list-decimal space-y-1">
                {parseEnumerationAnswer(value).map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}
            </ol>
        );
    }
    if (question.type === "Matching Type") {
        const matches = parseMatchingAnswer(value);
        return (
            <dl className="space-y-1">
                {(question.matchingTerms || []).map((term, index) => (
                    <div key={`${index}-${term}`}>
                        <dt className="inline font-medium">{term}: </dt>
                        <dd className="inline">{matches[String(index + 1)] || "No answer"}</dd>
                    </div>
                ))}
            </dl>
        );
    }
    return <span className="whitespace-pre-wrap">{value}</span>;
}

export default function MockExamResults({
    material,
    answers,
    styles,
    isPreviousAttempt,
    actionError,
    pendingSubmission,
    onRetrySubmission,
}) {
    const questions = material.questions || [];

    return (
        <section
            className={`overflow-hidden rounded-xl border ${styles.border} ${styles.secondaryBg}`}
            aria-labelledby="mock-exam-results-heading"
        >
            <header className="p-5 sm:p-6">
                <p className={`text-xs font-semibold uppercase tracking-wide ${styles.blueText}`}>
                    {isPreviousAttempt ? "Previous attempt" : "Exam complete"}
                </p>
                <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <h2 id="mock-exam-results-heading" className="font-serif text-2xl font-semibold">Answer review</h2>
                        <p className={`mt-1 text-sm ${styles.secondaryText}`}>
                            Review each answer and explanation below.
                        </p>
                    </div>
                    
                </div>
                {actionError && (
                    <p role="alert" className={`mt-4 rounded-lg p-3 text-sm ${styles.studyDanger}`}>
                        {actionError}
                        {pendingSubmission && (
                            <button type="button" className="ml-3 underline" onClick={onRetrySubmission}>Retry submission</button>
                        )}
                    </p>
                )}
            </header>

            {questions.map((question, index) => {
                const key = question.id || question.prompt;
                const answer = answers[key];
                const complete = isAnswerComplete(question, answer);
                const gradable = isAutomaticallyGradable(question);
                const correct = complete && gradable && isAnswerCorrect(question, answer);
                const status = !complete ? "Not answered" : !gradable ? "Self-review" : correct ? "Correct" : "Incorrect";
                const statusStyle = !complete || !gradable
                    ? `${styles.studyMutedText} ${styles.border}`
                    : correct ? `${styles.studySuccess} ${styles.greenBorder}` : `${styles.studyDanger} ${styles.redBorder}`;
                const matchingAnswers = parseMatchingAnswer(answer);

                return (
                    <article key={key} className={`border-t p-4 sm:p-6 ${styles.border}`}>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className={`text-xs font-semibold uppercase tracking-wide ${styles.blueText}`}>
                                Question {String(index + 1).padStart(2, "0")} · {question.type}
                            </p>
                            <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium ${statusStyle}`}>
                                {correct ? <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> : !complete || !gradable ? <CircleHelp className="h-3.5 w-3.5" aria-hidden="true" /> : <XCircle className="h-3.5 w-3.5" aria-hidden="true" />}
                                {status}
                            </span>
                        </div>
                        <p className="mt-3 text-sm leading-6">{question.prompt}</p>

                        {question.options ? (
                            <ul className="mt-4 space-y-2">
                                {question.options.map((option) => {
                                    const isCorrect = normalizeAnswer(option) === normalizeAnswer(question.answer);
                                    const isSelected = normalizeAnswer(option) === normalizeAnswer(answer);
                                    const choiceStyle = isCorrect
                                        ? `${styles.greenBg2} ${styles.greenBorder}`
                                        : isSelected ? `${styles.redBg2} ${styles.redBorder}` : `${styles.border} ${styles.primaryBg}`;
                                    return (
                                        <li key={option} className={`flex items-center justify-between gap-3 rounded-lg border p-3 text-sm ${choiceStyle}`}>
                                            <span>{option}</span>
                                            <span className="shrink-0 text-xs font-semibold">
                                                {isCorrect ? "Correct answer" : isSelected ? "Your answer" : ""}
                                            </span>
                                        </li>
                                    );
                                })}
                            </ul>
                        ) : question.type === "Matching Type" ? (
                            <dl className="mt-4 space-y-2">
                                {(question.matchingTerms || []).map((term, termIndex) => {
                                    const position = String(termIndex + 1);
                                    const expected = parseMatchingAnswer(question.answer)[position];
                                    const matchCorrect = Boolean(matchingAnswers[position]) && normalizeAnswer(matchingAnswers[position]) === normalizeAnswer(expected);
                                    return (
                                        <div key={`${position}-${term}`} className={`grid gap-2 rounded-lg border p-3 text-sm sm:grid-cols-[1fr_1fr] ${matchCorrect ? styles.greenBorder : styles.redBorder}`}>
                                            <dt>{term}</dt>
                                            <dd><span className={styles.studyMutedText}>Your match: </span>{matchingAnswers[position] || "No answer"}<br /><span className={styles.studyMutedText}>Correct: </span>{expected || "Not provided"}</dd>
                                        </div>
                                    );
                                })}
                            </dl>
                        ) : (
                            <div className="mt-4 grid gap-3 sm:grid-cols-2">
                                <div className={`rounded-lg border p-3 text-sm ${styles.border} ${styles.primaryBg}`}>
                                    <p className={`mb-2 text-xs font-semibold uppercase ${styles.studyMutedText}`}>Your answer</p>
                                    <AnswerValue question={question} value={answer} styles={styles} />
                                </div>
                                <div className={`rounded-lg border p-3 text-sm ${styles.border} ${styles.primaryBg}`}>
                                    <p className={`mb-2 text-xs font-semibold uppercase ${styles.studyMutedText}`}>{gradable ? "Correct answer" : "Suggested answer"}</p>
                                    <AnswerValue
                                        question={question}
                                        value={question.type === "Enumeration" ? JSON.stringify(question.answerItems || []) : question.answer}
                                        styles={styles}
                                    />
                                </div>
                            </div>
                        )}
                        {question.explanation && (
                            <p className={`mt-4 rounded-lg border p-3 text-sm leading-6 ${styles.border} ${styles.primaryBg}`}>
                                <strong>Explanation: </strong>{question.explanation}
                            </p>
                        )}
                    </article>
                );
            })}
        </section>
    );
}
