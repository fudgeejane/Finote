import { X } from "lucide-react";
import { createPortal } from "react-dom";
import { useRef } from "react";
import useDialogFocus from "../dialogs/useDialogFocus";

export default function MatchingReviewModal({ pairs, onClose, styles }) {
    const dialogRef = useRef(null);
    useDialogFocus(dialogRef, onClose);

    return createPortal(
        <div
            className="modal-overlay"
            style={styles.studyOverlayStyle}
            role="presentation"
            onMouseDown={(event) => event.target === event.currentTarget && onClose()}
        >
            <section
                ref={dialogRef}
                tabIndex={-1}
                role="dialog"
                aria-modal="true"
                aria-labelledby="matching-review-title"
                aria-describedby="matching-review-description"
                className={`flex max-h-[85dvh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border shadow-2xl ${styles.modalBg} ${styles.border}`}
            >
                <header className={`flex shrink-0 items-start justify-between gap-4 border-b px-5 py-4 ${styles.border}`}>
                    <div>
                        <h2 id="matching-review-title" className={styles.modalHeaderText}>
                            Review matched pairs
                        </h2>
                        <p id="matching-review-description" className={`mt-1 text-sm ${styles.secondaryText}`}>
                            Terms and definitions from this round.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close matched pairs review"
                        className={`shrink-0 rounded-lg p-2 ${styles.closeButton}`}
                    >
                        <X className="h-5 w-5" aria-hidden="true" />
                    </button>
                </header>
                <div className="focus-session-scroll min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
                    <table className="w-full table-fixed border-separate border-spacing-y-2 text-left">
                        <thead>
                            <tr>
                                <th scope="col" className={`w-2/5 p-2 text-xs font-semibold uppercase tracking-wide ${styles.blueText} border-b ${styles.border}`}>
                                    Term
                                </th>
                                <th scope="col" className={`p-2 text-xs font-semibold uppercase tracking-wide ${styles.blueText} border-b ${styles.border}`}>
                                    Definition
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {pairs.map((pair, index) => (
                                <tr key={`${pair.cardIndex ?? index}-${index}`}>
                                    <td className={` p-2 border-b ${styles.border}`}>
                                        <p className="break-words text-sm font-semibold">
                                            {pair.term}
                                        </p>
                                    </td>
                                    <td className={`p-2 border-b ${styles.border}`}>
                                        <p className={`break-words text-sm leading-relaxed ${styles.primaryText}`}>
                                            {pair.definition}
                                        </p>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </section>
        </div>,
        document.body
    );
}
