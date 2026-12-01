import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import Styling from "../../theme/Styling";

export default function KeyConceptModal({ concept, onClose }) {
    const styles = Styling();
    const closeRef = useRef(null);
    useEffect(() => {
        closeRef.current?.focus();
        const close = (event) => { if (event.key === "Escape") onClose(); };
        document.addEventListener("keydown", close);
        return () => document.removeEventListener("keydown", close);
    }, [onClose]);
    if (!concept) return null;
    return <div className="fixed inset-0 z-[80] grid place-items-center bg-black/50 p-4" role="presentation"><section role="dialog" aria-modal="true" aria-labelledby="concept-modal-title" className={`w-full max-w-lg rounded-2xl border p-6 shadow-2xl ${styles.border} ${styles.secondaryBg}`}><div className="flex justify-between gap-4"><div><p className={`text-xs font-semibold uppercase tracking-wide ${styles.blueText}`}>From {concept.noteTitle}</p><h2 id="concept-modal-title" className="mt-1 text-xl font-semibold">{concept.title}</h2></div><button ref={closeRef} type="button" onClick={onClose} aria-label="Close key concept" className={`rounded-lg p-1.5 ${styles.secondaryBgHover}`}><X className="h-4 w-4" /></button></div><p className={`mt-5 text-sm leading-7 ${styles.primaryText}`}>{concept.detail}</p><div className={`mt-5 rounded-xl border p-3 text-xs ${styles.border} ${styles.blueBg}`}>This concept is a source-grounded excerpt from your selected notebook.</div></section></div>;
}
