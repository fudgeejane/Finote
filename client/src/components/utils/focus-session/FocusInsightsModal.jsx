import { Brain, ChevronDown, LoaderCircle, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import Styling from "../../theme/Styling";

function NoteInsights({
    apiRequest,
    note,
    studyGuide,
    onInsightGenerated,
    expanded,
    onToggle,
    styles,
}) {
    const noteId = String(note.id || note._id || "");
    const noteTitle = note.title || "Untitled note";
    const [loading, setLoading] = useState(false);
    const [progress, setProgress] = useState(0);
    const [error, setError] = useState("");
    const requestRef = useRef(null);
    const progressIntervalRef = useRef(null);
    const completionTimeoutRef = useRef(null);

    useEffect(() => () => {
        requestRef.current?.abort();
        window.clearInterval(progressIntervalRef.current);
        window.clearTimeout(completionTimeoutRef.current);
    }, []);

    const generateInsights = async () => {
        if (requestRef.current || !noteId) return;

        const controller = new AbortController();
        requestRef.current = controller;
        setLoading(true);
        setProgress(0);
        setError("");

        progressIntervalRef.current = window.setInterval(() => {
            setProgress((currentProgress) => Math.min(currentProgress + 3, 90));
        }, 150);

        try {
            const response = await apiRequest(
                `/study-materials/study-guide/${encodeURIComponent(noteId)}`,
                { signal: controller.signal },
            );
            const generatedGuide = response.studyGuide;
            const hasValidResponse = generatedGuide?.noteId === noteId
                && Array.isArray(generatedGuide.keyConcepts)
                && Array.isArray(generatedGuide.glossary)
                && generatedGuide.keyConcepts.every((item) =>
                    typeof item?.title === "string" && typeof item?.detail === "string")
                && generatedGuide.glossary.every((item) =>
                    typeof item?.term === "string" && typeof item?.definition === "string");

            if (!hasValidResponse) {
                throw new Error("Finnie returned insights that did not match this note.");
            }
            if (controller.signal.aborted) return;

            window.clearInterval(progressIntervalRef.current);
            progressIntervalRef.current = null;
            onInsightGenerated(noteId, generatedGuide);
            setProgress(100);

            await new Promise((resolve) => {
                completionTimeoutRef.current = window.setTimeout(resolve, 350);
            });
            completionTimeoutRef.current = null;
            if (!controller.signal.aborted) setLoading(false);
        } catch (requestError) {
            if (!controller.signal.aborted) {
                setError(requestError.message || "Could not generate insights for this note.");
                setLoading(false);
            }
        } finally {
            window.clearInterval(progressIntervalRef.current);
            progressIntervalRef.current = null;
            if (requestRef.current === controller) requestRef.current = null;
        }
    };

    const toggleExpanded = () => {
        if (expanded) {
            onToggle(null);
            return;
        }

        onToggle(noteId);
        if (!studyGuide && !requestRef.current) generateInsights();
    };

    return (
        <li className={`overflow-hidden rounded-xl border ${styles.border}`}>
            <button
                type="button"
                onClick={toggleExpanded}
                aria-expanded={expanded}
                aria-controls={`focus-insights-note-${noteId}`}
                className={`flex min-h-12 w-full items-center justify-between gap-3 p-4 text-left ${styles.secondaryBgHover}`}
            >
                <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{noteTitle}</span>
                    <span className={`mt-1 block text-xs ${styles.secondaryText}`}>
                        Key concepts, terms, and glossary
                    </span>
                </span>
                <ChevronDown
                    className={`h-4 w-4 shrink-0 text-violet-500 transition-transform ${expanded ? "rotate-180" : ""}`}
                    aria-hidden="true"
                />
            </button>

            {expanded && (
                <div id={`focus-insights-note-${noteId}`} className={`border-t p-4 ${styles.border}`}>
                    {loading && (
                        <div role="status" aria-live="polite">
                            <div className={`mb-3 flex items-center justify-between gap-3 text-sm ${styles.secondaryText}`}>
                                <span className="inline-flex items-center gap-2">
                                    <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                                    Generating insights for this note...
                                </span>
                                <span className="font-semibold tabular-nums">{progress}%</span>
                            </div>
                            <div
                                role="progressbar"
                                aria-label={`Generating insights for ${noteTitle}`}
                                aria-valuemin={0}
                                aria-valuemax={100}
                                aria-valuenow={progress}
                                className={`h-2 w-full overflow-hidden rounded-full ${styles.stepTrack}`}
                            >
                                <div
                                    className={`h-full rounded-full transition-[width] duration-200 ${styles.stepProgress}`}
                                    style={{ width: `${progress}%` }}
                                />
                            </div>
                        </div>
                    )}

                    {error && (
                        <div role="alert" className={`text-sm ${styles.redText}`}>
                            <p>{error}</p>
                            <button
                                type="button"
                                onClick={generateInsights}
                                className="mt-2 font-semibold underline"
                            >
                                Try again
                            </button>
                        </div>
                    )}

                    {!loading && studyGuide && (
                        <div className="space-y-5">
                            <section aria-labelledby={`focus-concepts-${noteId}`}>
                                <h3 id={`focus-concepts-${noteId}`} className="text-sm font-semibold">
                                    Key Concepts &amp; Insights
                                </h3>
                                {studyGuide.keyConcepts.length ? (
                                    <ul className="mt-2 space-y-2">
                                        {studyGuide.keyConcepts.map((concept, index) => (
                                            <li
                                                key={`${noteId}-concept-${index}`}
                                                className={`rounded-lg border p-3 ${styles.border}`}
                                            >
                                                <h4 className={`text-sm font-semibold ${styles.blueText}`}>
                                                    {concept.title}
                                                </h4>
                                                <p className={`mt-1 text-sm leading-relaxed ${styles.secondaryText}`}>
                                                    {concept.detail}
                                                </p>
                                            </li>
                                        ))}
                                    </ul>
                                ) : (
                                    <p className={`mt-2 text-sm ${styles.secondaryText}`}>
                                        No key concepts were generated for this note.
                                    </p>
                                )}
                            </section>

                            <section aria-labelledby={`focus-glossary-${noteId}`}>
                                <h3 id={`focus-glossary-${noteId}`} className="text-sm font-semibold">
                                    Important Terms &amp; Glossary
                                </h3>
                                {studyGuide.glossary.length ? (
                                    <dl className="mt-2 space-y-2">
                                        {studyGuide.glossary.map((entry, index) => (
                                            <div
                                                key={`${noteId}-term-${index}`}
                                                className={`rounded-lg border p-3 ${styles.border}`}
                                            >
                                                <dt className={`text-sm font-semibold ${styles.blueText}`}>
                                                    {entry.term}
                                                </dt>
                                                <dd className={`mt-1 text-sm leading-relaxed ${styles.secondaryText}`}>
                                                    {entry.definition}
                                                </dd>
                                            </div>
                                        ))}
                                    </dl>
                                ) : (
                                    <p className={`mt-2 text-sm ${styles.secondaryText}`}>
                                        No important terms were generated for this note.
                                    </p>
                                )}
                            </section>
                        </div>
                    )}
                </div>
            )}
        </li>
    );
}

export default function FocusInsightsModal({
    apiRequest,
    notebookName,
    notes,
    insightsCache,
    onInsightGenerated,
    onClose,
}) {
    const styles = Styling();
    const closeRef = useRef(null);
    const [expandedNoteId, setExpandedNoteId] = useState(null);

    useEffect(() => {
        closeRef.current?.focus();
        const closeOnEscape = (event) => {
            if (event.key === "Escape") onClose();
        };
        document.addEventListener("keydown", closeOnEscape);
        return () => document.removeEventListener("keydown", closeOnEscape);
    }, [onClose]);

    return (
        <div
            className="drawer-overlay"
            role="presentation"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) onClose();
            }}
        >
            <section
                role="dialog"
                aria-modal="true"
                aria-labelledby="focus-insights-title"
                className={`flex max-h-dvh w-full max-w-xl flex-col overflow-hidden border-l shadow-2xl ${styles.border} ${styles.modalBg}`}
            >
                <header className={`flex shrink-0 items-start justify-between gap-4 border-b p-4 ${styles.border}`}>
                    <div className="min-w-0">
                        <div className="flex items-center gap-2">
                            <Brain className="h-5 w-5 text-violet-500" aria-hidden="true" />
                            <h2 id="focus-insights-title" className={styles.modalHeaderText}>
                                Finnie Insights
                            </h2>
                        </div>
                        <p className={`mt-1 truncate text-sm ${styles.modalSubheadText}`}>
                            Study insights for each note in {notebookName}
                        </p>
                    </div>
                    <button
                        ref={closeRef}
                        type="button"
                        onClick={onClose}
                        aria-label="Close Finnie Insights"
                        className={`rounded-lg p-2 ${styles.secondaryBgHover}`}
                    >
                        <X className="h-5 w-5" />
                    </button>
                </header>

                <div className="modal-scroll min-h-0 flex-1 overflow-y-auto px-6 py-4">
                    <p className={`mb-4 text-sm leading-relaxed ${styles.secondaryText}`}>
                        Expand a note to generate source-grounded key concepts, important terms, and glossary definitions.
                    </p>
                    {notes.length ? (
                        <ul className="space-y-3">
                            {notes.map((note) => {
                                const noteId = String(note.id || note._id || "");
                                return (
                                    <NoteInsights
                                        key={noteId}
                                        apiRequest={apiRequest}
                                        note={note}
                                        studyGuide={insightsCache[noteId]}
                                        onInsightGenerated={onInsightGenerated}
                                        expanded={expandedNoteId === noteId}
                                        onToggle={setExpandedNoteId}
                                        styles={styles}
                                    />
                                );
                            })}
                        </ul>
                    ) : (
                        <p className={`py-8 text-center text-sm ${styles.secondaryText}`}>
                            There are no notes available in this focus session.
                        </p>
                    )}
                </div>

                <footer className={`flex shrink-0 justify-end border-t p-4 ${styles.border}`}>
                    <button
                        type="button"
                        onClick={onClose}
                        className={`rounded-lg px-4 py-2 text-sm ${styles.buttonFrost}`}
                    >
                        Close
                    </button>
                </footer>
            </section>
        </div>
    );
}
