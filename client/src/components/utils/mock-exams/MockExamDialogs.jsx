export default function MockExamDialogs({
    styles,
    material,
    confirmSubmit,
    answeredCount,
    confirmDialogRef,
    setConfirmSubmit,
    submitExam,
    blocker,
    leaveDialogRef,
    leaveError,
    savingLeave,
    confirmLeave,
}) {
    return (
        <>
            {confirmSubmit && (
                <div
                    className="modal-overlay"
                    style={styles.studyOverlayStyle}
                    role="presentation"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) setConfirmSubmit(false);
                    }}
                >
                    <div
                        ref={confirmDialogRef}
                        tabIndex={-1}
                        role="alertdialog"
                        aria-modal="true"
                        aria-labelledby="confirm-submit-title"
                        aria-describedby="confirm-submit-description"
                        className={`w-full max-w-sm rounded-lg border p-5 ${styles.border} ${styles.secondaryBg} ${styles.shadow}`}
                    >
                        <h2 id="confirm-submit-title" className="font-semibold">
                            Submit with unanswered questions?
                        </h2>
                        <p id="confirm-submit-description" className={`mt-2 text-sm ${styles.secondaryText}`}>
                            {material.questions.length - answeredCount} unanswered. Submit anyway?
                        </p>
                        <div className="mt-5 flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setConfirmSubmit(false)}
                                className={`min-h-10 px-4 text-sm ${styles.studyGhostButton} ${styles.studyFocusRing}`}
                            >
                                Keep working
                            </button>
                            <button
                                type="button"
                                onClick={submitExam}
                                className={`min-h-10 rounded-lg px-4 text-sm font-medium ${styles.studyPrimaryButton} ${styles.studyFocusRing}`}
                            >
                                Submit anyway
                            </button>
                        </div>
                    </div>
                </div>
            )}
            {blocker.state === "blocked" && (
                <div className="modal-overlay" style={styles.studyOverlayStyle} role="presentation">
                    <div
                        ref={leaveDialogRef}
                        tabIndex={-1}
                        role="alertdialog"
                        aria-modal="true"
                        aria-labelledby="leave-exam-title"
                        aria-describedby="leave-exam-description"
                        className={`w-full max-w-sm rounded-lg border p-5 ${styles.border} ${styles.secondaryBg} ${styles.shadow}`}
                    >
                        <h2 id="leave-exam-title" className="font-semibold">Leave this exam?</h2>
                        <p id="leave-exam-description" className={`mt-2 text-sm ${styles.secondaryText}`}>
                            Your answers will be saved, so you can resume later or retake the exam.
                        </p>
                        {leaveError && <p role="alert" className={`mt-3 text-sm ${styles.studyDanger}`}>{leaveError}</p>}
                        <div className="mt-5 flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => blocker.reset?.()}
                                disabled={savingLeave}
                                className={`min-h-10 px-4 text-sm ${styles.studyGhostButton} ${styles.studyFocusRing}`}
                            >
                                Stay in exam
                            </button>
                            <button
                                type="button"
                                onClick={confirmLeave}
                                disabled={savingLeave}
                                className={`min-h-10 rounded-lg px-4 text-sm font-medium ${styles.studyPrimaryButton} ${styles.studyFocusRing}`}
                            >
                                {savingLeave ? "Saving…" : "Leave exam"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
