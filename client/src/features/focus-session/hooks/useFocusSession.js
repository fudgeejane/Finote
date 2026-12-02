import { createElement, createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { waitForMinimumStudyToolLoading } from "../../study-tools/loadingUtils";

export const FocusSessionModeContext = createContext(null);

export function FocusSessionModeProvider({ children }) {
    const [active, setActive] = useState(false);
    const value = useMemo(() => ({ active, setActive }), [active]);
    return createElement(FocusSessionModeContext.Provider, { value }, children);
}

export function useFocusSessionMode() {
    return useContext(FocusSessionModeContext) || { active: false, setActive: () => {} };
}

export default function useFocusSession(apiRequest) {
    const [notebooks, setNotebooks] = useState([]);
    const [selectedNotebookId, setSelectedNotebookId] = useState("");
    const [notes, setNotes] = useState([]);
    const [loading, setLoading] = useState(true);
    const [notesLoading, setNotesLoading] = useState(false);
    const [error, setError] = useState("");
    const [notesError, setNotesError] = useState("");

    useEffect(() => {
        const controller = new AbortController();
        const startedAt = Date.now();
        apiRequest("/notebooks", { signal: controller.signal })
            .then(({ notebooks: nextNotebooks = [] }) => {
                if (controller.signal.aborted) return;
                setNotebooks(nextNotebooks);
                const firstNotebookId = nextNotebooks[0]?.id || "";
                setSelectedNotebookId((current) => current || firstNotebookId);
                if (firstNotebookId) setNotesLoading(true);
            })
            .catch((requestError) => {
                if (!controller.signal.aborted && requestError.name !== "AbortError") setError(requestError.message || "Could not load notebooks.");
            })
            .finally(async () => {
                await waitForMinimumStudyToolLoading(startedAt);
                if (!controller.signal.aborted) setLoading(false);
            });
        return () => controller.abort();
    }, [apiRequest]);

    useEffect(() => {
        if (!selectedNotebookId) return undefined;
        const controller = new AbortController();
        apiRequest(`/notes?notebookId=${encodeURIComponent(selectedNotebookId)}`, { signal: controller.signal })
            .then(({ notes: nextNotes = [] }) => {
                if (!controller.signal.aborted) {
                    setNotes(nextNotes);
                    setNotesError("");
                }
            })
            .catch((requestError) => {
                if (!controller.signal.aborted && requestError.name !== "AbortError") setNotesError(requestError.message || "Could not load notes.");
            })
            .finally(() => { if (!controller.signal.aborted) setNotesLoading(false); });
        return () => controller.abort();
    }, [apiRequest, selectedNotebookId]);

    const selectedNotebook = notebooks.find((notebook) => notebook.id === selectedNotebookId) || null;
    const selectedNotebookWithCount = selectedNotebook ? { ...selectedNotebook, noteCount: notes.length || selectedNotebook.noteCount || 0 } : null;
    const clearErrors = useCallback(() => { setError(""); setNotesError(""); }, []);

    const selectNotebook = useCallback((id) => {
        clearErrors();

        // Do not restart loading when the already-selected notebook is opened.
        // The notes request is keyed by selectedNotebookId, so the same ID would
        // not trigger a new request and would leave the confirmation dialog waiting.
        if (id === selectedNotebookId) return;

        setNotes([]);
        setNotesLoading(Boolean(id));
        setSelectedNotebookId(id);
    }, [clearErrors, selectedNotebookId]);

    return {
        notebooks,
        selectedNotebook: selectedNotebookWithCount,
        selectedNotebookId,
        setSelectedNotebookId: selectNotebook,
        notes,
        loading,
        notesLoading,
        error,
        notesError,
    };
}
