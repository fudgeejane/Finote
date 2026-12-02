export default function MatchingConfirmationDialog({
    dialogRef,
    titleId,
    descriptionId,
    title,
    description,
    cancelLabel,
    confirmLabel,
    onCancel,
    onConfirm,
    styles,
}) {
    return (
        <div className="modal-overlay" style={styles.studyOverlayStyle} role="presentation">
            <section
                ref={dialogRef}
                tabIndex={-1}
                role="alertdialog"
                aria-modal="true"
                aria-labelledby={titleId}
                aria-describedby={descriptionId}
                className={`w-full max-w-md rounded-xl border p-6 ${styles.modalBg}`}
            >
                <h2 id={titleId} className={styles.modalHeaderText}>{title}</h2>
                <p id={descriptionId} className={styles.modalContentText}>{description}</p>
                <div className="mt-6 flex flex-wrap justify-end gap-2">
                    <button
                        type="button"
                        onClick={onCancel}
                        className={`text-sm font-medium rounded-lg px-4 py-2 ${styles.buttonFrost}`}
                    >
                        {cancelLabel}
                    </button>
                    <button
                        type="button"
                        onClick={onConfirm}
                        className={`text-sm font-medium rounded-lg px-4 py-2 ${confirmLabel === "Discard & Leave" ? styles.buttonDanger : styles.buttonPrimary}`}
                    >
                        {confirmLabel}
                    </button>
                </div>
            </section>
        </div>
    );
}
