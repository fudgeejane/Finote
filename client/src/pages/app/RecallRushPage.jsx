import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import {
    ArrowLeft,
    ArrowRight,
    ChevronDown,
    Play,
    RotateCcw,
    Search,
    Timer,
} from "lucide-react";
import Styling from "../../components/theme/Styling";
import useDialogFocus from "../../components/utils/dialogs/useDialogFocus";
import { formatEditedDate } from "../../features/focus-session/utils/focusSessionUtils";
import { formatRecallTime } from "../../features/recall-rush/recallRushHelpers";
import { useRecallRush } from "../../features/recall-rush/useRecallRush";
import RecallRushHistory from "../../components/utils/recall-rush/RecallRushHistory";
import { statusLabel } from "../../components/utils/recall-rush/recallRushStatus";
import RecallRushLives from "../../components/utils/recall-rush/RecallRushLives";

export default function RecallRushPage() {
    const styles = Styling();
    const location = useLocation();
    const navigate = useNavigate();
    const { noteId } = useParams();
    const retryStartedRef = useRef("");
    const [noteSearchQuery, setNoteSearchQuery] = useState("");
    const {
        active,
        answerInput,
        blocker,
        cancelLeave,
        cancelPreparedSession,
        confirmLeave,
        continuePreparedSession,
        correctCount,
        currentQuestion,
        currentResponse,
        discardingSession,
        elapsedSeconds,
        gradingAnswer,
        gradingError,
        history,
        leaveError,
        loading,
        loadError,
        note,
        notes,
        preparationProgress,
        preparedSession,
        questionTimeExpired,
        remainingSeconds,
        retrySave,
        retryTimedOutQuestion,
        saveError,
        saveState,
        session,
        setAnswerInput,
        startingAttempt,
        startCooldownSeconds,
        startFullAttempt,
        submitAnswer,
        nextQuestion,
    } = useRecallRush();

    useEffect(() => {
        const retryAttempt = location.state?.retryAttempt;
        if (
            !note ||
            !retryAttempt ||
            retryStartedRef.current === retryAttempt.sessionId
        ) {
            return;
        }

        retryStartedRef.current = retryAttempt.sessionId;
        startFullAttempt();
    }, [location.state, note, startFullAttempt]);

    const responses = session?.responses || [];
    const incorrectCount = responses.filter((response) => !response.isCorrect).length;
    const accuracy = responses.length
        ? Math.round((correctCount / responses.length) * 100)
        : 0;
    const missed = responses.filter((response) => !response.isCorrect);
    const normalizedNoteSearch = noteSearchQuery.trim().toLocaleLowerCase();
    const filteredNotes = notes.filter((savedNote) => {
        const searchableText = `${savedNote.title} ${savedNote.notebookTitle || ""}`;
        return searchableText
            .toLocaleLowerCase()
            .includes(normalizedNoteSearch);
    });
    const noteHistory = note
        ? history.filter((attempt) => attempt.noteId === note.id)
        : [];
    const answerReview =
        session?.questionIndices.map((questionIndex) => ({
            questionIndex,
            question: session.questions[questionIndex],
            response: responses.find(
                (item) => item.questionIndex === questionIndex,
            ),
        })) || [];

    const leaveDialogRef = useRef(null);
    const preparedDialogRef = useRef(null);
    const answerInputRef = useRef(null);
    const feedbackRef = useRef(null);
    const resultsHeadingRef = useRef(null);

    useDialogFocus(
        leaveDialogRef,
        cancelLeave,
        saveState === "saving" || gradingAnswer || discardingSession,
        blocker.state === "blocked",
    );
    useDialogFocus(
        preparedDialogRef,
        cancelPreparedSession,
        discardingSession,
        Boolean(preparedSession && blocker.state !== "blocked"),
    );

    useEffect(() => {
        if (preparedSession && blocker.state !== "blocked") return;

        if (active && session) {
            if (currentResponse) feedbackRef.current?.focus();
            else answerInputRef.current?.focus();
        } else if (session?.status) {
            resultsHeadingRef.current?.focus();
        }
    }, [active, blocker.state, currentResponse, gradingAnswer, preparedSession, questionTimeExpired, session]);

    return (
        <div className={`study-tools-motion mx-auto w-full max-w-7xl space-y-6`}>
            {!noteId && (
                <header className={`mb-6 border-b pb-6 ${styles.border}`}>
                    <div>
                        <h1 className={styles.pageHeaderText}>Recall Rush</h1>
                        <p className={styles.pageSubheadText}>
                            Practice active recall from your saved notes.
                        </p>
                    </div>
                </header>
            )}

            {loading && (
                <p role="status" className={styles.secondaryText}>
                    Loading Recall Rush...
                </p>
            )}
            {loadError && (
                <p
                    role="alert"
                    className={`rounded-lg border p-4 text-sm ${styles.studyDanger}`}
                >
                    {loadError}
                </p>
            )}

            {!note && !loading && !loadError && (
                <section aria-labelledby="recall-notes-heading">
                    <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <label className="relative min-w-0 flex-1 sm:max-w-sm">
                            <span className="sr-only">Search notes</span>
                            <Search
                                className={`pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 ${styles.secondaryText}`}
                                aria-hidden="true"
                            />
                            <input
                                type="search"
                                value={noteSearchQuery}
                                onChange={(event) => setNoteSearchQuery(event.target.value)}
                                placeholder="Search notes"
                                className={`min-h-11 w-full rounded-lg border py-2 pl-10 pr-3 text-sm ${styles.input}`}
                            />
                        </label>
                        <RecallRushHistory attempts={history} styles={styles} />
                    </div>
                    {notes.length ? (
                        filteredNotes.length ? (
                            <ul className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
                                {filteredNotes.map((savedNote) => (
                                    <li key={savedNote.id}>
                                        <button
                                            type="button"
                                            disabled={!savedNote.hasContent}
                                            onClick={() =>
                                                navigate(
                                                    `/recall-rush/${encodeURIComponent(savedNote.id)}`,
                                                )
                                            }
                                            aria-label={
                                                savedNote.hasContent
                                                    ? `Choose note ${savedNote.title}`
                                                    : `${savedNote.title} is unavailable because it has no readable content`
                                            }
                                            className={`group flex min-h-40 w-full flex-col justify-between rounded-xl
                                                border p-4 text-left transition focus-visible:outline-2
                                                focus-visible:outline-offset-2 focus-visible:outline-blue-500
                                                disabled:cursor-not-allowed disabled:opacity-60
                                                ${styles.secondaryBgHover} ${styles.border} ${styles.secondaryBg}`}
                                        >
                                            <span className="flex flex-col items-start gap-3">
                                                <span className={`text-xs ${styles.secondaryText}`}>1 note</span>
                                                <span className="block text-base font-semibold sm:text-lg">{savedNote.title}</span>
                                            </span>
                                            <span
                                                className={`mt-5 inline-flex w-full items-center gap-2 text-xs ${
                                                    savedNote.hasContent
                                                        ? styles.secondaryText
                                                        : styles.studyDanger
                                                }`}
                                            >
                                                {savedNote.hasContent
                                                    ? formatEditedDate(savedNote.updatedAt)
                                                    : "Unavailable · no readable content"}
                                                {savedNote.hasContent && (
                                                    <ArrowRight
                                                        className="ml-auto h-4 w-4 shrink-0 transition-transform group-hover:translate-x-1"
                                                        aria-hidden="true"
                                                    />
                                                )}
                                            </span>
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <div
                                className={`rounded-xl border border-dashed px-4 py-8 text-center text-sm
                                    ${styles.border} ${styles.secondaryText}`}
                            >
                                <p>No notes match: {noteSearchQuery.trim()}.</p>
                                <button
                                    type="button"
                                    onClick={() => setNoteSearchQuery("")}
                                    className={`mt-2 min-h-11 px-3 font-medium ${styles.blueText} hover:underline`}
                                >
                                    Clear search
                                </button>
                            </div>
                        )
                    ) : (
                        <div
                            className={`flex min-h-[250px] w-full items-center justify-center gap-3
                                rounded-xl border border-dashed px-4 py-3 text-center
                                ${styles.border} ${styles.secondaryBg}`}
                        >
                            <div className="min-w-0">
                                <h2 className="text-base font-semibold sm:text-lg">No notes found</h2>
                                <p className={`mt-2 max-w-md text-sm ${styles.secondaryText}`}>
                                    Create a note before starting Recall Rush.
                                </p>
                                <Link
                                    to="/dashboard"
                                    className={`${styles.blueText} hover:underline text-sm ${styles.studyFocusRing}`}
                                >
                                    Go to notebooks
                                </Link>
                            </div>
                        </div>
                    )}
                </section>
            )}

            {note && !loading && (
                <>
                    <div className="mx-auto flex w-full max-w-7xl flex-col justify-between gap-3 sm:flex-row sm:items-center">
                        <Link
                            to="/recall-rush"
                            className={`inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm
                                font-semibold ${styles.buttonFrost}`}
                        >
                            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                            Back to notes
                        </Link>
                        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
                            <RecallRushHistory
                                attempts={noteHistory}
                                styles={styles}
                                noteTitle={note.title}
                            />
                            {!session?.status && (
                                active ? (
                                    <Link
                                        to="/recall-rush"
                                        className={`inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-semibold ${styles.buttonDanger}`}
                                    >
                                        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                                        Leave Recall Rush
                                    </Link>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={startFullAttempt}
                                        disabled={!note.hasContent || startingAttempt || startCooldownSeconds > 0}
                                        className={`inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-semibold ${styles.buttonPrimary} disabled:opacity-50`}
                                    >
                                        <Play className="h-4 w-4" aria-hidden="true" />
                                        {startingAttempt
                                            ? "Preparing questions..."
                                            : startCooldownSeconds > 0
                                                ? `Try again in ${startCooldownSeconds}s`
                                                : "Start challenge"}
                                    </button>
                                )
                            )}
                        </div>
                    </div>
                    {!active && !session?.status && (
                        <section
                            className={`mx-auto w-full max-w-7xl rounded-2xl border p-5 shadow-sm sm:p-7
                                ${styles.border} ${styles.secondaryBg}`}
                            aria-labelledby="recall-challenge-heading"
                        >
                            <div className="mx-auto max-w-4xl">
                                <div>
                                <p className={`text-xs font-semibold uppercase tracking-wide ${styles.blueText}`}>
                                    Recall Rush
                                </p>
                                <h2
                                    id="recall-challenge-heading"
                                    className="mt-1 text-2xl font-semibold tracking-tight"
                                >
                                    {note.title}
                                </h2>
                                <p className={`mt-4 text-sm leading-relaxed ${styles.primaryText}`}>
                                    All notes count toward Recall Rush. Each question has a 1-minute timer. 
                                    Timeouts count as incorrect and automatically move to the next question. 
                                    After submitting, you'll see the correct answer and explanation. 
                                    Close or nearly correct answers may still earn points.
                                </p>
                            </div>
                            {!note.hasContent && (
                                <p
                                    role="status"
                                    className={`mt-3 text-sm ${styles.studyDanger}`}
                                >
                                    Unavailable: this note has no readable content.
                                </p>
                            )}
                            <dl className={`mt-6 grid grid-cols-2 gap-y-4 border-t pt-4 sm:grid-cols-2 ${styles.border}`}>
                                {[
                                    ["Lives", "10"],
                                    ["Time", "1 min per item"],
                                ].map(([label, value]) => (
                                    <div key={label} className="px-1 sm:px-3">
                                        <dt className={`text-xs ${styles.secondaryText}`}>{label}</dt>
                                        <dd className="mt-1 text-lg font-semibold">{value}</dd>
                                    </div>
                                ))}
                            </dl>
                            
                            {startingAttempt && (
                                <div className="mt-12" role="status" aria-live="polite">
                                   
                                    <div
                                        role="progressbar"
                                        aria-label="Estimated question preparation progress"
                                        aria-valuemin={0}
                                        aria-valuemax={100}
                                        aria-valuenow={preparationProgress}
                                        className={`mt-2 h-2 overflow-hidden rounded-full ${styles.stepTrack}`}
                                    >
                                        <div
                                            className={`h-full rounded-full transition-[width] duration-300 ${styles.stepProgress}`}
                                            style={{ width: `${preparationProgress}%` }}
                                        />
                                    </div>
                                     <div className="flex items-center justify-between gap-3 text-sm mt-2">
                                        <span>
                                            Preparing questions from {note.title}…
                                        </span>
                                        <span className="font-semibold tabular-nums">{preparationProgress}%</span>
                                    </div>
                                </div>
                            )}
                            </div>
                        </section>
                    )}

                    {active && session && (
                        <section
                            aria-label="Active Recall Rush session"
                            className={`mx-auto w-full max-w-7xl rounded-2xl border p-4 shadow-sm sm:p-8
                                ${styles.border} ${styles.secondaryBg}`}
                        >
                            <div className="mx-auto max-w-7xl py-8">
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <div>
                                        <p className="text-sm font-semibold">
                                            Question {session.currentIndex + 1} of{" "}
                                            {session.questionIndices.length}
                                        </p>
                                        <p className={`mt-1 text-xs ${styles.secondaryText}`}>
                                            {formatRecallTime(elapsedSeconds)} elapsed this
                                            challenge
                                        </p>
                                    </div>
                                    <div
                                        role={currentResponse ? undefined : "timer"}
                                        aria-label={
                                            currentResponse
                                                ? "Answer feedback, correct answer, and explanation are displayed."
                                                : `Question time remaining ${formatRecallTime(remainingSeconds)}. One minute for this item.`
                                        }
                                        className={`inline-flex min-h-10 items-center gap-2 rounded-full border
                                            px-3 text-sm font-semibold tabular-nums ${styles.border} ${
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
                                        {currentResponse ? (
                                            "Item answered"
                                        ) : (
                                            <>
                                                {formatRecallTime(remainingSeconds)}{" "}
                                                <span
                                                    className={`font-normal ${styles.secondaryText}`}
                                                >
                                                    item left
                                                </span>
                                            </>
                                        )}
                                    </div>
                                </div>

                                <div
                                    role="progressbar"
                                    aria-label="Recall Rush progress"
                                    aria-valuemin={0}
                                    aria-valuemax={session.questionIndices.length}
                                    aria-valuenow={session.responses.length}
                                    className={`mt-3 h-1.5 overflow-hidden rounded-full ${styles.stepTrack}`}
                                >
                                    <div
                                        className={`h-full rounded-full transition-[width] duration-300 ${styles.stepProgress}`}
                                        style={{
                                            width: `${
                                                (session.responses.length /
                                                    session.questionIndices.length) *
                                                100
                                            }%`,
                                        }}
                                    />
                                </div>

                                <div className="mt-3 flex items-center justify-between">
                                    <RecallRushLives lives={session.lives} styles={styles} />
                                </div>

                                {currentQuestion && (
                                    <div className="mx-auto mt-8 max-w-7xl">
                                        <div className="pb-6">
                                            <p
                                                className={`text-xs font-semibold uppercase tracking-widest ${styles.blueText}`}
                                            >
                                                {currentQuestion.type}
                                            </p>
                                            <p className="mt-4 min-h-28 break-words font-sans text-2xl font-semibold
                                                leading-relaxed tracking-tight">
                                                {currentQuestion.prompt}
                                            </p>
                                        </div>

                                        {currentResponse ? (
                                            <div
                                                ref={feedbackRef}
                                                tabIndex={-1}
                                                className={`rounded-xl border p-4 focus-visible:outline-2
                                                    focus-visible:outline-offset-2 focus-visible:outline-blue-500
                                                    ${styles.border} ${styles.grayBg2}`}
                                                role="status"
                                            >
                                                <p className={`font-semibold ${currentResponse.isCorrect ? styles.greenText : styles.redText}`}>
                                                    {currentResponse.isCorrect
                                                        ? "Correct!"
                                                        : "Not quite."}
                                                </p>
                                                <p className="mt-4 text-sm">
                                                    <span className={styles.secondaryText}>
                                                        Your answer: <br /> {" "}
                                                    </span>
                                                    <strong>
                                                        {currentResponse.answer || "No answer"}
                                                    </strong>
                                                </p>
                                                <p className="mt-4 text-sm">
                                                    <span className={styles.secondaryText}>
                                                        Correct answer: <br /> {" "}
                                                    </span>
                                                    <strong>
                                                        {currentResponse.correctAnswer}
                                                    </strong>
                                                </p>
                                                <p
                                                    className={`mt-4 text-sm leading-relaxed ${styles.secondaryText}`}
                                                >
                                                    Explanation: <br /> {currentResponse.explanation}
                                                </p>
                                                {active && (
                                                    <button
                                                        type="button"
                                                        onClick={nextQuestion}
                                                        className={`mt-4 min-h-11 rounded-lg px-5 text-sm
                                                            font-medium ${styles.buttonFrost}`}
                                                    >
                                                        {session.currentIndex ===
                                                        session.questionIndices.length - 1
                                                            ? "Finish challenge"
                                                            : "Next question"}
                                                    </button>
                                                )}
                                            </div>
                                        ) : remainingSeconds === 0 ? (
                                            <div
                                                className={`rounded-xl border p-4 ${styles.border} ${styles.secondaryBg}`}
                                            >
                                                {gradingAnswer ? (
                                                    <p role="status" className="text-sm">
                                                        Time expired. Moving to the next item...
                                                    </p>
                                                ) : (
                                                    <>
                                                        {gradingError && (
                                                            <p
                                                                role="alert"
                                                                className={`text-sm ${styles.studyDanger}`}
                                                            >
                                                                {gradingError}
                                                            </p>
                                                        )}
                                                        <button
                                                            ref={answerInputRef}
                                                            type="button"
                                                            onClick={retryTimedOutQuestion}
                                                            className={`min-h-11 rounded-lg px-5 text-sm
                                                                font-medium ${styles.buttonPrimary}`}
                                                        >
                                                            Retry moving to the next item
                                                        </button>
                                                    </>
                                                )}
                                            </div>
                                        ) : (
                                            <form
                                                onSubmit={submitAnswer}
                                                className="space-y-3"
                                            >
                                                {gradingError && (
                                                    <p
                                                        role="alert"
                                                        className={`rounded-lg border p-3 text-sm ${styles.studyDanger}`}
                                                    >
                                                        {gradingError}
                                                    </p>
                                                )}
                                                <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                                                    <label className="min-w-0 flex-1 text-sm font-medium">
                                                        <span className="mb-1.5 block">
                                                            Your answer
                                                        </span>
                                                        <input
                                                            ref={answerInputRef}
                                                            value={answerInput}
                                                            onChange={(event) =>
                                                                setAnswerInput(event.target.value)
                                                            }
                                                            maxLength={5000}
                                                            className={`min-h-12 w-full rounded-lg border px-4
                                                                py-3 text-base ${styles.studyInput}`}
                                                            autoComplete="off"
                                                            disabled={gradingAnswer}
                                                            aria-describedby="recall-answer-hint"
                                                        />
                                                    </label>
                                                    <button
                                                        type="submit"
                                                        disabled={
                                                            !answerInput.trim() || gradingAnswer
                                                        }
                                                        className={`inline-flex min-h-12 w-full shrink-0 items-center justify-center
                                                            rounded-lg px-5 text-sm font-medium sm:w-auto
                                                            ${styles.buttonPrimary} ${styles.studyFocusRing}
                                                            disabled:cursor-not-allowed disabled:opacity-50`}
                                                    >
                                                        Submit answer
                                                    </button>
                                                </div>
                                                <p
                                                    id="recall-answer-hint"
                                                    className={`text-xs ${styles.secondaryText}`}
                                                >
                                                    Use the note’s terminology where possible;
                                                    equivalent wording is accepted.
                                                </p>
                                            </form>
                                        )}
                                    </div>
                                )}
                            </div>
                        </section>
                    )}

                    {session?.status && (
                        <section
                            className={`mx-auto max-w-7xl rounded-2xl border p-5 shadow-sm sm:p-8
                                ${styles.border} ${styles.secondaryBg}`}
                            aria-labelledby="recall-results-heading"
                        >
                            <p
                                className={`text-xs font-semibold uppercase tracking-wide ${styles.blueText}`}
                            >
                                {statusLabel(session.status)}
                            </p>
                            <h2
                                ref={resultsHeadingRef}
                                tabIndex={-1}
                                id="recall-results-heading"
                                className="mt-1 font-sans text-2xl font-semibold tracking-tight
                                    focus-visible:outline-2 focus-visible:outline-offset-2
                                    focus-visible:outline-blue-500"
                            >
                                Recall Rush results
                            </h2>
                            <p className={`mt-1 text-sm ${styles.secondaryText}`}>
                                Source: {note.title}
                            </p>
                            <div className="mt-5">
                                <p className="font-sans text-4xl font-semibold tracking-tight sm:text-5xl">
                                    {correctCount}/{session.questionIndices.length}
                                </p>
                                <p className={`mt-1 text-lg ${styles.secondaryText}`}>
                                    {accuracy}% accuracy
                                </p>
                            </div>
                            <dl
                                className={`mt-6 grid grid-cols-2 gap-x-6 gap-y-4 border-y py-4 sm:grid-cols-4 ${styles.border}`}
                            >
                                {[
                                    ["Correct answers", correctCount],
                                    ["Incorrect answers", incorrectCount],
                                    ["Remaining lives", `${session.lives}/10`],
                                    [
                                        "Time used",
                                        formatRecallTime(
                                            session.timeUsedSeconds ?? elapsedSeconds,
                                        ),
                                    ],
                                ].map(([label, value]) => (
                                    <div key={label}>
                                        <dt className={`text-xs ${styles.secondaryText}`}>
                                            {label}
                                        </dt>
                                        <dd className="mt-1 text-base font-semibold">
                                            {value}
                                        </dd>
                                    </div>
                                ))}
                            </dl>
                            <div className="mt-6 flex flex-col gap-2 sm:flex-row">
                                <button
                                    type="button"
                                    disabled={startingAttempt}
                                    onClick={startFullAttempt}
                                    className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium ${styles.buttonPrimary} disabled:opacity-50`}
                                >
                                    {missed.length > 0 ? (
                                        <RotateCcw className="h-4 w-4" aria-hidden="true" />
                                    ) : (
                                        <Play className="h-4 w-4" aria-hidden="true" />
                                    )}
                                    {startingAttempt
                                        ? "Preparing questions..."
                                        : missed.length > 0
                                          ? "Retry all questions"
                                          : "Play again"}
                                </button>
                            </div>
                            <details className="group mt-6">
                                <summary
                                    className={`flex min-h-11 cursor-pointer list-none items-center justify-between gap-3
                                        border-y py-3 text-sm font-semibold ${styles.border}
                                        focus-visible:outline-2 focus-visible:outline-offset-2
                                        focus-visible:outline-blue-500`}
                                >
                                    <span>
                                        Review all answers
                                        <span className={`ml-1 font-normal ${styles.secondaryText}`}>
                                            ({answerReview.length})
                                        </span>
                                    </span>
                                    <span className="text-xs font-normal group-open:rotate-180">
                                        <ChevronDown className="h-4 w-4" aria-hidden="true" />
                                    </span>
                                </summary>
                                <dl className={`divide-y ${styles.border}`}>
                                    {answerReview.map(({ questionIndex, question, response }) => (
                                        <div
                                            key={questionIndex}
                                            className={`py-4 pl-4 text-sm ${response?.isCorrect ? "" : "border-l-2 border-red-400"}`}
                                        >
                                            <dt className="font-medium">
                                                <span
                                                    className={`mr-2 text-xs uppercase ${styles.blueText}`}
                                                >
                                                    {question.type}
                                                </span>
                                                {question.prompt}
                                            </dt>
                                            <dd className={`mt-1 ${styles.secondaryText}`}>
                                                Result:{" "}
                                                {response
                                                    ? response.isCorrect
                                                        ? "Correct"
                                                        : "Incorrect"
                                                    : "Not reached"}
                                            </dd>
                                            <dd className={`mt-1 ${styles.secondaryText}`}>
                                                Your answer: {response?.answer || "No answer"}
                                            </dd>
                                            <dd className={`mt-1 ${styles.secondaryText}`}>
                                                Correct answer: {question.answer}
                                            </dd>
                                            <dd className={`mt-1 ${styles.secondaryText}`}>
                                                Explanation: {question.explanation}
                                            </dd>
                                        </div>
                                    ))}
                                </dl>
                            </details>
                            {saveError && (
                                <p
                                    role="alert"
                                    className={`mt-4 rounded-lg border p-3 text-sm ${styles.studyDanger}`}
                                >
                                    Could not save this attempt: {saveError}
                                </p>
                            )}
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
                                <p
                                    role="status"
                                    className={`mt-3 text-sm ${styles.secondaryText}`}
                                >
                                    Saving this attempt to history...
                                </p>
                            )}
                            {saveState === "saved" && (
                                <p
                                    role="status"
                                    className={`mt-3 text-xs ${styles.secondaryText}`}
                                >
                                    Attempt saved to history.
                                </p>
                            )}
                        </section>
                    )}

                </>
            )}

            {blocker.state === "blocked" && (
                <div className="modal-overlay" role="presentation">
                    <section
                        ref={leaveDialogRef}
                        tabIndex={-1}
                        role="alertdialog"
                        aria-modal="true"
                        aria-labelledby="recall-leave-title"
                        className={`w-full max-w-md rounded-xl border p-5 ${styles.border} ${styles.secondaryBg}`}
                    >
                        <h2 id="recall-leave-title" className={styles.modalHeaderText}>
                            {preparedSession
                                ? "Leave question preparation?"
                                : "Leave Recall Rush?"}
                        </h2>
                        <p className={styles.modalContentText}>
                            {preparedSession
                                ? "Your prepared questions will be discarded."
                                : "Leaving ends and discards this unfinished challenge. It will not appear in history."}
                        </p>
                        {leaveError && (
                            <p
                                role="alert"
                                className={`mt-3 text-sm ${styles.studyDanger}`}
                            >
                                {leaveError}
                            </p>
                        )}
                        <div className="mt-5 flex justify-end gap-2">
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
                                disabled={
                                    saveState === "saving" ||
                                    gradingAnswer ||
                                    discardingSession
                                }
                                onClick={confirmLeave}
                                className={`text-sm font-semibold rounded-lg px-4 py-2 ${styles.buttonDanger}`}
                            >
                                Discard & Leave
                            </button>
                        </div>
                    </section>
                </div>
            )}

            {preparedSession && blocker.state !== "blocked" && (
                <div className="modal-overlay" role="presentation">
                    <section
                        ref={preparedDialogRef}
                        tabIndex={-1}
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="recall-prepared-title"
                        className={`w-full max-w-md rounded-xl border p-6 ${styles.modalBg}`}
                    >
                        <h2
                            id="recall-prepared-title"
                            className={styles.modalHeaderText}
                        >
                            Your challenge is ready
                        </h2>
                        <p className={styles.modalContentText}>
                            {preparedSession.questions.length} questions are prepared from{" "}
                            <strong>{note.title}</strong>. Ready to continue?
                        </p>
                        {loadError && (
                            <p
                                role="alert"
                                className={`mt-3 text-sm ${styles.studyDanger}`}
                            >
                                {loadError}
                            </p>
                        )}
                        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-end">
                            <button
                                type="button"
                                disabled={discardingSession}
                                onClick={cancelPreparedSession}
                                className={`rounded-lg px-4 py-2 text-sm font-semibold ${styles.buttonFrost}`}
                            >
                                {discardingSession ? "Cancelling..." : "Not now"}
                            </button>
                            <button
                                type="button"
                                onClick={continuePreparedSession}
                                className={`rounded-lg px-4 py-2 text-sm font-semibold ${styles.buttonPrimary}`}
                            >
                                Continue
                            </button>
                        </div>
                    </section>
                </div>
            )}
        </div>
    );
}
