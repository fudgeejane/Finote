import { useEffect, useRef, useState } from "react";
import { LoaderCircle, X } from "lucide-react";
import Styling from "../../theme/Styling";
import StudyNotePicker from "../study tools/StudyNotePicker";
import showStudyToast from "../study tools/studyToast.js";
import useDialogFocus from "../study tools/useDialogFocus";

const MAX_ESTIMATED_PROGRESS = 95;

export default function FlashCardModal({ notes, notebooks, onClose, onGenerate, onComplete, initialNoteId = "" }) {
    const styles = Styling();
    const dialogRef = useRef(null);
    const initialNote = notes.find((note) => note.id === initialNoteId);
    const [selectedNotebookId, setSelectedNotebookId] = useState(initialNote?.notebookId || notebooks[0]?.id || "");
    const [selectedNoteIds, setSelectedNoteIds] = useState(initialNote ? [initialNote.id] : []);
    const [titleEdited, setTitleEdited] = useState(false);
    const [title, setTitle] = useState("");
    const [instructions, setInstructions] = useState("");
    const [loading, setLoading] = useState(false);
    const [generationProgress, setGenerationProgress] = useState(0);
    const [generationComplete, setGenerationComplete] = useState(false);
    const [generationError, setGenerationError] = useState("");

    const notebookNotes = notes.filter((note) => note.notebookId === selectedNotebookId);
    const selectedNotebook = notebooks.find((notebook) => notebook.id === selectedNotebookId);
    const firstSelectedNote = notebookNotes.find((note) => selectedNoteIds.includes(note.id));
    const suggestedTitle = firstSelectedNote?.title || selectedNotebook?.name;
    const suggestedName = suggestedTitle ? `${suggestedTitle.slice(0, 85)}: Flashcards` : "";
    const titleValue = titleEdited || !suggestedName ? title : suggestedName;
    const finalTitle = titleValue.trim();
    const validationMessage = !finalTitle
        ? "Enter a name for your flashcard set."
        : !selectedNotebookId
            ? "Select a notebook."
            : !selectedNoteIds.length
                ? "Select at least one note."
                : "";
    const canGenerate = !validationMessage;

    useDialogFocus(dialogRef, onClose, loading);

    useEffect(() => {
        if (!loading || generationComplete) return undefined;
        const timer = window.setInterval(() => {
            setGenerationProgress((current) => Math.min(current + 1, MAX_ESTIMATED_PROGRESS));
        }, 1000);
        return () => window.clearInterval(timer);
    }, [loading, generationComplete]);

    const selectNote = (noteId, checked) => {
        setSelectedNoteIds((current) => checked
            ? [...current, noteId]
            : current.filter((id) => id !== noteId));
    };

    const selectVisibleNotes = (visibleNotes, checked) => {
        const visibleIds = new Set(visibleNotes.map((note) => note.id));
        setSelectedNoteIds((current) => {
            const retained = current.filter((id) => !visibleIds.has(id));
            return checked ? [...retained, ...visibleIds] : retained;
        });
    };

    const generate = async () => {
        if (loading || !canGenerate) return;
        setGenerationError("");
        setGenerationProgress(1);
        setGenerationComplete(false);
        setLoading(true);
        let material;
        try {
            material = await onGenerate({
                title: finalTitle,
                notebookId: selectedNotebookId,
                noteIds: selectedNoteIds,
                instructions: instructions.trim(),
            });
        } catch (error) {
            const message = error.message || "Unable to generate your flashcards. Please try again.";
            setGenerationError(message);
            setGenerationProgress(0);
            setLoading(false);
            return;
        }
        setGenerationComplete(true);
        setGenerationProgress(100);
        await new Promise((resolve) => window.setTimeout(resolve, 350));
        onComplete(material);
        showStudyToast("Flashcards generated and saved.");
    };

    const inputClass = `mt-1.5 w-full rounded-lg border px-3 py-2.5 text-sm ${styles.input}`;

    return (
        <div
            className="drawer-overlay"
            style={styles.studyOverlayStyle}
            role="presentation"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget && !loading) onClose();
            }}
        >
            <section
                ref={dialogRef}
                tabIndex={-1}
                role="dialog"
                aria-modal="true"
                aria-labelledby="flashcard-modal-title"
                className={`flex h-dvh w-full max-w-none flex-col overflow-hidden border-l ${styles.border} ${styles.secondaryBg} sm:max-w-lg`}
            >
                <header className={`flex items-start justify-between gap-4 border-b px-5 py-4 sm:px-7 ${styles.border}`}>
                    <div>
                        <h2 id="flashcard-modal-title" className={`text-xl font-semibold ${styles.primaryText}`}>
                            Create a flashcard set
                        </h2>
                        <p className={`mt-1 text-sm ${styles.secondaryText}`}>
                            Flashcards cover key information across every selected note.
                        </p>
                    </div>
                    <button type="button" onClick={onClose} disabled={loading} aria-label="Close dialog" className={`rounded-full p-1 ${styles.closeButton} ${styles.studyFocusRing} disabled:cursor-not-allowed`}>
                        <X className="h-5 w-5" aria-hidden="true" />
                    </button>
                </header>

                <form noValidate onSubmit={(event) => { event.preventDefault(); void generate(); }} className="flex min-h-0 flex-1 flex-col">
                    <div className="modal-scroll min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-5 sm:px-7">
                        <label className={`block text-sm font-medium ${styles.primaryText}`}>
                            Deck name
                            <input
                                autoFocus
                                value={titleValue}
                                onChange={(event) => {
                                    setTitle(event.target.value);
                                    setTitleEdited(true);
                                }}
                                className={inputClass}
                                maxLength={100}
                                required
                            />
                        </label>

                        <label className={`block text-sm font-medium ${styles.primaryText}`}>
                            Select notebook
                            <select
                                value={selectedNotebookId}
                                onChange={(event) => {
                                    setSelectedNotebookId(event.target.value);
                                    setSelectedNoteIds([]);
                                }}
                                className={inputClass}
                                required
                            >
                                <option value="" disabled>Choose a notebook</option>
                                {notebooks.map((notebook) => (
                                    <option key={notebook.id} value={notebook.id}>{notebook.name}</option>
                                ))}
                            </select>
                        </label>

                        <StudyNotePicker
                            notes={notebookNotes}
                            selectedNoteIds={selectedNoteIds}
                            onSelectNote={selectNote}
                            onSelectVisibleNotes={selectVisibleNotes}
                            headingId="flashcard-source-notes-heading"
                        />

                        <label className={`block text-sm font-medium ${styles.primaryText}`}>
                            Additional instructions <span className={`font-normal ${styles.studyMutedText}`}>(optional)</span>
                            <textarea
                                value={instructions}
                                onChange={(event) => setInstructions(event.target.value)}
                                rows={3}
                                maxLength={1000}
                                placeholder="e.g. Focus on important definitions and key concepts."
                                className={`${inputClass} resize-none`}
                            />
                        </label>
                        {loading && (
                            <div className={`space-y-2 rounded-lg border p-3 text-sm ${styles.border} ${styles.secondaryBg}`}>
                                <p role="status" className="sr-only">
                                    Generating flashcards. Long notes can take a while.
                                </p>
                                <div aria-hidden="true" className={`flex items-center justify-between gap-3 font-medium ${styles.primaryText}`}>
                                    <span>Generating flashcards</span>
                                    <span>{generationProgress}%</span>
                                </div>
                                <div
                                    role="progressbar"
                                    aria-label="Estimated flashcard generation progress"
                                    aria-valuemin={0}
                                    aria-valuemax={100}
                                    aria-valuenow={generationProgress}
                                    className={`h-2 overflow-hidden rounded-full ${styles.grayBg2}`}
                                >
                                    <div
                                        className="h-full rounded-full bg-blue-600 transition-[width] duration-300 motion-reduce:transition-none"
                                        style={{ width: `${generationProgress}%` }}
                                    />
                                </div>
                                <p className={styles.secondaryText}>
                                    Long notes can take a while. This progress is an estimate and reaches 100% when generation finishes.
                                </p>
                            </div>
                        )}
                        {generationError && (
                            <div role="alert" className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border px-3 py-2 text-sm ${styles.studyDanger}`}>
                                <span className="min-w-0 flex-1 break-words">{generationError}</span>
                                <button
                                    type="button"
                                    disabled={loading}
                                    onClick={() => void generate()}
                                    className={`rounded-md px-2 py-1 font-medium underline disabled:cursor-not-allowed disabled:opacity-50 ${styles.studyFocusRing}`}
                                >
                                    Retry
                                </button>
                            </div>
                        )}
                    </div>

                    <footer className={`border-t px-4 py-3 flex items-center gap-2 justify-end ${styles.border}`}>
                        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                            
                            <button 
                                type="button" 
                                onClick={onClose} 
                                disabled={loading} 
                                className={`rounded-lg px-4 py-2 text-sm font-semibold ${styles.buttonFrost}`}
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={loading || !canGenerate}
                                className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold ${styles.buttonPrimary}`}
                            >
                                {loading && <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />}
                                {loading ? "Generating flashcards..." : "Generate flashcards"}
                            </button>
                        </div>
                        
                    </footer>
                </form>
            </section>
        </div>
    );
}
