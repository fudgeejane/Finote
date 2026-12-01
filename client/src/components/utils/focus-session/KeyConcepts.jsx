import { Brain, ChevronRight, LoaderCircle } from "lucide-react";
import { useEffect, useState } from "react";
import Styling from "../../theme/Styling";
import KeyConceptModal from "./KeyConceptModal";

export default function KeyConcepts({ apiRequest, notebookId, notes }) {
    const styles = Styling();
    const [concepts, setConcepts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [selected, setSelected] = useState(null);

    useEffect(() => {
        const controller = new AbortController();
        apiRequest(`/study-materials/focus-concepts?notebookId=${encodeURIComponent(notebookId)}`, { signal: controller.signal })
            .then(({ concepts: nextConcepts = [] }) => { if (!controller.signal.aborted) setConcepts(nextConcepts); })
            .catch((requestError) => { if (!controller.signal.aborted && requestError.name !== "AbortError") setError(requestError.message || "Finnie Insights are unavailable right now."); })
            .finally(() => { if (!controller.signal.aborted) setLoading(false); });
        return () => controller.abort();
    }, [apiRequest, notebookId, notes.length]);

    return <section aria-labelledby="key-concepts-title" className={`rounded-2xl border p-4 ${styles.border} ${styles.secondaryBg}`}>
        <div className="flex items-center gap-2"><Brain className="h-4 w-4 text-violet-500" /><h2 id="key-concepts-title" className="font-semibold">Finnie Insights</h2></div>
        <p className={`mt-1 text-xs ${styles.secondaryText}`}>Important concepts and learning points taken from your saved notes.</p>
        {loading ? <p role="status" className={`mt-4 flex items-center gap-2 text-sm ${styles.secondaryText}`}><LoaderCircle className="h-4 w-4 animate-spin" />Reading your notes...</p>
            : error ? <p role="alert" className={`mt-4 text-xs ${styles.redText}`}>{error}</p>
                : !concepts.length ? <p className={`mt-4 text-xs ${styles.secondaryText}`}>No concise learning points could be extracted from these notes.</p>
                    : <ul className="mt-3 space-y-2">{concepts.slice(0, 8).map((concept) => <li key={concept.id}><button type="button" onClick={() => setSelected(concept)} className={`w-full rounded-lg p-2 text-left ${styles.secondaryBgHover}`}><span className="flex items-start justify-between gap-2"><span className="min-w-0 text-sm font-semibold">{concept.title}</span><ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-violet-500" /></span><span className={`mt-1 block text-xs leading-5 ${styles.secondaryText}`}>{concept.detail}</span></button></li>)}</ul>}
        {selected && <KeyConceptModal concept={selected} onClose={() => setSelected(null)} />}
    </section>;
}
