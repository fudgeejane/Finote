import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import Styling from "../../components/theme/Styling";
import RecallRushHistory from "../../components/utils/recall-rush/RecallRushHistory";
import RecallRushNoteWorkspace from "../../components/utils/recall-rush/RecallRushNoteWorkspace";
import StudyNotebookPicker from "../../components/utils/shared/StudyNotebookPicker";
import StudyToolListControls from "../../components/utils/shared/StudyToolListControls";
import StudyToolLoadingSkeleton from "../../components/utils/shared/StudyToolLoadingSkeleton";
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
            <header className={`border-b pb-6 ${styles.border}`}>
                <div>
                    <h1 className={styles.pageHeaderText}>Recall Rush</h1>
                    <p className={styles.pageSubheadText}>
                        Practice active recall from your saved notes.
                    </p>
                </div>
            </header>

            {loading && !selectedNoteId && notes.length === 0 && (
                <StudyToolLoadingSkeleton
                    styles={styles}
                    tool="Recall Rush"
                    view="notebooks"
                    notebookControls={(
                        <StudyToolListControls
                            styles={styles}
                            query={notebookSearchQuery}
                            onQueryChange={setNotebookSearchQuery}
                            placeholder="Search subjects"
                            action={<RecallRushHistory attempts={visibleHistory} styles={styles} />}
                        />
                    )}
                />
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
                <StudyToolLoadingSkeleton styles={styles} tool="Recall Rush" view="workspace" />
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
                        <aside className={`rounded-xl border p-6 ${styles.border} ${styles.secondaryBg}`}>
                            <StudyNotebookPicker
                                notebooks={notebooks}
                                selectedNotebook={selectedNotebook}
                                notes={selectedNotebookNotes}
                                onBack={() => {
                                    setNotebookSearchQuery("");
                                    setSearchParams({});
                                }}
                                onSelectNote={(savedNote) =>
                                    setSearchParams({
                                        notebookId: selectedNotebook.id,
                                        noteId: savedNote.id,
                                    })
                                }
                                headerAction={
                                    <RecallRushHistory
                                        attempts={visibleHistory}
                                        styles={styles}
                                        compactButton
                                    />
                                }
                                emptyMessage="This subject has no notes yet."
                                searchQuery={notebookSearchQuery}
                                onSearchQueryChange={setNotebookSearchQuery}
                                styles={styles}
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
                    <StudyNotebookPicker
                        notebooks={notebooks}
                        selectedNotebook={null}
                        notes={[]}
                        onSelectNotebook={(notebook) => {
                            setNotebookSearchQuery("");
                            setSearchParams({ notebookId: notebook.id });
                        }}
                        headerAction={<RecallRushHistory attempts={visibleHistory} styles={styles} />}
                        emptyMessage="No notes found. Add a note to a subject to begin."
                        searchQuery={notebookSearchQuery}
                        onSearchQueryChange={setNotebookSearchQuery}
                        styles={styles}
                    />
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
