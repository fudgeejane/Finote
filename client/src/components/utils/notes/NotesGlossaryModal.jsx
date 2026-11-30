import { useEffect, useRef, useState } from "react";

export default function NotesGlossaryModal({
    activeNote,
    activeNoteHasUnsavedChanges,
    glossary,
    glossaryKey,
    insightsLoading,
    insightsError,
    styles,
    onClose,
    onGenerate,
}) {
    const [glossaryProgress, setGlossaryProgress] = useState(0);
    const progressRef = useRef(0);
    const previousLoadingRef = useRef(false);

    const noteGlossaryKey = activeNote ? `${activeNote.id}\u0000${activeNote.content}` : "";
    const glossaryReady = Boolean(
        activeNote &&
        !insightsLoading &&
        !insightsError &&
        glossaryKey === noteGlossaryKey &&
        glossary
    );

    useEffect(() => {
        const justStartedLoading = insightsLoading && !previousLoadingRef.current;
        previousLoadingRef.current = insightsLoading;
        if (!insightsLoading && !glossaryReady) {
            return undefined;
        }
        if (justStartedLoading) progressRef.current = 0;

        const target = insightsLoading ? 92 : 100;
        const duration = insightsLoading ? 12000 : 700;
        const startingProgress = Math.min(progressRef.current, target);
        const startedAt = performance.now();
        let animationFrame;

        const animateProgress = (now) => {
            const ratio = Math.min(1, (now - startedAt) / duration);
            const easedRatio = 1 - ((1 - ratio) ** 3);
            const nextProgress = startingProgress + ((target - startingProgress) * easedRatio);
            progressRef.current = nextProgress;
            setGlossaryProgress(nextProgress);
            if (ratio < 1) animationFrame = window.requestAnimationFrame(animateProgress);
        };

        animationFrame = window.requestAnimationFrame(animateProgress);

        return () => window.cancelAnimationFrame(animationFrame);
    }, [glossaryReady, insightsLoading]);

    if (!activeNote) return null;

    const visibleProgress = insightsLoading && glossaryProgress >= 99.99 ? 0 : glossaryProgress;
    const progressComplete = glossaryReady && visibleProgress >= 99.99;
    const showProgress = insightsLoading || (glossaryReady && !progressComplete);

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
                aria-labelledby="study-guide-title"
                className={`flex max-h-dvh w-full max-w-xl flex-col overflow-hidden  border-l shadow-2xl  ${styles.border} ${styles.modalBg}`}
            >
                <header className={`flex items-start justify-between gap-4 border-b ${styles.border} p-4`}>
                    <div>
                        <h2 id="study-guide-title" className={`${styles.modalHeaderText}`}>Finnie Insights</h2>
                        <p className={`${styles.modalSubheadText}`}>{activeNote.title}</p>
                    </div>
                    
                </header>

                <div className="modal-scroll min-h-0 flex-1 px-6 py-4 overflow-y-auto">
                    {showProgress && (
                        <div role="status" aria-live="polite" className={`py-8 text-sm ${styles.secondaryText}`}>
                            <div className="mb-3 flex items-center justify-between gap-4">
                                <span>Generating a source-grounded glossary...</span>
                                <span className="font-semibold tabular-nums">{Math.round(visibleProgress)}%</span>
                            </div>
                            <div
                                role="progressbar"
                                aria-label="Glossary generation progress"
                                aria-valuemin="0"
                                aria-valuemax="100"
                                aria-valuenow={Math.round(visibleProgress)}
                                className={`h-2 w-full overflow-hidden rounded-full ${styles.stepTrack}`}
                            >
                                <div
                                    className={`h-full rounded-full ${styles.stepProgress}`}
                                    style={{ width: `${visibleProgress}%` }}
                                />
                            </div>
                        </div>
                    )}
                    {insightsError && <p role="alert" className={`mb-4 rounded-lg border p-4  text-sm ${styles.redBg2} ${styles.redBorder}`}>{insightsError}</p>}
                    {progressComplete && (
                        <>
                            {glossary.sourceTruncated && <p className={`mb-4 rounded-lg border p-3 text-xs ${styles.secondaryText} ${styles.border} ${styles.headerBg}`}>This note is long, so Finnie sampled sections from across it. These insights may not cover every detail.</p>}
                            {glossary.entries.length ? (
                                <dl className="space-y-2.5">
                                    {glossary.entries.map((entry) => (
                                        <div key={entry.term} className={`rounded-lg border p-4 ${styles.border}`}>
                                            <dt className={`font-semibold ${styles.blueText}`}>{entry.term}</dt>
                                            <dd className={`mt-1 text-sm leading-relaxed ${styles.secondaryText}`}>{entry.definition}</dd>
                                        </div>
                                    ))}
                                </dl>
                            ) : <p className={`py-8 text-center text-sm ${styles.secondaryText}`}>No key terms were found in this note.</p>}
                        </>
                    )}
                    {!showProgress && !progressComplete && (!glossary || glossaryKey !== noteGlossaryKey) && !insightsError && (
                        <p className={`py-8 text-center text-sm ${styles.secondaryText}`}>Generate updated insights for this note.</p>
                    )}
                </div>

                <footer className={`flex items-center justify-end gap-1.5  border-t ${styles.border} p-4`}>
                    <button
                        type="button"
                        onClick={onClose}
                        className={`rounded-lg px-4 py-2 text-sm ${styles.buttonFrost} disabled:cursor-not-allowed disabled:opacity-60`}
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        disabled={insightsLoading || (glossaryReady && !progressComplete) || activeNoteHasUnsavedChanges}
                        onClick={() => onGenerate(Boolean(glossary))}
                        className={`rounded-lg px-4 py-2 text-sm ${styles.buttonPrimary} disabled:cursor-not-allowed disabled:opacity-60`}
                    >
                        {insightsLoading ? "Generating…" : glossary ? "Regenerate glossary" : "Generate glossary"}
                    </button>
                </footer>
            </section>
        </div>
    );
}
