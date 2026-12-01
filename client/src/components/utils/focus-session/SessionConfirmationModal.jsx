import { useRef } from "react";
import Styling from "../../theme/Styling";
import { formatDuration } from "../../../features/focus-session/utils/focusSessionUtils";
import useDialogFocus from "../study tools/useDialogFocus";

export default function SessionConfirmationModal({
    notebook,
    notesCount,
    notesLoading,
    notesError,
    studyMinutes,
    breakMinutes,
    validation,
    onCancel,
    onConfirm,
}) {
    const styles = Styling();
    const dialogRef = useRef(null);
    useDialogFocus(dialogRef, onCancel, false, true);

    const canStart = validation.valid
        && notesCount > 0
        && !notesLoading
        && !notesError;

    return (
        <div
            className="modal-overlay"
            role="presentation"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) onCancel();
            }}
        >
            <section
                ref={dialogRef}
                tabIndex={-1}
                role="dialog"
                aria-modal="true"
                aria-labelledby="focus-confirm-title"
                className={`my-auto w-full max-w-lg rounded-2xl border p-6 shadow-2xl ${styles.modalBg}`}
            >
                <header>
                    <h2 id="focus-confirm-title" className="text-xl font-semibold">
                        Ready to focus?
                    </h2>
                    <p className={`mt-1 text-sm ${styles.secondaryText}`}>
                        Review your notebook and shared focus settings before starting.
                    </p>
                </header>

                {notesLoading ? (
                    <div className={`mt-6 flex items-center gap-3 text-sm ${styles.secondaryText}`} role="status">
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent" aria-hidden="true" />
                        Preparing your notebook...
                    </div>
                ) : (
                    <>
                        <div className={`mt-5 rounded-xl border p-4 text-sm ${styles.border} ${styles.secondaryBg}`}>
                            <p className="font-semibold">{notebook?.name}</p>
                            <p className={`mt-1 ${styles.secondaryText}`}>
                                {notesCount} {notesCount === 1 ? "note" : "notes"} to study
                            </p>
                        </div>

                        {notesError && (
                            <p role="alert" className={`mt-4 rounded-lg border p-3 text-sm ${styles.studyDanger}`}>
                                {notesError}
                            </p>
                        )}
                        {!notesError && notesCount === 0 && (
                            <p role="status" className={`mt-4 rounded-lg border p-3 text-sm ${styles.studyInfo}`}>
                                This notebook has no notes yet. Add at least one note before starting a focus session.
                            </p>
                        )}

                        <dl className={`mt-4 grid grid-cols-2 gap-3 rounded-xl border p-4 text-sm ${styles.border}`}>
                            <div>
                                <dt className={styles.secondaryText}>Study</dt>
                                <dd className="mt-1 font-semibold">
                                    {formatDuration(studyMinutes)}
                                </dd>
                            </div>
                            <div>
                                <dt className={styles.secondaryText}>Break</dt>
                                <dd className="mt-1 font-semibold">
                                    {formatDuration(breakMinutes)}
                                </dd>
                            </div>
                        </dl>

                        <p className={`mt-4 text-xs border ${styles.border}  ${styles.headerBg} p-4 rounded-lg ${styles.primaryText}`}>
                            These settings apply to all notebooks. Change them anytime using Configure Time.
                             Normal navigation is hidden during sessions, but you can finish anytime.

                        </p>  
                    </>
                )}

                <div className="mt-6 flex flex-col-reverse justify-end gap-2 sm:flex-row">
                    <button
                        type="button"
                        onClick={onCancel}
                        className={`text-sm rounded-lg px-4 py-2 text-sm font-semibold ${styles.buttonFrost}`}
                    >
                        Cancel
                    </button>
                    {!notesLoading && (
                        <button
                            type="button"
                            onClick={onConfirm}
                            disabled={!canStart}
                            className={`text-sm rounded-lg px-4 py-2 text-sm font-semibold ${styles.buttonPrimary} disabled:cursor-not-allowed disabled:opacity-50`}
                        >
                            Start Session
                        </button>
                    )}
                </div>
            </section>
        </div>
    );
}
