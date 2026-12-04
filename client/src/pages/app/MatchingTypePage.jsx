import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useBlocker, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import toast from "../../components/utils/shared/toast.js";
import Styling from "../../components/theme/Styling";
import MatchingConfirmationDialog from "../../components/utils/matching-type/MatchingConfirmationDialog";
import MatchingTypeHistory from "../../components/utils/matching-type/MatchingTypeHistory";
import MatchingNotebookPanel from "../../components/utils/matching-type/MatchingNotebookPanel";
import MatchingRoundBoard from "../../components/utils/matching-type/MatchingRoundBoard";
import StudyNotebookPicker from "../../components/utils/shared/StudyNotebookPicker";
import StudyToolListControls from "../../components/utils/shared/StudyToolListControls";
import StudyToolLoadingSkeleton from "../../components/utils/shared/StudyToolLoadingSkeleton";
import useDialogFocus from "../../components/utils/dialogs/useDialogFocus";
import { useAuth } from "../../auth/AuthContext";
import { sortNotebooksNewestFirst } from "../../features/dashboard/dashboardHelpers";
import { waitForMinimumStudyToolLoading } from "../../features/study-tools/loadingUtils";
import {
    createAttemptId,
    createPlayableRound,
    currentTimestamp,
    getCompletedMatchingPairs,
    getMatchingSection,
} from "../../features/matching-type/matchingTypeHelpers";

