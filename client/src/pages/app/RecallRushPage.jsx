import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Search } from "lucide-react";
import Styling from "../../components/theme/Styling";
import RecallRushHistory from "../../components/utils/recall-rush/RecallRushHistory";
import RecallRushNotebookNotes from "../../components/utils/recall-rush/RecallRushNotebookNotes";
import RecallRushNoteWorkspace from "../../components/utils/recall-rush/RecallRushNoteWorkspace";
import { formatEditedDate } from "../../features/focus-session/utils/focusSessionUtils";
import {
    buildRecallRushNotebooks,
} from "../../features/recall-rush/recallRushHelpers";
import { useRecallRush } from "../../features/recall-rush/useRecallRush";

export default function RecallRushPage() {
    const styles = Styling();
    const location = useLocation();
    const navigate = useNavigate();
    const { noteId: routeNoteId } = useParams();
    const [searchParams, setSearchParams] = useSearchParams();
    const [notebookSearchQuery, setNotebookSearchQuery] = useState("");
    const selectedNoteId = routeNoteId || searchParams.get("noteId") || "";
    const selectedNotebookId = searchParams.get("notebookId") || "";
    const retryStartedRef = useRef("");
    const autoStartedNoteRef = useRef("");
    const {
        active,
        answerInput,
        blocker,
        cancelLeave,
        confirmLeave,
        correctCount,
        currentQuestion,
        currentResponse,
        discardingSession,
        elapsedSeconds,
        gradingAnswer,
        history,
        loading,
        loadError,
        note,
        notes,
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
    } = useRecallRush();

    useEffect(() => {
        if (!selectedNoteId) autoStartedNoteRef.current = "";
    }, [selectedNoteId]);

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

    useEffect(() => {
        if (
            !note ||
            loading ||
            !note.hasContent ||
            session ||
            startingAttempt ||
            location.state?.retryAttempt ||
            autoStartedNoteRef.current === note.id
        ) return;
        autoStartedNoteRef.current = note.id;
        startFullAttempt();
    }, [loading, location.state, note, session, startFullAttempt, startingAttempt]);

    const responses = session?.responses || [];
    const incorrectCount = responses.filter((response) => !response.isCorrect).length;
    const accuracy = responses.length
        ? Math.round((correctCount / responses.length) * 100)
        : 0;
    const missed = responses.filter((response) => !response.isCorrect);
    const notebooks = useMemo(() => buildRecallRushNotebooks(notes), [notes]);
    const notebookQuery = notebookSearchQuery.trim().toLocaleLowerCase();
    const filteredNotebooks = useMemo(
        () =>
            notebooks.filter((notebook) =>
                notebook.name.toLocaleLowerCase().includes(notebookQuery),
            ),
        [notebooks, notebookQuery],
    );
    const effectiveNotebookId = selectedNotebookId || note?.notebookId || "";
    const selectedNotebook = notebooks.find((item) => item.id === effectiveNotebookId) || null;
    const selectedNotebookNotes = selectedNotebook
        ? notes.filter((savedNote) => savedNote.notebookId === selectedNotebook.id)
        : [];
    const visibleHistory = selectedNotebook
        ? history.filter((attempt) =>
            selectedNotebookNotes.some((savedNote) => savedNote.id === attempt.noteId),
        )
        : history;
    const noteHistory = note
        ? history.filter((attempt) => attempt.noteId === note.id)
        : [];
    const answerReview =
        session?.questionIndices.map((questionIndex) => ({
            questionIndex,
            question: session.questions[questionIndex],
            response: responses.find((item) => item.questionIndex === questionIndex),
        })) || [];

    return (
        <div className="study-tools-motion mx-auto w-full max-w-7xl space-y-6">
            <header className={`mb-6 border-b pb-6 ${styles.border}`}>
                <div>
                    <h1 className={styles.pageHeaderText}>Recall Rush</h1>
                    <p className={styles.pageSubheadText}>
                        Practice active recall from your saved notes.
                    </p>
                </div>
            </header>

            {loading && !selectedNoteId && notes.length === 0 && (
                <p role="status" className={styles.secondaryText}>
                    Loading Recall Rush...
                </p>
            )}
            {loadError && !selectedNoteId && (
                <div className={`rounded-2xl border p-6 ${styles.border} ${styles.secondaryBg}`}>
                    <button
                        type="button"
                        onClick={() => navigate(0)}
                        className={`min-h-11 rounded-lg px-4 text-sm font-medium ${styles.buttonFrost}`}
                    >
                        Retry loading Recall Rush
                    </button>
                </div>
            )}

            {selectedNoteId && !note && loading && (
                <div className="grid items-start gap-2.5 lg:grid-cols-[minmax(320px,0.48fr)_minmax(0,1fr)]">
                    <aside className={`space-y-4 rounded-xl border p-4 ${styles.border} ${styles.secondaryBg}`}>
                        <button
                            type="button"
                            onClick={() => setSearchParams({ notebookId: selectedNotebookId })}
                            className={`inline-flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm font-medium ${styles.buttonFrost}`}
                        >
                            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                            Back
                        </button>
                        <p role="status" className={styles.secondaryText}>
                            Loading note details and controls…
                        </p>
                    </aside>
                    <main
                        role="status"
                        aria-label="Loading Recall Rush workspace"
                        className={`flex min-h-80 items-center justify-center rounded-2xl border p-6 text-center ${styles.border} ${styles.secondaryBg}`}
                    >
                        <p className={styles.secondaryText}>Preparing the Recall Rush workspace…</p>
                    </main>
                </div>
            )}

            {selectedNoteId && loadError && !loading && (
                <div className="grid items-start gap-2.5 lg:grid-cols-[minmax(320px,0.48fr)_minmax(0,1fr)]">
                    <aside className={`rounded-xl border p-4 ${styles.border} ${styles.secondaryBg}`}>
                        <button
                            type="button"
                            onClick={() => setSearchParams({ notebookId: selectedNotebookId })}
                            className={`inline-flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm font-medium ${styles.buttonFrost}`}
                        >
                            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                            Back
                        </button>
                    </aside>
                    <main className={`rounded-2xl border p-6 ${styles.border} ${styles.secondaryBg}`}>
                        <p role="alert" className={`mb-4 text-sm ${styles.studyDanger}`}>
                            {loadError}
                        </p>
                        <button
                            type="button"
                            onClick={() => navigate(0)}
                            className={`min-h-11 rounded-lg px-4 text-sm font-medium ${styles.buttonFrost}`}
                        >
                            Retry loading note
                        </button>
                    </main>
                </div>
            )}

            {!selectedNoteId && (!loading || notes.length > 0) && !loadError && (
                selectedNotebook ? (
                    <div className="grid items-start gap-2.5 lg:grid-cols-[minmax(320px,0.48fr)_minmax(0,1fr)]">
                        <aside className={`rounded-xl border p-6  ${styles.border} ${styles.secondaryBg}`}>
                            <RecallRushNotebookNotes
                                notebook={selectedNotebook}
                                notes={selectedNotebookNotes}
                                attempts={visibleHistory}
                                styles={styles}
                                onBack={() => setSearchParams({})}
                                onSelectNote={(savedNote) =>
                                    setSearchParams({
                                        notebookId: selectedNotebook.id,
                                        noteId: savedNote.id,
                                    })
                                }
                            />
                        </aside>
                        <main
                            aria-label="Recall Rush challenge workspace"
                            className={`flex min-h-80 items-center justify-center rounded-2xl border border-dashed p-6 text-center ${styles.border} ${styles.secondaryBg}`}
                        >
                            <p className={styles.secondaryText}>
                                Choose a note from the list to open its Recall Rush workspace.
                            </p>
                        </main>
                    </div>
                ) : (
                    <section aria-label="Notebooks">
                        <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <label className="relative block w-full min-w-0 sm:max-w-sm">
                                <span className="sr-only">Search notebooks</span>
                                <Search
                                    className={`pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 ${styles.secondaryText}`}
                                    aria-hidden="true"
                                />
                                <input
                                    type="search"
                                    value={notebookSearchQuery}
                                    onChange={(event) => setNotebookSearchQuery(event.target.value)}
                                    placeholder="Search notebooks"
                                    className={`min-h-11 w-full rounded-lg border py-2 pl-10 pr-3 text-sm ${styles.input}`}
                                />
                            </label>
                            <RecallRushHistory attempts={visibleHistory} styles={styles} />
                        </div>
                        {filteredNotebooks.length ? (
                            <ul className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
                                {filteredNotebooks.map((notebook) => (
                                    <li key={notebook.id}>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setNotebookSearchQuery("");
                                                setSearchParams({ notebookId: notebook.id });
                                            }}
                                            aria-label={`Choose ${notebook.name} and select a note`}
                                            className={`group flex min-h-40 w-full flex-col justify-between rounded-xl border p-4 text-left transition ${styles.secondaryBgHover} ${styles.border} ${styles.secondaryBg} ${styles.studyFocusRing}`}
                                        >
                                            <span className="flex flex-col items-start gap-3">
                                                <span className="text-xs">
                                                    {notebook.noteCount} {notebook.noteCount === 1 ? "note" : "notes"}
                                                </span>
                                                <span className="block break-words text-base font-semibold sm:text-lg">
                                                    {notebook.name}
                                                </span>
                                            </span>
                                            <span className={`mt-5 inline-flex w-full items-center gap-2 text-xs ${styles.secondaryText}`}>
                                                {formatEditedDate(notebook.lastEditedAt)}
                                                <ArrowRight className="ml-auto h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
                                            </span>
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <p className={`rounded-xl border border-dashed p-5 text-sm ${styles.border} ${styles.secondaryText}`}>
                                {notebookQuery
                                    ? `No notebooks match “${notebookSearchQuery.trim()}”.`
                                    : "No notes found. Add a note to a notebook to begin."}
                            </p>
                        )}
                    </section>
                )
            )}

            {note && !loading && !loadError && (
                <RecallRushNoteWorkspace
                    active={active}
                    answerInput={answerInput}
                    answerReview={answerReview}
                    blocker={blocker}
                    cancelLeave={cancelLeave}
                    confirmLeave={confirmLeave}
                    correctCount={correctCount}
                    currentQuestion={currentQuestion}
                    currentResponse={currentResponse}
                    discardingSession={discardingSession}
                    elapsedSeconds={elapsedSeconds}
                    gradingAnswer={gradingAnswer}
                    incorrectCount={incorrectCount}
                    missed={missed}
                    note={note}
                    noteHistory={noteHistory}
                    preparationError={preparationError}
                    preparationProgress={preparationProgress}
                    questionTimeExpired={questionTimeExpired}
                    remainingSeconds={remainingSeconds}
                    retrySave={retrySave}
                    retryTimedOutQuestion={retryTimedOutQuestion}
                    saveState={saveState}
                    session={session}
                    setAnswerInput={setAnswerInput}
                    startingAttempt={startingAttempt}
                    startCooldownSeconds={startCooldownSeconds}
                    startFullAttempt={startFullAttempt}
                    submitAnswer={submitAnswer}
                    nextQuestion={nextQuestion}
                    accuracy={accuracy}
                    styles={styles}
                />
            )}
        </div>
    );
}
