import { useRef, useState } from "react";
import { Minus, Plus } from "lucide-react";
import toast from "../shared/toast.js";
import Styling from "../../theme/Styling";
import StudyNotePicker from "../shared/StudyNotePicker";
import useDialogFocus from "../dialogs/useDialogFocus";

const QUESTION_PRESETS = [5, 10, 20, 30];
const DURATION_PRESETS = [60, 90, 120];

export default function MockExamModal({ notes, notebooks, onClose, onGenerate, initialNoteId = "" }) {
    const styles = Styling();
    const dialogRef = useRef(null);
    const initialNote = notes.find((note) => note.id === initialNoteId);
    const [selectedNotebookId, setSelectedNotebookId] = useState(initialNote?.notebookId || notebooks[0]?.id || "");
    const [selectedNoteIds, setSelectedNoteIds] = useState(initialNote ? [initialNote.id] : []);
    const [titleEdited, setTitleEdited] = useState(false);
    const [title, setTitle] = useState("");
    const [totalQuestions, setTotalQuestions] = useState(20);
    const [durationMinutes, setDurationMinutes] = useState(60);
    const [instructions, setInstructions] = useState("");
    const [loading, setLoading] = useState(false);

    const notebookNotes = notes.filter((note) => note.notebookId === selectedNotebookId);
    const selectedNotebook = notebooks.find((notebook) => notebook.id === selectedNotebookId);
    const firstSelectedNote = notebookNotes.find((note) => selectedNoteIds.includes(note.id));
    const suggestedTitle = firstSelectedNote?.title || selectedNotebook?.name;
    const suggestedName = suggestedTitle ? `${suggestedTitle.slice(0, 85)}: Mock Exam` : "";
    const titleValue = titleEdited || !suggestedName ? title : suggestedName;
    const finalTitle = titleValue.trim();
    const validationMessage = !finalTitle
        ? "Enter a title for your mock exam."
        : !selectedNotebookId
            ? "Select a subject."
            : !selectedNoteIds.length
                ? "Select at least one note."
                : !Number.isInteger(totalQuestions) || totalQuestions < 1 || totalQuestions > 100
                    ? "Enter a whole number of questions from 1 to 100."
                : !Number.isInteger(durationMinutes) || durationMinutes < 1 || durationMinutes > 240
                    ? "Set a total exam time from 1 to 240 minutes."
                    : "";
    const canGenerate = !validationMessage;

    useDialogFocus(dialogRef, onClose, loading);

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
        setLoading(true);
        try {
            await onGenerate({
                title: finalTitle,
                notebookId: selectedNotebookId,
                noteIds: selectedNoteIds,
                totalQuestions,
                durationMinutes,
                instructions: instructions.trim(),
            }); 
        } catch (error) {
            toast.error(error.message || "Could not open the exam generation page.");
            setLoading(false);
        }
    };

    const inputClass = `mt-1.5 w-full rounded-lg border px-3 py-2.5 text-sm ${styles.studyInput}`;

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
                aria-labelledby="mock-exam-modal-title"
                className={`flex h-dvh w-full max-w-none flex-col overflow-hidden border-l ${styles.border} ${styles.secondaryBg} sm:max-w-lg`}
            >
                <header className={`flex items-start justify-between gap-4 border-b px-5 py-4 sm:px-7 ${styles.border}`}>
                    <div>
                        <h2 id="mock-exam-modal-title" className={`text-xl font-semibold ${styles.primaryText}`}>
                            Create a mock exam
                        </h2>
                        <p className={`mt-1 text-sm ${styles.secondaryText}`}>
                            Choose source notes, exam length, and total time. Finnie analyzes the selected notes and chooses the best question formats for their content.
                        </p>
                    </div>
                   
                </header>

                <form noValidate onSubmit={(event) => { event.preventDefault(); void generate(); }} className="flex min-h-0 flex-1 flex-col">
                    <div className="modal-scroll min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-5 sm:px-7">
                        <label className={`block text-sm font-medium ${styles.primaryText}`}>
                            Exam title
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
                                <option value="" disabled>Choose a subject</option>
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
                            headingId="mock-exam-source-notes-heading"
                        />

                        <section aria-labelledby="question-formats-heading" className={`rounded-xl border p-4 ${styles.border} ${styles.secondaryBg}`}>
                            <h3 id="question-formats-heading" className={`text-sm font-semibold ${styles.primaryText}`}>Question formats selected by Finnie</h3>
                            <p className={`mt-1 text-sm leading-6 ${styles.secondaryText}`}>
                                Finnie chooses formats supported by your notes, such as multiple choice, true or false,
                                identification, enumeration, or problem solving. Math and quantitative topics can include
                                worked problems when the source supports them.
                            </p>
                        </section>

                        <section aria-labelledby="question-count-heading">
                            <div className="mt-4 flex items-center justify-between">
                                <div>
                                    <p className={`${styles.primaryText} text-sm mb-2`}>
                                        Number of questions
                                    </p>
                                <div className="flex flex-wrap gap-2" role="group" aria-label="Question count presets">
                                    {QUESTION_PRESETS.map((count) => (
                                        <button
                                            key={count}
                                            type="button"
                                            aria-pressed={totalQuestions === count}
                                            onClick={() => setTotalQuestions(count)}
                                            className={`min-h-10 rounded-lg border px-3 text-sm font-medium transition-colors duration-150 motion-reduce:transition-none ${totalQuestions === count ? styles.studySelected : `${styles.border} ${styles.buttonFrost}`} ${styles.studyFocusRing}`}
                                        >
                                            {count}
                                        </button>
                                    ))}
                                </div>
                                </div>
                                <div>
                                    <p className={`${styles.primaryText} text-sm mb-2`}>
                                        Custom
                                    </p>                                    
                                    <div className={`flex items-center rounded-lg border ${styles.border}`}>
                                        <button
                                            type="button"
                                            aria-label="Decrease question count"
                                            disabled={totalQuestions <= 1}
                                            onClick={() => setTotalQuestions((count) => Math.max(1, count - 1))}
                                            className={`flex h-10 w-10 items-center justify-center rounded-l-lg ${styles.secondaryText} ${styles.secondaryBgHover} ${styles.studyDisabled} ${styles.studyFocusRing}`}
                                        >
                                            <Minus className="h-4 w-4" aria-hidden="true" />
                                        </button>
                                        <input
                                            type="number"
                                            min="1"
                                            max="100"
                                            value={totalQuestions}
                                            onChange={(event) => setTotalQuestions(Number(event.target.value))}
                                            aria-label="Custom question count, from 1 to 100"
                                            className={`h-10 w-16 border-x text-center text-sm ${styles.studyInput} ${styles.border}`}
                                        />
                                        <button
                                            type="button"
                                            aria-label="Increase question count"
                                            disabled={totalQuestions >= 100}
                                            onClick={() => setTotalQuestions((count) => Math.min(100, count + 1))}
                                            className={`flex h-10 w-10 items-center justify-center rounded-r-lg ${styles.secondaryText} ${styles.secondaryBgHover} ${styles.studyDisabled} ${styles.studyFocusRing}`}
                                        >
                                            <Plus className="h-4 w-4" aria-hidden="true" />
                                        </button>
                                    </div>
                                </div>
                            </div>
                            <p className={`mt-2 text-xs ${styles.secondaryText}`}>
                                Choose 1–100 questions across formats and topics.                       
                            </p>
                        </section>

                        <section aria-labelledby="exam-time-heading">
                            <div className="mt-4 flex items-center justify-between">
                                <div>
                                <p className={`${styles.primaryText} text-sm mb-2`}>
                                    Total Exam Time
                                </p>                            
                                <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Exam time presets">
                                {DURATION_PRESETS.map((minutes) => (
                                    <button
                                        key={minutes}
                                        type="button"
                                        aria-pressed={durationMinutes === minutes}
                                        onClick={() => setDurationMinutes(minutes)}
                                        className={`min-h-10 rounded-lg border px-4 text-sm font-medium ${durationMinutes === minutes ? styles.studySelected : `${styles.border} ${styles.buttonFrost}`} ${styles.studyFocusRing}`}
                                    >
                                        {minutes >= 60 ? `${minutes / 60} hr${minutes === 60 ? "" : "s"}` : `${minutes} min`}
                                    </button>
                                ))}
                            </div>
                            </div>
                            <div>
                                <p className={`${styles.primaryText} text-sm mb-2`}>
                                    Custom
                                </p> 
                                <input
                                    type="number"
                                    min="1"
                                    max="240"
                                    value={durationMinutes}
                                    onChange={(event) => setDurationMinutes(Number(event.target.value))}
                                    aria-label="Total exam time in minutes, from 1 to 240"
                                    className={`h-10 w-24 rounded-lg border px-3 text-center ${styles.studyInput}`}
                                />
                            </div>
                            </div>
                        </section>

                        <label className={`mt-12 block text-sm font-medium ${styles.primaryText}`}>
                            Additional instructions <span className={`font-normal ${styles.studyMutedText}`}>(optional)</span>
                            <textarea
                                value={instructions}
                                onChange={(event) => setInstructions(event.target.value)}
                                rows={3}
                                maxLength={1000}
                                placeholder="e.g. Include real-world scenarios and avoid repeating similar questions."
                                className={`${inputClass} ${styles.studyPlaceholder}`}
                            />
                        </label>
                    </div>

                    <footer className={`border-t p-4 ${styles.border}`}>
                        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                            <button 
                                type="button" 
                                onClick={onClose} 
                                disabled={loading} 
                                className={`text-sm font-semibold rounded-lg px-4 py-2 ${styles.buttonFrost}`}
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={loading || !canGenerate}
                                className={`text-sm font-semibold rounded-lg px-4 py-2 ${styles.buttonPrimary}`}
                            >
                                Generate Exam
                            </button>
                        </div>
                       
                    </footer>
                </form>
            </section>
        </div>
    );
}
    
