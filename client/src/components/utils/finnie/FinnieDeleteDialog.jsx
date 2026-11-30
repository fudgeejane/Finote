export default function FinnieDeleteDialog({ chat, deleting, onCancel, onConfirm, styles }) {
    if (!chat) return null;

    return (
        <div
            className="modal-overlay"
            role="presentation"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget && !deleting) onCancel();
            }}
        >
            <section
                className={`w-full max-w-[390px] rounded-2xl border p-5 shadow-2xl ${styles.modalBg} ${styles.border}`}
                role="alertdialog"
                aria-modal="true"
                aria-labelledby="finnie-delete-title"
                aria-describedby="finnie-delete-description"
            >
                <h2 className={`${styles.modalHeaderText}`} id="finnie-delete-title">Delete this chat?</h2>
                <p className={`${styles.modalContentText}`} id="finnie-delete-description">
                    “{chat.title}” will be permanently removed from your conversation history.
                </p>
                <div className="flex justify-end gap-2">
                    <button
                        className={`px-4 py-2 text-sm font-semibold rounded-lg ${styles.buttonFrost}`}
                        type="button"
                        onClick={onCancel}
                        disabled={deleting}
                    >
                        Cancel
                    </button>
                    <button
                        className={`px-4 py-2 text-sm font-semibold rounded-lg ${styles.buttonDanger}`}
                        type="button"
                        onClick={onConfirm}
                        disabled={deleting}
                    >
                        {deleting ? "Deleting…" : "Delete chat"}
                    </button>
                </div>
            </section>
        </div>
    );
}
