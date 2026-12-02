import { ArrowLeft, ArrowRight } from "lucide-react";
import { formatEditedDate } from "../../../features/focus-session/utils/focusSessionUtils";
import RecallRushHistory from "./RecallRushHistory";

export default function RecallRushNotebookNotes({
    notebook,
    notes,
    attempts,
    styles,
    onBack,
    onSelectNote,
}) {
    return (
        <section aria-label="Notes in notebook">
            <div className="mb-4 space-y-4">
                <div className={`flex items-center justify-between gap-2 border-b pb-4 ${styles.border}`}>
                    <button
                        type="button"
                        onClick={onBack}
                        className={`inline-flex min-h-10 shrink-0 items-center gap-2 rounded-lg px-3 text-sm font-medium ${styles.buttonFrost}`}
                    >
                        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                        Back
                    </button>
                    <RecallRushHistory attempts={attempts} styles={styles} compactButton />
                </div>
                <div>
                    <h2 className="truncate text-lg font-semibold">
                        {notebook.name || notebook.title}
                    </h2>
                   
                </div>
            </div>

            {notes.length ? (
                <ul className={`overflow-hidden rounded-lg border ${styles.border} ${styles.secondaryBgHover} ${styles.headerBg}`}>
                    {notes.map((note, index) => (
                        <li key={note.id} className={index > 0 ? `border-t ${styles.border}` : ""}>
                            <button
                                type="button"
                                disabled={!note.hasContent}
                                onClick={() => onSelectNote(note)}
                                aria-label={
                                    note.hasContent
                                        ? `Practice ${note.title}`
                                        : `${note.title} is unavailable because it has no usable content`
                                }
                                className={`group flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-blue-500 disabled:cursor-not-allowed disabled:opacity-60 ${styles.secondaryBgHover}`}
                            >
                                <span className="min-w-0">
                                    <span className="block truncate  font-medium">
                                        {note.title || "Untitled note"}
                                    </span>
                                    <span
                                        className={`mt-1 block text-sm ${note.hasContent ? styles.secondaryText : styles.studyDanger}`}
                                    >
                                        {note.hasContent
                                            ? `${formatEditedDate(note.updatedAt)}`
                                            : "No usable content"}
                                    </span>
                                </span>
                                {note.hasContent && (
                                    <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                                )}
                            </button>
                        </li>
                    ))}
                </ul>
            ) : (
                <p className={`rounded-xl border border-dashed p-5 text-sm ${styles.border} ${styles.secondaryText}`}>
                    This notebook has no notes yet.
                </p>
            )}
        </section>
    );
}
