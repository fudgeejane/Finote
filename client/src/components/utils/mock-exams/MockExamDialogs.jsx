export default function MockExamDialogs({
    styles,
    blocker,
    leaveDialogRef,
    leaveError,
    savingLeave,
    isRetakeInProgress,
    confirmLeave,
}) {
    return (
        <>
            {blocker.state === "blocked" && (
                <div className="modal-overlay" style={styles.studyOverlayStyle} role="presentation">
                    <div
                        ref={leaveDialogRef}
                        tabIndex={-1}
                        role="alertdialog"
                        aria-modal="true"
                        aria-labelledby="leave-exam-title"
                        aria-describedby="leave-exam-description"
                        className={`w-full w-md rounded-lg border p-6 ${styles.modalBg}`}
                    >
                        <h2 id="leave-exam-title" className={styles.modalHeaderText}>Leave this exam?</h2>
                        <p id="leave-exam-description" className={styles.modalContentText}>
                            {isRetakeInProgress
                                ? "This unfinished retake will be discarded. Your latest completed result will be shown when you return."
                                : "Your answers will be saved, so you can resume later or retake the exam."}
                        </p>
                        {leaveError && <p role="alert" className={`mt-3 text-sm ${styles.studyDanger}`}>{leaveError}</p>}
                        <div className="mt-8 flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => blocker.reset?.()}
                                disabled={savingLeave}
                                className={`text-sm font-semibold rounded-lg px-4 py-2 ${styles.buttonFrost}`}
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={confirmLeave}
                                disabled={savingLeave}
                                className={`${styles.buttonDanger} text-sm font-semibold rounded-lg px-4 py-2`}
                            >
                               Leave
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
