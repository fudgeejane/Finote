import { ArrowRight, BookOpen } from "lucide-react";
import Styling from "../../theme/Styling";
import { formatEditedDate } from "../../../features/focus-session/utils/focusSessionUtils";
import { Link } from "react-router-dom";

export default function NotebookSelector({ notebooks, selectedNotebookId, onSelect, disabled }) {
    const styles = Styling();
    return (
        <fieldset disabled={disabled}>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 md:grid-cols-3 ">
                {notebooks.map((notebook) => {
                    const selected = notebook.id === selectedNotebookId;
                    return (
                        <button
                            key={notebook.id}
                            type="button"
                            onClick={() => onSelect(notebook.id)}
                            aria-label={`Choose ${notebook.name} and review focus session settings`}
                            className={`group flex min-h-40 flex-col justify-between rounded-xl border p-4 text-left transition ${styles.secondaryBgHover} ${styles.border} ${styles.secondaryBg}`}
                        >
                            <span className="flex flex-col items-start gap-3">
                                <span className={`text-xs`}>
                                    {notebook.noteCount || 0} {(notebook.noteCount || 0) === 1 ? "note" : "notes"}
                                </span>
                                <span className="block truncate font-semibold text-base sm:text-lg text-wrap">
                                    {notebook.name}
                                </span>
                            </span>
                            <span className={`mt-5 inline-flex items-center gap-2 text-xs ${styles.secondaryText}`}>
                                {formatEditedDate(notebook.lastEditedAt)}
                                <ArrowRight className="ml-auto h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
                            </span>
                    </button>
                    );
                })}
            </div>
            {!notebooks.length && 
                <div className={`flex min-h-[250px] w-full items-center justify-center gap-3 rounded-xl border border-dashed px-4 py-3 text-center ${styles.border} ${styles.secondaryBg}`}>
                            <div className="min-w-0">
                                <h2 className="text-base font-semibold sm:text-lg">No notebooks found</h2>
                                <p className={`mt-2 max-w-md text-sm ${styles.secondaryText}`}>
                                    Create a notebook and add notes before starting a focus session.
                                </p>
                                 <Link to="/dashboard" className={`${styles.blueText} hover:underline text-sm ${styles.studyFocusRing}`}>Go to notebooks</Link>
                            </div>
                        </div>
                }
        </fieldset>
    );
}
