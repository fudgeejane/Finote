import { useEffect, useRef } from "react";
import Styling from "../../theme/Styling";

export default function SessionExitModal({
    onCancel,
    onConfirm,
    title = "Finish this focus session?",
    description = "Are you sure you want to finish your Focus Session? Your current session and temporary Finnie chat will end.",
    confirmLabel = "Finish session",
}) {

    const styles = Styling();
    const cancelRef = useRef(null);
    useEffect(() => {
        cancelRef.current?.focus();
        const close = (event) => { if (event.key === "Escape") onCancel(); };
        document.addEventListener("keydown", close);
        return () => document.removeEventListener("keydown", close);
    }, [onCancel]);

    return (
    
        <div 
            className="modal-overlay" 
            role="presentation"
        >
            <section 
                role="dialog" 
                aria-modal="true" 
                aria-labelledby="finish-session-title" 
                className={`w-full max-w-md rounded-2xl border p-6 shadow-2xl  ${styles.modalBg}`}
            >
                <h2 id="finish-session-title" className={styles.modalHeaderText}>
                    {title}
                </h2>
                <p className={styles.modalContentText}>
                    {description}
                </p>
                <div className="mt-8 flex justify-end gap-2">
                    <button 
                        ref={cancelRef} 
                        type="button"
                        onClick={onCancel} 
                        className={`text-sm  font-semibold rounded-lg px-4 py-2 ${styles.buttonFrost}`}
                    >
                        Cancel
                    </button>
                    <button 
                        type="button" 
                        onClick={onConfirm} 
                        className={`text-sm font-semibold rounded-lg px-4 py-2 ${styles.buttonPrimary}`}
                    >
                        {confirmLabel}
                    </button>
                </div>
            </section>
        </div>
    );
}
