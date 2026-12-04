import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Check, CircleX, LoaderCircle, Play, RotateCcw, Timer } from "lucide-react";
import useDialogFocus from "../dialogs/useDialogFocus";
import {
    formatRecallTime,
    isRecallRushPassing,
    RECALL_RUSH_PASSING_ACCURACY,
} from "../../../features/recall-rush/recallRushHelpers";
import RecallRushHistory from "./RecallRushHistory";
import RecallRushLives from "./RecallRushLives";

const AUTO_ADVANCE_DELAY_SECONDS = 5;

function RecallRushAutoAdvanceNotice({
    isLastQuestion,
    nextQuestion,
    className,
    labelClassName,
    countdownClassName,
}) {
    const [seconds, setSeconds] = useState(AUTO_ADVANCE_DELAY_SECONDS);

    useEffect(() => {
        const deadline = Date.now() + AUTO_ADVANCE_DELAY_SECONDS * 1000;
        const timer = window.setTimeout(nextQuestion, AUTO_ADVANCE_DELAY_SECONDS * 1000);
        const countdown = window.setInterval(() => {
            setSeconds(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
        }, 250);
        return () => {
            window.clearTimeout(timer);
            window.clearInterval(countdown);
        };
    }, [nextQuestion]);

    return (
        <p aria-live="off" className={`inline-flex shrink-0 items-center gap-2 rounded-full px-3 py-1.5 ${className}`}>
            <span className={` font-medium ${labelClassName}`}>
                {isLastQuestion ? "Finish in" : "Next in"}
            </span>
            <span className={countdownClassName}>
                {seconds}s
            </span>
        </p>
    );
}

export default function RecallRushNoteWorkspace({
    active,
    answerInput,
    answerReview,
    blocker,
    cancelLeave,
    confirmLeave,
    correctCount,
    currentQuestion,
    currentResponse,
    discardingSession,
    elapsedSeconds,
    gradingAnswer,
    missed,
    note,
    noteHistory,
    preparationError,
    preparationProgress,
    questionTimeExpired,
    remainingSeconds,
    retrySave,
    retryTimedOutQuestion,
    saveState,
    session,
    setAnswerInput,
    startingAttempt,
    startCooldownSeconds,
    startFullAttempt,
    submitAnswer,
    nextQuestion,
    accuracy,
    styles,
}) {
    const leaveDialogRef = useRef(null);
    const answerInputRef = useRef(null);
    const feedbackRef = useRef(null);
    const resultsHeadingRef = useRef(null);

    useDialogFocus(
        leaveDialogRef,
        cancelLeave,
        saveState === "saving" || gradingAnswer || discardingSession,
        blocker.state === "blocked",
    );

    useEffect(() => {
        if (active && session) {
            if (currentResponse) feedbackRef.current?.focus();
            else answerInputRef.current?.focus();
        } else if (session?.status) {
            resultsHeadingRef.current?.focus();
        }
    }, [active, blocker.state, currentResponse, gradingAnswer, questionTimeExpired, session]);

    const isTrueFalseQuestion = currentQuestion?.type?.toLowerCase() === "true or false";
    const questionStatement = isTrueFalseQuestion
        ? currentQuestion.prompt.trim().replace(/\s*is this true or false\??$/i, "").trim()
        : currentQuestion?.prompt;
    const passed = isRecallRushPassing(accuracy);

    return (
        <>
            <div className="grid items-start gap-2.5 lg:grid-cols-[minmax(280px,0.42fr)_minmax(0,1fr)]">
                <aside className={`space-y-4 rounded-xl border p-6 shadow-sm lg:sticky lg:top-4
                    ${styles.border} ${styles.secondaryBg}`}>
                    <div className={`flex items-center justify-between gap-2.5 border-b ${styles.border} pb-4`}>
                        <Link
                            to={`/recall-rush?notebookId=${encodeURIComponent(note.notebookId)}`}
                            className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-4 py-2 text-sm font-semibold ${styles.buttonFrost}`}
                        >
                            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                            Back
                        </Link>
                        <RecallRushHistory
                            attempts={noteHistory}
                            styles={styles}
                            noteTitle={note.title}
                            compactButton
                        />
                    </div>
                    <section className="w-full" aria-labelledby="recall-challenge-heading">
                        <p className={`text-[11px] font-semibold uppercase tracking-wide ${styles.blueText}`}>
                            Recall Rush 
                        </p>
                        <h2
                            id="recall-challenge-heading"
                            className="mt-1 text-2xl font-semibold tracking-tight"
                        >
                            {note.title}
                        </h2>
                        <p className={`mt-3 text-sm leading-relaxed ${styles.primaryText}`}>
                            Questions use this note only. Each question has a 30-second timer; timeouts count as incorrect.
                            You’ll see the correct answer and explanation after each response.
                        </p>
                        {!note.hasContent && (
                            <p role="status" className={`mt-3 text-sm ${styles.studyDanger}`}>
                                Unavailable: this note has no readable content.
                            </p>
                        )}
                        {session?.status ? (
                            <section
                                aria-label="Submitted attempt score"
                                className={`mt-4 pt-4 border-t ${styles.border}`}
                            >
                                <div className="flex items-end justify-between gap-3">
                                    <div>
                                        <p className={`text-xs ${styles.secondaryText}`}>Your score</p>
                                        <p className="mt-1 text-3xl font-semibold tabular-nums tracking-tight">
                                            {correctCount}/{session.questionIndices.length}
                                        </p>
                                    </div>
                                    <p className={`pb-1 text-sm font-semibold tabular-nums ${styles.secondaryText}`}>
                                        {accuracy}% accuracy
                                    </p>
                                </div>
                                <p className={`mt-2 text-sm font-semibold ${passed ? styles.greenText : styles.redText}`}>
                                    {passed ? "Passed" : "Not passed"}
                                    <span className={`ml-1 font-normal ${styles.secondaryText}`}>
                                        · {RECALL_RUSH_PASSING_ACCURACY}% passing score
                                    </span>
                                </p>
                                <dl className={`mt-4 grid grid-cols-2 gap-3 border-t pt-3 ${styles.border}`}>
                                    <div>
                                        <dt className={`text-xs ${styles.secondaryText}`}>Lives remaining</dt>
                                        <dd className="mt-1 text-sm font-semibold tabular-nums">{session.lives}/10</dd>
                                    </div>
                                    <div>
                                        <dt className={`text-xs ${styles.secondaryText}`}>Time used</dt>
                                        <dd className="mt-1 text-sm font-semibold tabular-nums">
                                            {formatRecallTime(session.timeUsedSeconds ?? elapsedSeconds)}
                                        </dd>
                                    </div>
                                </dl>
                            </section>
                        ) : (
                            <dl className={`mt-4 border-t ${styles.border}`}>
                                <div className="flex items-center justify-between gap-3 py-3">
                                    <dt className={`text-xs ${styles.secondaryText}`}>Lives</dt>
                                    <dd className="text-sm font-semibold">
                                        {session
                                            ? <RecallRushLives lives={session.lives} styles={styles} />
                                            : "10/10"}
                                    </dd>
                                </div>
                                <div className={`flex items-center justify-between gap-3 border-t py-3 ${styles.border}`}>
                                    <dt className={`text-xs ${styles.secondaryText}`}>Passing score</dt>
                                    <dd className="text-sm font-semibold">{RECALL_RUSH_PASSING_ACCURACY}%</dd>
                                </div>
                                <div className={`flex items-center justify-between gap-3 border-t py-3 ${styles.border}`}>
                                    <dt className={`text-xs ${styles.secondaryText}`}>Time per question</dt>
                                    <dd className="text-sm font-semibold">30 sec</dd>
                                </div>
                            </dl>
                        )}

                        {startingAttempt && (
                            <div className={`border-t pt-4 ${styles.border}`} role="status" aria-live="polite">
                                <div className="mb-2 flex items-center justify-between gap-3 text-sm">
                                    <span className={styles.secondaryText}>Preparing questions…</span>
                                    <span className="shrink-0 font-semibold tabular-nums">{preparationProgress}%</span>
                                </div>
                                <div
                                    role="progressbar"
                                    aria-label="Estimated question preparation progress"
                                    aria-valuemin={0}
                                    aria-valuemax={100}
                                    aria-valuenow={preparationProgress}
                                    aria-valuetext={`${preparationProgress}% complete`}
                                    className={`h-2 overflow-hidden rounded-full ${styles.stepTrack}`}
                                >
                                    <div
                                        className={`h-full rounded-full transition-[width] duration-300 ${styles.stepProgress}`}
                                        style={{ width: `${preparationProgress}%` }}
                                    />
                                </div>
                            </div>
                        )}

                        {preparationError && (
                            <div className={`border-t pt-4 ${styles.border}`}>
                                <p role="alert" className={`mb-3 text-sm ${styles.studyDanger}`}>
                                    {preparationError}
                                </p>
                                <button
                                    type="button"
                                    onClick={startFullAttempt}
                                    disabled={startCooldownSeconds > 0 || !note.hasContent}
                                    className={`inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-semibold ${styles.buttonPrimary} disabled:cursor-not-allowed disabled:opacity-50`}
                                >
                                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                                    {startCooldownSeconds > 0
                                        ? `Retry in ${startCooldownSeconds}s`
                                        : "Retry preparation"}
                                </button>
                            </div>
                        )}
                    </section>
                </aside>

                <main className="min-w-0 space-y-4">
                    {!active && !session?.status && (
                        <section className={`flex min-h-80 items-center justify-center rounded-2xl border border-dashed p-6 text-center ${styles.border} ${styles.secondaryBg}`}>
                            {startingAttempt ? (
                                <p className={`text-sm ${styles.secondaryText}`}>
                                    Preparing questions from {note.title}… Progress is shown in the sidebar.
                                </p>
                            ) : preparationError ? (
                                <p className={`text-sm ${styles.secondaryText}`}>
                                    Question preparation needs attention. Review the sidebar to retry.
                                </p>
                            ) : (
                                <p className={`text-sm ${styles.secondaryText}`}>
                                    {!note.hasContent
                                        ? "This note has no readable content."
                                        : "Your Recall Rush challenge will appear here."}
                                </p>
                            )}
                        </section>
                    )}

                    {active && session && (
                        <section aria-label="Active Recall Rush session" className="w-full space-y-4">

                            <div className={`flex min-h-[370px] flex-col rounded-2xl border p-5 shadow-sm sm:p-6 ${styles.border} ${styles.secondaryBg}`}>
                                
                                    <div className={`flex w-full items-center gap-2.5 border-b pb-6 ${styles.border} mb-6`}>
                                {/* Question progress */}
                                <div className="min-w-0 flex-1 space-y-2">
                                    <div className="flex items-center justify-between gap-2">
                                        <p className="truncate text-sm font-semibold">
                                            Question {session.currentIndex + 1} of {session.questionIndices.length}
                                        </p>
                                        <span className="shrink-0 text-xs font-medium text-muted-foreground">
                                            {Math.round(
                                                (session.responses.length / session.questionIndices.length) * 100
                                            )}%
                                        </span>
                                    </div>

                                    <div
                                        role="progressbar"
                                        aria-label="Recall Rush progress"
                                        aria-valuemin={0}
                                        aria-valuemax={session.questionIndices.length}
                                        aria-valuenow={session.responses.length}
                                        className={`h-2 w-full overflow-hidden rounded-full ${styles.stepTrack}`}
                                    >
                                        <div
                                            className={`h-full rounded-full transition-all duration-300 ease-out ${styles.stepProgress}`}
                                            style={{
                                                width: `${
                                                    (session.responses.length /
                                                        session.questionIndices.length) * 100
                                                }%`,
                                            }}
                                        />
                                    </div>
                                </div>

                                {/* Timer */}
                                <div
                                    role={currentResponse ? undefined : "timer"}
                                    aria-label={
                                        currentResponse
                                            ? "Question answered."
                                            : `Question time remaining ${remainingSeconds} seconds.`
                                    }
                                    className={`inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-bold tabular-nums transition-colors ${styles.border} ${
                                        currentResponse
                                            ? styles.primaryText
                                            : remainingSeconds <= 10
                                                ? styles.studyDanger
                                                : remainingSeconds <= 20
                                                    ? "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300"
                                                    : styles.primaryText
                                    }`}
                                >
                                    <Timer className="h-4 w-4" aria-hidden="true" />
                                    {currentResponse ? "Answered" : `${remainingSeconds}s`}
                                </div>
                            </div>

                                {currentQuestion && (
                                    <>
                                        <div className="min-h-[190px]">
                                            <p className={`text-xs font-semibold uppercase tracking-widest ${styles.blueText}`}>
                                                {currentQuestion.type}
                                            </p>
                                            <p className="mt-3 break-words font-sans text-2xl font-semibold leading-relaxed tracking-tight">
                                                {questionStatement}
                                                {isTrueFalseQuestion && <>{" "}Is this true or false?</>}
                                            </p>
                                        </div>

                                        {currentResponse ? (
                                            <div
                                                ref={feedbackRef}
                                                tabIndex={-1}
                                                onKeyDown={(event) => {
                                                    if (event.key === "Enter" && event.target === event.currentTarget) {
                                                        event.preventDefault();
                                                        nextQuestion();
                                                    }
                                                }}
                                                className={`mt-auto rounded-xl border ${styles.border} p-4 outline-none focus:outline-none focus-visible:outline-none sm:p-5 ${styles.grayBg2}`}
                                                role="status"
                                            >
                                                <div className="flex items-center justify-between gap-3">
                                                    <p className={`inline-flex items-center border gap-1.5 rounded-full px-3 py-1 text-sm font-semibold ${currentResponse.isCorrect ? `${styles.greenText} ${styles.greenBorder}` : `${styles.redText} ${styles.redBorder}`}`}>
                                                        {currentResponse.isCorrect ? <Check className="h-4 w-4" aria-hidden="true" /> : <CircleX className="h-4 w-4" aria-hidden="true" />}
                                                        {currentResponse.isCorrect ? "Correct" : "Incorrect"}
                                                    </p>
                                                    <RecallRushAutoAdvanceNotice
                                                        isLastQuestion={session.currentIndex === session.questionIndices.length - 1}
                                                        nextQuestion={nextQuestion}
                                                        className={styles.headerBg}
                                                        labelClassName={styles.secondaryText}
                                                        countdownClassName={`text-lg font-bold tabular-nums ${styles.blueText}`}
                                                    />
                                                </div>
                                                <dl className="mt-4 grid gap-x-3 gap-y-2 text-sm sm:grid-cols-[100px_minmax(0,1fr)]">
                                                    <dt className={styles.secondaryText}>Your answer</dt>
                                                    <dd className="break-words font-semibold">
                                                        {currentResponse.answer || "No answer"}
                                                    </dd>
                                                    <dt className={styles.secondaryText}>Correct answer</dt>
                                                    <dd className="break-words font-semibold">
                                                        {currentResponse.correctAnswer}
                                                    </dd>
                                                </dl>
                                                {currentResponse.explanation && (
                                                    <p className={`mt-4 text-sm leading-relaxed ${styles.secondaryText}`}>
                                                        <span className="font-medium">Explanation:</span>{" "}
                                                        {currentResponse.explanation}
                                                    </p>
                                                )}
                                               
                                            </div>
                                        ) : remainingSeconds === 0 ? (
                                            <div className={`mt-auto rounded-xl border p-4 ${styles.border} ${styles.secondaryBg}`}>
                                                {gradingAnswer ? (
                                                    <p role="status" className="text-sm">
                                                        Time expired. Moving to the next item...
                                                    </p>
                                                ) : (
                                                    <button
                                                        ref={answerInputRef}
                                                        type="button"
                                                        onClick={retryTimedOutQuestion}
                                                        className={`min-h-11 rounded-lg px-5 text-sm font-medium ${styles.buttonPrimary}`}
                                                    >
                                                        Retry moving to the next item
                                                    </button>
                                                )}
                                            </div>
                                        ) : (
                                            <form onSubmit={submitAnswer} className="mt-auto space-y-3">
                                                <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                                                    <label className="min-w-0 flex-1 text-sm font-medium">
                                                        <span className="mb-1.5 block">Your answer</span>
                                                        <input
                                                            ref={answerInputRef}
                                                            value={answerInput}
                                                            onChange={(event) => setAnswerInput(event.target.value)}
                                                            maxLength={5000}
                                                            className={`min-h-12 w-full rounded-lg border px-4 py-3 text-base ${styles.studyInput}`}
                                                            autoComplete="off"
                                                            disabled={gradingAnswer}
                                                            aria-describedby="recall-answer-hint"
                                                        />
                                                    </label>
                                                    <button
                                                        type="submit"
                                                        disabled={!answerInput.trim() || gradingAnswer}
                                                        className={`inline-flex min-h-12 w-full shrink-0 items-center justify-center rounded-lg px-5 text-sm font-medium sm:w-auto ${styles.buttonPrimary} ${styles.studyFocusRing} disabled:cursor-not-allowed disabled:opacity-50`}
                                                    >
                                                        {gradingAnswer ? (
                                                            <>
                                                                <LoaderCircle className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                                                                Checking...
                                                            </>
                                                        ) : (
                                                            "Submit answer"
                                                        )}
                                                    </button>
                                                </div>
                                                <p id="recall-answer-hint" className={`text-xs mt-6 pt-2 text-center border-t ${styles.border} ${styles.secondaryText}`}>
                                                    Use the note’s terminology where possible; equivalent wording is accepted.
                                                </p>
                                            </form>
                                        )}
                                    </>
                                )}
                            </div>
                        </section>
                    )}

                    {session?.status && (
                        <section
                            className={`w-full rounded-2xl border p-5 shadow-sm sm:p-8
                                ${styles.border} ${styles.secondaryBg}`}
                            aria-labelledby="recall-results-heading"
                        >
                            <div className={`flex flex-wrap items-center justify-between gap-2.5 border-b pb-4 ${styles.border}`}>
                                <div>
                                    <h2
                                        ref={resultsHeadingRef}
                                        tabIndex={-1}
                                        id="recall-results-heading"
                                        className="font-sans text-2xl font-semibold tracking-tight focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
                                    >
                                        Answer review
                                    </h2>
                                    <p className={`mt-1 text-sm ${styles.secondaryText}`}>
                                        Your responses, correct answers, and explanations.
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    disabled={startingAttempt}
                                    onClick={startFullAttempt}
                                    className={`inline-flex items-center justify-center gap-1 text-sm font-semibold px-4 py-2 rounded-lg ${styles.buttonPrimary} disabled:cursor-not-allowed disabled:opacity-50`}
                                >
                                    {missed.length > 0 ? (
                                        <RotateCcw className="h-4 w-4" aria-hidden="true" />
                                    ) : (
                                        <Play className="h-4 w-4" aria-hidden="true" />
                                    )}
                                    {startingAttempt
                                        ? "Preparing questions..."
                                        : missed.length > 0
                                          ? "Retry"
                                          : "Play Again"}
                                </button>
                            </div>
                            <div className="mt-5 space-y-3">
                                {answerReview.map(({ questionIndex, question, response }) => {
                                    const statusClassName = !response
                                        ? `${styles.secondaryText} ${styles.grayBg2} ${styles.border}`
                                        : response.isCorrect
                                            ? `${styles.greenText} ${styles.greenBg2} ${styles.greenBorder}`
                                            : `${styles.redText} ${styles.redBg2} ${styles.redBorder}`;

                                    return (
                                        <article
                                            key={questionIndex}
                                            className={`min-w-0 rounded-xl border p-4 ${styles.border} ${styles.grayBg2}`}
                                        >
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <span className={`inline-flex min-h-7 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${statusClassName}`}>
                                                    {response?.isCorrect ? (
                                                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                                    ) : response ? (
                                                        <CircleX className="h-3.5 w-3.5" aria-hidden="true" />
                                                    ) : null}
                                                    {response ? (response.isCorrect ? "Correct" : "Incorrect") : "Not reached"}
                                                </span>
                                                <span className={`inline-flex rounded-full border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide ${styles.blueBorder} ${styles.blueText} ${styles.blueBg2}`}>
                                                    {question.type}
                                                </span>
                                            </div>

                                            <h3 className={`mt-3 break-words text-sm font-semibold leading-6 ${styles.primaryText}`}>
                                                {question.prompt}
                                            </h3>

                                            <dl className="mt-3 grid gap-2 sm:grid-cols-2">
                                                <div className={`min-w-0 rounded-lg border p-3 ${styles.border} ${styles.secondaryBg}`}>
                                                    <dt className={`text-xs font-medium ${styles.secondaryText}`}>Your answer</dt>
                                                    <dd className={`mt-1 break-words text-sm ${
                                                        response && !response.isCorrect
                                                            ? styles.redText
                                                            : response
                                                                ? styles.primaryText
                                                                : styles.secondaryText
                                                    }`}>
                                                        {response?.answer || "No answer"}
                                                    </dd>
                                                </div>
                                                <div className={`min-w-0 rounded-lg border p-3 ${styles.border} ${styles.secondaryBg}`}>
                                                    <dt className={`text-xs font-medium ${styles.secondaryText}`}>Correct answer</dt>
                                                    <dd className={`mt-1 break-words text-sm ${styles.primaryText}`}>
                                                        {question.answer}
                                                    </dd>
                                                </div>
                                            </dl>

                                            <div className={`mt-3 border-t pt-3 ${styles.border}`}>
                                                <p className={`text-xs font-medium ${styles.secondaryText}`}>Explanation</p>
                                                <p className={`mt-1 break-words text-sm leading-6 ${styles.secondaryText}`}>
                                                    {question.explanation}
                                                </p>
                                            </div>
                                        </article>
                                    );
                                })}
                            </div>
                            {saveState === "error" && (
                                <button
                                    type="button"
                                    onClick={retrySave}
                                    className={`mt-3 text-sm underline ${styles.blueText}`}
                                >
                                    Retry saving this attempt
                                </button>
                            )}
                            {saveState === "saving" && (
                                <p role="status" className={`mt-3 text-sm ${styles.secondaryText}`}>
                                    Saving this attempt to history...
                                </p>
                            )}
                        </section>
                    )}
                </main>
            </div>

            {blocker.state === "blocked" && (
                <div className="modal-overlay" role="presentation">
                    <section
                        ref={leaveDialogRef}
                        tabIndex={-1}
                        role="alertdialog"
                        aria-modal="true"
                        aria-labelledby="recall-leave-title"
                        className={`w-full max-w-md rounded-xl border p-6 ${styles.border} ${styles.secondaryBg}`}
                    >
                        <h2 id="recall-leave-title" className={styles.modalHeaderText}>
                            Leave Recall Rush?
                        </h2>
                        <p className={styles.modalContentText}>
                            Leaving ends and discards this unfinished challenge. It will not appear in history.
                        </p>
                        <div className="mt-6 flex justify-end gap-2">
                            <button
                                type="button"
                                disabled={saveState === "saving" || gradingAnswer}
                                onClick={cancelLeave}
                                className={`text-sm font-semibold rounded-lg px-4 py-2 ${styles.buttonFrost}`}
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={saveState === "saving" || gradingAnswer || discardingSession}
                                onClick={confirmLeave}
                                className={`text-sm font-semibold rounded-lg px-4 py-2 ${styles.buttonDanger}`}
                            >
                                Discard &amp; Leave
                            </button>
                        </div>
                    </section>
                </div>
            )}
        </>
    );
}
