import { useEffect, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Play, RotateCcw, Timer } from "lucide-react";
import Styling from "../../components/theme/Styling";
import FlashcardStudyNav from "../../components/utils/study tools/FlashcardStudyNav";
import useDialogFocus from "../../components/utils/study tools/useDialogFocus";
import { formatRecallTime, getRecallChallenge } from "../../features/recall-rush/recallRushHelpers";
import { useRecallRush } from "../../features/recall-rush/useRecallRush";

function PixelHeart({ active }) {
    return (
        <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className={`h-6 w-6 transition-opacity ${active ? "opacity-100" : "opacity-20"}`}
            shapeRendering="crispEdges"
        >
            <path
                fill={active ? "#ef4444" : "#7f1d1d"}
                d="M2 5h3V2h6v3h2V2h6v3h3v7h-3v3h-3v3h-3v3h-2v-3H9v-3H6v-3H2z"
            />
        </svg>
    );
}

function statusLabel(status) {
    return ({
        completed: "Completed",
        "out-of-lives": "Out of lives",
        "time-up": "Time expired",
        abandoned: "Left early",
    })[status] || status;
}

function AttemptHistory({ attempts, styles, onRetry }) {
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

export default function RecallRushPage() {
    const styles = Styling();
    const location = useLocation();
    const navigate = useNavigate();
    const retryStartedRef = useRef("");
    const {
        active,
        answerInput,
        blocker,
        cancelLeave,
        confirmLeave,
        correctCount,
        currentChallenge,
        currentResponse,
        elapsedSeconds,
        gradingAnswer,
        gradingError,
        history,
        leaveError,
        loading,
        loadError,
        material,
        materials,
        remainingSeconds,
        retrySave,
        saveError,
        saveState,
        session,
        setAnswerInput,
        startFullAttempt,
        startRetry,
        submitAnswer,
        nextQuestion,
    } = useRecallRush();
    useEffect(() => {
        const retryAttempt = location.state?.retryAttempt;
        if (!material || !retryAttempt || retryStartedRef.current === retryAttempt.sessionId) return;
        retryStartedRef.current = retryAttempt.sessionId;
        startRetry(retryAttempt);
    }, [location.state, material, startRetry]);
    const responses = session?.responses || [];
    const incorrectCount = responses.filter((response) => !response.isCorrect).length;
    const accuracy = responses.length ? Math.round((correctCount / responses.length) * 100) : 0;
    const missed = responses.filter((response) => !response.isCorrect);
    const leaveDialogRef = useRef(null);
    useDialogFocus(leaveDialogRef, cancelLeave, saveState === "saving" || gradingAnswer, blocker.state === "blocked");

    return (
        <div className={`study-tools-motion mx-auto w-full max-w-5xl space-y-6 ${styles.primaryText}`}>
            <header className={`flex flex-wrap items-start justify-between gap-3 border-b pb-5 ${styles.border}`}>
                <div>
                    <h1 className="font-serif text-2xl font-semibold sm:text-3xl md:text-4xl">Recall Rush</h1>
                    <p className={`mt-2 max-w-2xl text-sm ${styles.secondaryText}`}>
                        Recall each answer from your saved flashcards. You have 10 lives and one minute per question.
                    </p>
                </div>
                <Link to="/study-tools" className={`rounded-lg border px-3 py-2 text-sm ${styles.border} ${styles.buttonFrost}`}>
                    Study Tools
                </Link>
            </header>
            <FlashcardStudyNav activeMode="recall-rush" materialId={material?.id} styles={styles} />

            {loading && <p role="status" className={styles.secondaryText}>Loading Recall Rush...</p>}
            {loadError && <p role="alert" className={`rounded-lg border p-4 text-sm ${styles.studyDanger}`}>{loadError}</p>}

            {!material && !loading && !loadError && (
                <>
                    <section className={`rounded-xl border p-4 sm:p-5 ${styles.border} ${styles.secondaryBg}`} aria-labelledby="recall-decks-heading">
                        <h2 id="recall-decks-heading" className="text-lg font-semibold">Choose a flashcard set</h2>
                        <p className={`mt-1 text-sm ${styles.secondaryText}`}>Each new attempt shuffles the cards and starts with 10 lives.</p>
                        {materials.length ? (
                            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                                {materials.map((deck) => (
                                    <li key={deck.id} className={`flex items-center justify-between gap-3 rounded-lg border p-3 ${styles.border}`}>
                                        <div className="min-w-0">
                                            <h3 className="truncate text-sm font-semibold">{deck.title}</h3>
                                            <p className={`mt-1 text-xs ${styles.secondaryText}`}>{deck.cards?.length || 0} questions</p>
                                        </div>
                                        <button
                                            type="button"
                                            disabled={!deck.cards?.length}
                                            onClick={() => navigate(`/recall-rush/${encodeURIComponent(deck.id)}`)}
                                            className={`inline-flex min-h-10 shrink-0 items-center gap-2 rounded-lg px-3 text-sm ${styles.buttonPrimary} disabled:opacity-50`}
                                        >
                                            <Play className="h-4 w-4" aria-hidden="true" /> Open
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <p className={`mt-4 text-sm ${styles.secondaryText}`}>
                                Create a flashcard deck in <Link to="/study-tools" className={styles.blueText}>Study Tools</Link> to begin.
                            </p>
                        )}
                    </section>

                    <section className={`rounded-xl border p-4 sm:p-5 ${styles.border} ${styles.secondaryBg}`} aria-labelledby="recall-history-heading">
                        <h2 id="recall-history-heading" className="text-lg font-semibold">History</h2>
                        <p className={`mt-1 text-sm ${styles.secondaryText}`}>Your previous Recall Rush attempts, saved across visits.</p>
                        {history.length ? (
                            <ol className="mt-3 space-y-3">
                                {history.map((attempt) => (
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
                </>
            )}

            {material && !loading && (
                <>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h2 className="text-xl font-semibold">{material.title}</h2>
                            <p className={`mt-1 text-sm ${styles.secondaryText}`}>{material.cards.length} available questions</p>
                        </div>
                        {!active && (
                            <button
                                type="button"
                                onClick={startFullAttempt}
                                disabled={!material.cards.length}
                                className={`inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-medium ${styles.buttonPrimary}`}
                            >
                                <Play className="h-4 w-4" aria-hidden="true" />
                                {session?.status ? "Start another shuffled attempt" : "Start Recall Rush"}
                            </button>
                        )}
                    </div>

                    {active && session && (
                        <section aria-label="Active Recall Rush session" className={`rounded-2xl border p-4 shadow-sm sm:p-6 ${styles.border} ${styles.secondaryBg}`}>
                            <div className="flex flex-wrap items-center justify-between gap-4">
                                <div className="flex flex-wrap gap-1" role="img" aria-label={`${session.lives} of 10 lives remaining`}>
                                    {Array.from({ length: 10 }, (_, index) => <PixelHeart key={index} active={index < session.lives} />)}
                                    <span className={`ml-2 self-center text-sm font-semibold ${styles.secondaryText}`}>{session.lives}/10</span>
                                </div>
                                <div className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold tabular-nums ${styles.border} ${remainingSeconds <= 60 ? styles.studyDanger : styles.secondaryText}`}>
                                    <Timer className="h-4 w-4" aria-hidden="true" />
                                    {formatRecallTime(remainingSeconds)}
                                </div>
                            </div>
                            <div className="mt-4">
                                <div role="progressbar" aria-label="Recall Rush progress" aria-valuemin={0} aria-valuemax={session.questionIndices.length} aria-valuenow={session.responses.length} className={`h-1.5 overflow-hidden rounded-full ${styles.stepTrack}`}>
                                    <div className={`h-full rounded-full ${styles.stepProgress}`} style={{ width: `${(session.responses.length / session.questionIndices.length) * 100}%` }} />
                                </div>
                                <p className={`mt-2 text-xs ${styles.secondaryText}`}>Question {session.currentIndex + 1} of {session.questionIndices.length} · {formatRecallTime(elapsedSeconds)} elapsed</p>
                            </div>
                            {currentChallenge && (
                                <>
                                    <div className={`mt-5 rounded-xl border p-5 sm:p-7 ${styles.border}`}>
                                        <p className={`text-xs font-semibold uppercase tracking-wide ${styles.blueText}`}>{currentChallenge.isReverse ? "Definition" : "Recall prompt"}</p>
                                        <p className="mt-3 font-serif text-xl font-semibold leading-relaxed sm:text-2xl">{currentChallenge.prompt}</p>
                                        <p className={`mt-3 text-sm ${styles.secondaryText}`}>Type the matching concept or answer from your study material.</p>
                                    </div>
                                    {currentResponse ? (
                                        <div className={`mt-4 rounded-xl border p-4 ${currentResponse.isCorrect ? styles.greenBorder : styles.redBorder}`} role="status">
                                            <p className="font-semibold">{currentResponse.isCorrect ? "Correct!" : "Not quite."}</p>
                                            <p className="mt-1 text-sm"><span className={styles.secondaryText}>Your answer: </span><strong>{currentResponse.answer || "No answer"}</strong></p>
                                            <p className="mt-1 text-sm"><span className={styles.secondaryText}>Correct answer: </span><strong>{currentChallenge.answer}</strong></p>
                                            <p className={`mt-1 text-sm ${styles.secondaryText}`}>Explanation: {currentChallenge.explanation}</p>
                                            {active && <button type="button" onClick={nextQuestion} className={`mt-4 min-h-10 rounded-lg px-4 text-sm font-medium ${styles.buttonPrimary}`}>{session.currentIndex === session.questionIndices.length - 1 ? "Finish attempt" : "Next question"}</button>}
                                        </div>
                                    ) : (
                                        <form onSubmit={submitAnswer} className="mt-4 space-y-3">
                                            {gradingError && <p role="alert" className={`rounded-lg border p-3 text-sm ${styles.studyDanger}`}>{gradingError}</p>}
                                            <label className="block text-sm font-medium">
                                                Your answer
                                                <input
                                                    autoFocus
                                                    value={answerInput}
                                                    onChange={(event) => setAnswerInput(event.target.value)}
                                                    maxLength={5000}
                                                    className={`mt-1.5 w-full rounded-lg border px-3 py-3 ${styles.studyInput}`}
                                                    autoComplete="off"
                                                    disabled={gradingAnswer}
                                                />
                                            </label>
                                            <button type="submit" disabled={!answerInput.trim() || gradingAnswer} className={`min-h-11 rounded-lg px-4 text-sm font-medium ${styles.buttonPrimary} disabled:opacity-50`}>{gradingAnswer ? "Checking your answer..." : "Submit answer"}</button>
                                        </form>
                                    )}
                                </>
                            )}
                        </section>
                    )}

                    {session?.status && (
                        <section className={`rounded-2xl border p-5 sm:p-7 ${styles.border} ${styles.secondaryBg}`} aria-labelledby="recall-results-heading">
                            <h2 id="recall-results-heading" className="font-serif text-2xl font-semibold">Recall Rush results</h2>
                            <p className={`mt-1 text-sm ${styles.secondaryText}`}>{statusLabel(session.status)}</p>
                            <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
                                {[
                                    ["Total score", `${correctCount}/${session.questionIndices.length}`],
                                    ["Correct answers", correctCount],
                                    ["Incorrect answers", incorrectCount],
                                    ["Remaining lives", `${session.lives}/10`],
                                    ["Time used", formatRecallTime(session.timeUsedSeconds ?? elapsedSeconds)],
                                    ["Accuracy", `${accuracy}%`],
                                ].map(([label, value]) => (
                                    <div key={label} className={`rounded-lg border p-3 ${styles.border}`}>
                                        <dt className={`text-xs ${styles.secondaryText}`}>{label}</dt>
                                        <dd className="mt-1 text-lg font-semibold">{value}</dd>
                                    </div>
                                ))}
                            </dl>
                            {missed.length > 0 && (
                                <div className="mt-5">
                                    <h3 className="font-semibold">Review missed answers</h3>
                                    <dl className="mt-2 space-y-2">
                                        {missed.map((response) => {
                                            const challenge = getRecallChallenge(material.cards[response.cardIndex]);
                                            return (
                                                <div key={response.cardIndex} className={`rounded-lg border p-3 text-sm ${styles.redBorder}`}>
                                                    <dt className="font-medium">{challenge.prompt}</dt>
                                                    <dd className={`mt-1 ${styles.secondaryText}`}>Your answer: {response.answer || "No answer"}</dd>
                                                    <dd className={`mt-1 ${styles.secondaryText}`}>Correct answer: {challenge.answer}</dd>
                                                    <dd className={`mt-1 ${styles.secondaryText}`}>Explanation: {challenge.explanation}</dd>
                                                </div>
                                            );
                                        })}
                                    </dl>
                                </div>
                            )}
                            {saveError && <p role="alert" className={`mt-4 rounded-lg border p-3 text-sm ${styles.studyDanger}`}>Could not save this attempt: {saveError}</p>}
                            <div className="mt-5 flex flex-wrap gap-2">
                                {missed.length > 0 && (
                                    <button type="button" onClick={() => startRetry({ answers: responses })} className={`min-h-10 rounded-lg px-4 text-sm ${styles.buttonFrost}`}>
                                        <RotateCcw className="mr-2 inline h-4 w-4" aria-hidden="true" /> Retry missed questions
                                    </button>
                                )}
                                <button type="button" onClick={startFullAttempt} className={`min-h-10 rounded-lg px-4 text-sm ${styles.buttonPrimary}`}>Start another shuffled attempt</button>
                                <Link to="/recall-rush" className={`inline-flex min-h-10 items-center rounded-lg border px-4 text-sm ${styles.border} ${styles.buttonFrost}`}>History and decks</Link>
                            </div>
                            {saveState === "error" && (
                                <button type="button" onClick={retrySave} className={`mt-3 text-sm underline ${styles.blueText}`}>Retry saving this attempt</button>
                            )}
                            {saveState === "saved" && <p role="status" className={`mt-3 text-xs ${styles.secondaryText}`}>Attempt saved to history.</p>}
                        </section>
                    )}

                    <section className={`rounded-xl border p-4 sm:p-5 ${styles.border} ${styles.secondaryBg}`} aria-labelledby="deck-history-heading">
                        <h2 id="deck-history-heading" className="text-lg font-semibold">History</h2>
                        <AttemptHistory attempts={history} styles={styles} onRetry={startRetry} />
                    </section>
                </>
            )}

            {blocker.state === "blocked" && (
                <div className="modal-overlay" role="presentation">
                    <section ref={leaveDialogRef} tabIndex={-1} role="alertdialog" aria-modal="true" aria-labelledby="recall-leave-title" className={`w-full max-w-md rounded-xl border p-5 ${styles.border} ${styles.secondaryBg}`}>
                        <h2 id="recall-leave-title" className="font-semibold">Leave Recall Rush?</h2>
                        <p className={`mt-2 text-sm ${styles.secondaryText}`}>Leaving this page will end your active attempt. Any unfinished progress may be lost.</p>
                        {leaveError && <p role="alert" className={`mt-3 text-sm ${styles.studyDanger}`}>{leaveError}</p>}
                        <div className="mt-5 flex justify-end gap-2">
                            <button type="button" disabled={saveState === "saving" || gradingAnswer} onClick={cancelLeave} className={`min-h-10 rounded-lg px-4 text-sm ${styles.buttonFrost} disabled:opacity-50`}>Stay on Page</button>
                            <button type="button" disabled={saveState === "saving" || gradingAnswer} onClick={confirmLeave} className={`min-h-10 rounded-lg px-4 text-sm ${styles.buttonRed} disabled:opacity-50`}>{gradingAnswer ? "Checking answer..." : saveState === "saving" ? "Saving..." : "Leave Anyway"}</button>
                        </div>
                    </section>
                </div>
            )}
        </div>
    );
}
