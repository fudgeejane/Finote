export default function FinnieRenameDialog({
    chat,
    title,
    renaming,
    error,
    onTitleChange,
    onCancel,
    onConfirm,
    styles,
}) {
    if (!chat) return null;

    return (
        <div
            className="modal-overlay"
            role="presentation"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget && !renaming) onCancel();
            }}
        >
            <section
                className={`w-full max-w-[390px] rounded-2xl border p-5 shadow-2xl ${styles.modalBg} ${styles.border}`}
                role="dialog"
                aria-modal="true"
                aria-labelledby="finnie-rename-title"
                aria-describedby="finnie-rename-description"
            >
                <h2 className={styles.modalHeaderText} id="finnie-rename-title">Rename chat</h2>
                <p className={`mt-1 text-sm ${styles.modalContentText}`} id="finnie-rename-description">
                    Choose a new name for “{chat.title}”.
                </p>
                <form onSubmit={onConfirm}>
                    <label className="mt-4 block text-sm font-medium" htmlFor="finnie-rename-input">
                        Chat name
                    </label>
                    <input
                        autoFocus
                        id="finnie-rename-input"
                        type="text"
                        value={title}
                        onChange={(event) => onTitleChange(event.target.value)}
                        maxLength={120}
                        required
                        disabled={renaming}
                        className={`mt-1.5 w-full rounded-lg border px-3 py-2.5 text-sm ${styles.input}`}
                    />
                    {error && <p className="mt-2 text-sm text-red-500" role="alert">{error}</p>}
                    <div className="mt-5 flex justify-end gap-2">
                        <button
                            className={`rounded-lg px-4 py-2 text-sm font-semibold ${styles.buttonFrost}`}
                            type="button"
                            onClick={onCancel}
                            disabled={renaming}
                        >
                            Cancel
                        </button>
                        <button
                            className={`rounded-lg px-4 py-2 text-sm font-semibold ${styles.buttonPrimary}`}
                            type="submit"
                            disabled={renaming || !title.trim()}
                        >
                            {renaming ? "Saving…" : "Save name"}
                        </button>
                    </div>
                </form>
            </section>
        </div>
    );
}