export default function MatchingTypePage() {
    const styles = Styling();
    const { notebookId, noteId } = useParams();
    const navigate = useNavigate();
    const { apiRequest } = useAuth();
    const [notebooks, setNotebooks] = useState([]);
    const [notebookSearchQuery, setNotebookSearchQuery] = useState("");
    const [notebook, setNotebook] = useState(null);
    const [notes, setNotes] = useState([]);
    const [history, setHistory] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [generationStatus, setGenerationStatus] = useState("idle");
    const [generationProgress, setGenerationProgress] = useState({
        completedBatches: 0,
        totalBatches: 0,
        noteTitle: "",
        noteBatch: 0,
        noteBatchCount: 0,
        pairCount: 0,
    });
    const [generationError, setGenerationError] = useState(null);
    const [pairs, setPairs] = useState([]);
    const [round, setRound] = useState(null);
    const [currentSectionIndex, setCurrentSectionIndex] = useState(0);
    const [matchedPairs, setMatchedPairs] = useState(() => new Set());
    const [wrongTermIndices, setWrongTermIndices] = useState(() => new Set());
    const [selectedTerm, setSelectedTerm] = useState(null);
    const [selectedDefinition, setSelectedDefinition] = useState(null);
    const [wrongPair, setWrongPair] = useState(null);
    const [attempts, setAttempts] = useState(0);
    const [dismissedAttemptId, setDismissedAttemptId] = useState("");
    const [startedAt, setStartedAt] = useState(0);
    const [now, setNow] = useState(0);
    const [attemptId, setAttemptId] = useState("");
    const [savingAttempt, setSavingAttempt] = useState(false);
    const [saveError, setSaveError] = useState("");
    const [restartConfirmOpen, setRestartConfirmOpen] = useState(false);
    const [readyToStart, setReadyToStart] = useState(false);
    const [countdown, setCountdown] = useState(null);
    const previousArrangementRef = useRef("");
    const wrongTimerRef = useRef(null);
    const glossaryCacheRef = useRef(new Map());
    const generationRunRef = useRef(0);
    const saveInFlightRef = useRef(false);
    const savedAttemptIdRef = useRef("");
    const pendingAttemptRef = useRef(null);
    const leaveDialogRef = useRef(null);
    const restartDialogRef = useRef(null);

    const startGeneratedRound = useCallback((generatedPairs) => {
        setPairs(generatedPairs);
        setRound(null);
        setCurrentSectionIndex(0);
        setMatchedPairs(new Set());
        setWrongTermIndices(new Set());
        setSelectedTerm(null);
        setSelectedDefinition(null);
        setWrongPair(null);
        setAttempts(0);
        setDismissedAttemptId("");
        setStartedAt(0);
        setNow(currentTimestamp());
        setAttemptId("");
        setReadyToStart(generatedPairs.length >= 2);
    }, []);

    const processNotebookNotes = useCallback(async (noteList, runId, targetNotebookId) => {
        setGenerationStatus("processing");
        setGenerationError(null);
        const totalBatches = noteList.reduce((total, note) => total + note.batchCount, 0);
        setGenerationProgress({
            completedBatches: 0,
            totalBatches,
            noteTitle: "",
            noteBatch: 0,
            noteBatchCount: 0,
            pairCount: 0,
        });
        const entries = [];
        const seenPairs = new Set();
        if (!noteList.length || totalBatches === 0) {
            setGenerationStatus("ready");
            startGeneratedRound([]);
            return;
        }
        let completedBatches = 0;
        for (let index = 0; index < noteList.length; index += 1) {
            if (generationRunRef.current !== runId) return;
            const note = noteList[index];
            for (let batchIndex = 0; batchIndex < note.batchCount; batchIndex += 1) {
                if (generationRunRef.current !== runId) return;
                const cacheKey = `${note.id}:${note.updatedAt || ""}:${batchIndex}`;
                setGenerationProgress({
                    completedBatches,
                    totalBatches,
                    noteTitle: note.title || `Note ${index + 1}`,
                    noteBatch: batchIndex + 1,
                    noteBatchCount: note.batchCount,
                    pairCount: entries.length,
                });
                try {
                    let batchEntries = glossaryCacheRef.current.get(cacheKey);
                    if (!batchEntries) {
                        const { batch } = await apiRequest(
                            `/study-materials/matching-type/notebooks/${encodeURIComponent(targetNotebookId)}/notes/${encodeURIComponent(note.id)}/batches/${batchIndex}`,
                            { method: "POST", body: "{}" }
                        );
                        if (generationRunRef.current !== runId) return;
                        batchEntries = batch.entries || [];
                        if (glossaryCacheRef.current.size >= 100) {
                            glossaryCacheRef.current.delete(glossaryCacheRef.current.keys().next().value);
                        }
                        glossaryCacheRef.current.set(cacheKey, batchEntries);
                    }
                    if (generationRunRef.current !== runId) return;
                    for (const entry of batchEntries) {
                        const term = String(entry.term || "").trim();
                        const definition = String(entry.definition || "").trim();
                        const key = `${term.toLocaleLowerCase()}|${definition.toLocaleLowerCase()}`;
                        if (!term || !definition || seenPairs.has(key)) continue;
                        seenPairs.add(key);
                        entries.push({ cardIndex: entries.length, term, definition });
                    }
                    completedBatches += 1;
                    setGenerationProgress({
                        completedBatches,
                        totalBatches,
                        noteTitle: note.title || `Note ${index + 1}`,
                        noteBatch: batchIndex + 1,
                        noteBatchCount: note.batchCount,
                        pairCount: entries.length,
                    });
                } catch (generationFailure) {
                    if (generationRunRef.current !== runId) return;
                    setGenerationError({
                        noteTitle: note.title || `Note ${index + 1}`,
                        batchIndex: batchIndex + 1,
                        message: generationFailure.message,
                    });
                    toast.error(generationFailure.message);
                    setGenerationStatus("error");
                    return;
                }
            }
        }
        if (generationRunRef.current !== runId) return;
        await new Promise((resolve) => window.setTimeout(resolve, 650));
        if (generationRunRef.current !== runId) return;
        setGenerationStatus("ready");
        startGeneratedRound(entries);
    }, [apiRequest, startGeneratedRound]);

    useEffect(() => {
        let mounted = true;
        const runId = ++generationRunRef.current;
        const load = async () => {
            const loadingStartedAt = Date.now();
            setLoading(true);
            setError("");
            setNotebook(null);
            setNotes([]);
            setPairs([]);
            setRound(null);
            setGenerationStatus("idle");
            setGenerationError(null);
            setReadyToStart(false);
            setCountdown(null);
            setHistory([]);
            try {
                if (notebookId) {
                    const [notebookResponse, historyResponse] = await Promise.all([
                        apiRequest(`/study-materials/matching-type/notebooks/${encodeURIComponent(notebookId)}/manifest`),
                        apiRequest(`/study-materials/matching-type/history?notebookId=${encodeURIComponent(notebookId)}`),
                    ]);
                    if (!mounted || generationRunRef.current !== runId) return;
                    const savedNotes = (notebookResponse.notes || []).map((note) => ({
                        ...note,
                        hasContent: note.batchCount > 0,
                    }));
                    setNotebook(notebookResponse.notebook);
                    setNotes(savedNotes);
                    setHistory(historyResponse.attempts || []);
                    await waitForMinimumStudyToolLoading(loadingStartedAt);
                    if (!mounted || generationRunRef.current !== runId) return;
                    setLoading(false);
                    if (noteId) {
                        const selectedNote = savedNotes.find((note) => note.id === noteId);
                        if (!selectedNote) throw new Error("The selected note was not found in this subject.");
                        await processNotebookNotes([selectedNote], runId, notebookId);
                    }
                } else {
                    const [notebookResponse, historyResponse] = await Promise.all([
                        apiRequest("/notebooks"),
                        apiRequest("/study-materials/matching-type/history"),
                    ]);
                    if (mounted && generationRunRef.current === runId) {
                        setNotebooks(sortNotebooksNewestFirst(notebookResponse.notebooks || []));
                        setHistory(historyResponse.attempts || []);
                    }
                }
            } catch (loadError) {
                if (mounted && generationRunRef.current === runId) {
                    setError(loadError.message);
                    toast.error(loadError.message);
                }
            } finally {
                await waitForMinimumStudyToolLoading(loadingStartedAt);
                if (mounted && generationRunRef.current === runId) setLoading(false);
            }
        };
        load();
        return () => {
            mounted = false;
            generationRunRef.current += 1;
        };
    }, [apiRequest, noteId, notebookId, processNotebookNotes]);

    const roundComplete = Boolean(round && matchedPairs.size === round.terms.length);
    const currentSection = round ? getMatchingSection(round, currentSectionIndex) : null;
    const currentSectionMatches = currentSection
        ? currentSection.terms.filter(({ cardIndex }) => matchedPairs.has(cardIndex)).length
        : 0;
    const currentSectionComplete = Boolean(
        currentSection && currentSectionMatches === currentSection.terms.length
    );
    const activeRound = Boolean(round && !roundComplete);
    const elapsedSeconds = startedAt ? Math.floor((now - startedAt) / 1000) : 0;
    const selectedNote = noteId ? notes.find((item) => item.id === noteId) : null;
    const noteHistory = noteId
        ? history.filter((attempt) => attempt.noteId === noteId)
        : history;
    const blocker = useBlocker(activeRound);
    const sectionIndexForAdvance = currentSection?.index;
    const sectionCountForAdvance = currentSection?.count;

    useEffect(() => {
        if (
            !currentSectionComplete ||
            roundComplete ||
            sectionIndexForAdvance === undefined ||
            sectionIndexForAdvance >= sectionCountForAdvance - 1
        ) return undefined;
        const timer = window.setTimeout(
            () => setCurrentSectionIndex((index) => index + 1),
            650
        );
        return () => window.clearTimeout(timer);
    }, [currentSectionComplete, roundComplete, sectionCountForAdvance, sectionIndexForAdvance]);

    const startRound = useCallback(() => {
        if (wrongTimerRef.current) window.clearTimeout(wrongTimerRef.current);
        const newRound = createPlayableRound(pairs, previousArrangementRef.current);
        if (newRound) previousArrangementRef.current = newRound.key;
        const started = newRound ? currentTimestamp() : 0;
        setRound(newRound);
        setCurrentSectionIndex(0);
        setMatchedPairs(new Set());
        setSelectedTerm(null);
        setSelectedDefinition(null);
        setWrongPair(null);
        setAttempts(0);
        setDismissedAttemptId("");
        setStartedAt(started);
        setNow(started || currentTimestamp());
        setAttemptId(newRound ? createAttemptId() : "");
        setSaveError("");
        setRestartConfirmOpen(false);
        setReadyToStart(false);
        setCountdown(null);
    }, [pairs]);

    const cancelLaunch = useCallback(() => {
        setReadyToStart(false);
        setCountdown(null);
        navigate(`/matching-type/${encodeURIComponent(notebookId)}`);
    }, [navigate, notebookId]);

    useEffect(() => {
        if (countdown === null) return undefined;
        const timer = window.setTimeout(() => {
            if (countdown === 1) {
                setCountdown(null);
                startRound();
            } else {
                setCountdown((current) => current === null ? null : current - 1);
            }
        }, 1000);
        return () => window.clearTimeout(timer);
    }, [countdown, startRound]);

    const requestRestart = () => {
        if (attempts > 0 || matchedPairs.size > 0) setRestartConfirmOpen(true);
        else startRound();
    };

    const saveCompletedAttempt = useCallback(async (completedAttempt) => {
        if (!notebook || !completedAttempt || saveInFlightRef.current || savedAttemptIdRef.current === completedAttempt.attemptId) return;
        saveInFlightRef.current = true;
        setSavingAttempt(true);
        setSaveError("");
        try {
            const completedPairs = getCompletedMatchingPairs(pairs, completedAttempt.cardIndices);
            const { attempt } = await apiRequest(
                `/study-materials/matching-type/notebooks/${encodeURIComponent(notebook.id)}/attempts`,
                {
                    method: "POST",
                    body: JSON.stringify({
                        attemptId: completedAttempt.attemptId,
                        elapsedSeconds: completedAttempt.elapsedSeconds,
                        attempts: completedAttempt.attempts,
                        noteId,
                        pairs: completedPairs,
                        missedTerms: pairs
                            .filter((pair) => completedAttempt.wrongTermIndices.includes(pair.cardIndex))
                            .map((pair) => pair.term),
                    }),
                }
            );
            savedAttemptIdRef.current = completedAttempt.attemptId;
            setHistory((current) => [
                attempt,
                ...current.filter((entry) => entry.attemptId !== completedAttempt.attemptId),
            ]);
            toast.success("Matching Type attempt saved.");
        } catch (saveAttemptError) {
            setSaveError(saveAttemptError.message);
            toast.error(saveAttemptError.message);
        } finally {
            saveInFlightRef.current = false;
            setSavingAttempt(false);
        }
    }, [apiRequest, noteId, notebook, pairs]);

    const retrySave = () => {
        void saveCompletedAttempt(pendingAttemptRef.current);
    };

    useEffect(() => {
        if (!activeRound) return undefined;
        const timer = window.setInterval(() => setNow(currentTimestamp()), 1000);
        const warnBeforeUnload = (event) => {
            event.preventDefault();
            event.returnValue = "";
        };
        window.addEventListener("beforeunload", warnBeforeUnload);
        return () => {
            window.clearInterval(timer);
            window.removeEventListener("beforeunload", warnBeforeUnload);
        };
    }, [activeRound]);

    useEffect(() => () => {
        if (wrongTimerRef.current) window.clearTimeout(wrongTimerRef.current);
    }, []);

    useDialogFocus(leaveDialogRef, () => blocker.reset?.(), false, blocker.state === "blocked");
    useDialogFocus(restartDialogRef, () => setRestartConfirmOpen(false), false, restartConfirmOpen);

    const checkPair = (termIndex, definitionIndex) => {
        const checkedAt = currentTimestamp();
        const updatedAttempts = attempts + 1;
        setAttempts(updatedAttempts);
        setNow(checkedAt);
        setSelectedTerm(null);
        setSelectedDefinition(null);
        if (termIndex === definitionIndex) {
            const completedCardIndices = [...matchedPairs, termIndex];
            setMatchedPairs(new Set(completedCardIndices));
            if (round && completedCardIndices.length === round.terms.length) {
                const completedAttempt = {
                    attemptId,
                    cardIndices: completedCardIndices,
                    wrongTermIndices: [...wrongTermIndices],
                    elapsedSeconds: Math.max(0, Math.floor((checkedAt - startedAt) / 1000)),
                    attempts: updatedAttempts,
                };
                pendingAttemptRef.current = completedAttempt;
                void saveCompletedAttempt(completedAttempt);
            }
            return;
        }
        setWrongTermIndices((current) => new Set([...current, termIndex]));
        setWrongPair({ termIndex, definitionIndex });
        wrongTimerRef.current = window.setTimeout(() => {
            setWrongPair(null);
        }, 800);
    };

    const chooseTerm = (cardIndex) => {
        if (matchedPairs.has(cardIndex) || wrongPair) return;
        if (selectedDefinition !== null) {
            checkPair(cardIndex, selectedDefinition);
            return;
        }
        setSelectedTerm((current) => current === cardIndex ? null : cardIndex);
    };

    const chooseDefinition = (cardIndex) => {
        if (matchedPairs.has(cardIndex) || wrongPair) return;
        if (selectedTerm !== null) {
            checkPair(selectedTerm, cardIndex);
            return;
        }
        setSelectedDefinition((current) => current === cardIndex ? null : cardIndex);
    };

    const retryGeneration = () => {
        if (notebook && selectedNote) {
            void processNotebookNotes([selectedNote], generationRunRef.current, notebook.id);
        }
    };

    const progressPercent = generationProgress.totalBatches
        ? Math.floor((generationProgress.completedBatches / generationProgress.totalBatches) * 100)
        : 0;

    return (
        <div className={`study-tools-motion mx-auto w-full max-w-7xl space-y-6 ${styles.primaryText}`}>
            <header className={`border-b pb-6 ${styles.border}`}>
                <h1 className={styles.pageHeaderText}>Matching Type</h1>
                <p className={styles.pageSubheadText}>
                    Choose a notebook and a note. Each round uses only that note.
                </p>
            </header>

            {loading && (
                <StudyToolLoadingSkeleton
                    styles={styles}
                    tool="Matching Type"
                    view={notebookId ? (noteId ? "workspace" : "notes") : "notebooks"}
                    notebookControls={!notebookId ? (
                        <StudyToolListControls
                            styles={styles}
                            query={notebookSearchQuery}
                            onQueryChange={setNotebookSearchQuery}
                            placeholder="Search subjects"
                            action={<MatchingTypeHistory attempts={history} styles={styles} />}
                        />
                    ) : null}
                />
            )}
            {error && (
                <button
                    type="button"
                    onClick={() => navigate(0)}
                    className={`min-h-11 rounded-lg px-4 text-sm font-medium ${styles.buttonFrost}`}
                >
                    Retry loading Matching Type
                </button>
            )}

            {!notebookId && !loading && !error && (
                <StudyNotebookPicker
                    notebooks={notebooks}
                    selectedNotebook={null}
                    notes={[]}
                    onSelectNotebook={(item) => {
                        setNotebookSearchQuery("");
                        navigate(`/matching-type/${encodeURIComponent(item.id)}`);
                    }}
                    headerAction={<MatchingTypeHistory attempts={history} styles={styles} />}
                    emptyMessage="You don’t have any subjects yet. Create a subject and add notes to begin."
                    styles={styles}
                    searchQuery={notebookSearchQuery}
                    onSearchQueryChange={setNotebookSearchQuery}
                />
            )}

            {notebook && !loading && !error && !noteId && (
                <div className="grid items-start gap-2.5 lg:grid-cols-[minmax(320px,0.48fr)_minmax(0,1fr)]">
                    <aside className={`rounded-xl border p-6 ${styles.border} ${styles.secondaryBg}`}>
                        <StudyNotebookPicker
                            notebooks={notebooks}
                            selectedNotebook={notebook}
                            notes={notes}
                            attempts={history}
                            onSelectNote={(item) => navigate(`/matching-type/${encodeURIComponent(notebook.id)}/${encodeURIComponent(item.id)}`)}
                            onBack={() => {
                                setNotebookSearchQuery("");
                                navigate("/matching-type");
                            }}
                            headerAction={
                                <MatchingTypeHistory
                                    attempts={history}
                                    styles={styles}
                                    notebookTitle={notebook.name || notebook.title}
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
                        aria-label="Matching Type workspace"
                        className={`flex min-h-80 items-center justify-center rounded-2xl border border-dashed p-6 text-center ${styles.border} ${styles.secondaryBg}`}
                    >
                        <p className={styles.secondaryText}>
                            Choose a note from the list to open its Matching Type workspace.
                        </p>
                    </main>
                </div>
            )}

            {notebook && selectedNote && !loading && !error && (
                <div className="grid items-start gap-2.5 lg:grid-cols-[minmax(280px,0.42fr)_minmax(0,1fr)]">
                    <aside className={`space-y-4 rounded-xl border p-6 lg:sticky lg:top-4 ${styles.border} ${styles.secondaryBg}`}>
                        <div className={`flex items-center justify-between gap-2 border-b pb-4 ${styles.border}`}>
                            <Link
                                to={`/matching-type/${encodeURIComponent(notebookId)}`}
                                className={`inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-semibold ${styles.buttonFrost} ${styles.studyFocusRing}`}
                            >
                                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                                Back
                            </Link>
                            <MatchingTypeHistory
                                attempts={noteHistory}
                                styles={styles}
                                notebookTitle={notebook.name || notebook.title}
                                noteTitle={selectedNote.title}
                                compactButton
                            />
                        </div>
                        <MatchingNotebookPanel
                            note={selectedNote}
                            pairCount={generationStatus === "processing" ? generationProgress.pairCount : pairs.length}
                            generationStatus={generationStatus}
                            generationProgress={generationProgress}
                            generationError={generationError}
                            progressPercent={progressPercent}
                            onRetryGeneration={retryGeneration}
                            gameStats={round ? {
                                matched: matchedPairs.size,
                                total: round.terms.length,
                                elapsedSeconds,
                                attempts,
                            } : null}
                            activeRound={activeRound}
                            roundComplete={roundComplete}
                            completionDismissed={dismissedAttemptId === attemptId}
                            onViewResults={() => setDismissedAttemptId("")}
                            onPlayAgain={startRound}
                            onRestart={requestRestart}
                            readyToStart={readyToStart}
                            countdown={countdown}
                            onStart={() => setCountdown(3)}
                            onCancel={cancelLaunch}
                            styles={styles}
                        />
                    </aside>
                    <main className="min-w-0 space-y-4">
                        {round && currentSection ? (
                            <MatchingRoundBoard
                                currentSection={currentSection}
                                pairs={pairs}
                                currentSectionComplete={currentSectionComplete}
                                matchedPairs={matchedPairs}
                                totalPairs={round.terms.length}
                                completionDismissed={dismissedAttemptId === attemptId}
                                selectedTerm={selectedTerm}
                                selectedDefinition={selectedDefinition}
                                wrongPair={wrongPair}
                                roundComplete={roundComplete}
                                attempts={attempts}
                                elapsedSeconds={elapsedSeconds}
                                savingAttempt={savingAttempt}
                                saveError={saveError}
                                onSelectTerm={chooseTerm}
                                onSelectDefinition={chooseDefinition}
                                onDismissCompletion={() => setDismissedAttemptId(attemptId)}
                                onRetrySave={retrySave}
                                onPlayAgain={startRound}
                                styles={styles}
                            />
                        ) : (
                            <section className={`flex min-h-80 items-center justify-center rounded-2xl border border-dashed p-6 text-center ${styles.border} ${styles.secondaryBg}`}>
                                <p className={`text-sm ${styles.secondaryText}`}>
                                    {generationStatus === "processing"
                                        ? `Preparing matching pairs from ${selectedNote.title}…`
                                        : generationError
                                            ? "Retry processing from the note panel to continue."
                                            : readyToStart
                                                ? "Start matching from the note panel when you’re ready."
                                                : "Your matching board will appear here."}
                                </p>
                            </section>
                        )}
                    </main>
                </div>
            )}

            {blocker.state === "blocked" && (
                <MatchingConfirmationDialog
                    dialogRef={leaveDialogRef}
                    titleId="leave-matching-title"
                    descriptionId="leave-matching-description"
                    title="Leave this matching round?"
                    description="Your unfinished round will be discarded and will not be recorded in history."
                    cancelLabel="Cancel"
                    confirmLabel="Discard & Leave"
                    onCancel={() => blocker.reset?.()}
                    onConfirm={() => blocker.proceed?.()}
                    styles={styles}
                />
            )}
            {restartConfirmOpen && (
                <MatchingConfirmationDialog
                    dialogRef={restartDialogRef}
                    titleId="restart-matching-title"
                    descriptionId="restart-matching-description"
                    title="Restart this round?"
                    description="Your current progress will be discarded and this unfinished round will not be added to history."
                    cancelLabel="Keep playing"
                    confirmLabel="Restart round"
                    onCancel={() => setRestartConfirmOpen(false)}
                    onConfirm={startRound}
                    styles={styles}
                />
            )}
        </div>
    );
}
