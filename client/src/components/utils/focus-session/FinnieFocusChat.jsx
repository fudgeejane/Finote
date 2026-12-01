import { ArrowUp, RotateCcw, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import FinnieIcon from "../../../../../public/Finnie.png";
import Styling from "../../theme/Styling";
import FinnieMarkdown from "../finnie/FinnieMarkdown";

const GREETING = "Hi! I'm Finnie. I don't remember our past conversations, but I can still help you out! Ask me anything!";

function MessageBubble({ message, styles }) {
    const isUser = message.role === "user";
    return (
        <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
            <div className={`min-w-0 max-w-[92%] break-words rounded-2xl px-3 py-2.5 text-sm leading-relaxed ${isUser ? "rounded-br-md bg-blue-600 text-white" : `rounded-bl-md border ${styles.border} ${styles.headerBg}`}`}>
                {isUser ? <p className="whitespace-pre-wrap break-words">{message.content}</p> : <FinnieMarkdown text={message.content} />}
            </div>
        </div>
    );
}

export default function FinnieFocusChat({ apiRequest, notebookId, notes, open, onClose }) {
    const styles = Styling();
    const [messages, setMessages] = useState([]);
    const [draft, setDraft] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [retryRequest, setRetryRequest] = useState(null);
    const inputRef = useRef(null);
    const listRef = useRef(null);

    useEffect(() => {
        if (open) inputRef.current?.focus();
    }, [open]);

    useEffect(() => {
        if (open) listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
    }, [messages, loading, open]);

    useEffect(() => {
        const closeOnEscape = (event) => {
            if (event.key === "Escape" && open) onClose();
        };
        document.addEventListener("keydown", closeOnEscape);
        return () => document.removeEventListener("keydown", closeOnEscape);
    }, [onClose, open]);

    const clearChat = () => {
        setMessages([]);
        setDraft("");
        setError("");
        setRetryRequest(null);
        inputRef.current?.focus();
    };

    const submitMessage = async (message, history, appendUserMessage) => {
        if (!message || loading) return;

        const notebookCandidate = String(notebookId || notes[0]?.notebookId || notes[0]?.notebook || "");
        const normalizedNotebookId = /^[a-f\d]{24}$/i.test(notebookCandidate)
            ? notebookCandidate
            : String(notes.find((note) => /^[a-f\d]{24}$/i.test(String(note.notebookId || note.notebook || "")))?.notebookId || "");
        const noteIds = notes
            .map((note) => note.id || note._id)
            .map((id) => String(id || ""))
            .filter((id) => /^[a-f\d]{24}$/i.test(id))
            .slice(0, 50);
        const controller = new AbortController();
        const timeout = window.setTimeout(() => controller.abort(), 35_000);

        if (appendUserMessage) {
            setMessages((current) => [...current, { role: "user", content: message }]);
            setDraft("");
        }
        setError("");
        setLoading(true);

        try {
            const result = await apiRequest("/finnie/focus-chat", {
                method: "POST",
                signal: controller.signal,
                body: JSON.stringify({
                    message,
                    history,
                    notebookId: normalizedNotebookId,
                    noteIds,
                }),
            });
            const response = typeof result.response === "string" ? result.response.trim() : "";
            if (!response) throw new Error("Finnie returned an empty response. Please try again.");
            setMessages((current) => [...current, { role: "assistant", content: response }]);
            setRetryRequest(null);
        } catch (requestError) {
            setRetryRequest({ message, history });
            setError(
                requestError.name === "AbortError"
                    ? "Finnie took too long to respond. Please try again."
                    : requestError.message || "Finnie could not respond right now."
            );
        } finally {
            window.clearTimeout(timeout);
            setLoading(false);
        }
    };

    const send = (event) => {
        event.preventDefault();
        const message = draft.trim();
        if (!message || loading) return;

        const history = messages.slice(-10).map(({ role, content }) => ({ role, content }));
        submitMessage(message, history, true);
    };

    if (!open) return null;

    return (
        <div
            className="drawer-overlay"
            role="presentation"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) onClose();
            }}
        >
            <section
                role="dialog"
                aria-modal="true"
                aria-label="Finnie focus chat"
                className={`flex h-dvh w-full max-w-lg flex-col overflow-hidden border-l shadow-2xl ${styles.border} ${styles.secondaryBg}`}
            >
                <header className={`flex shrink-0 items-center justify-between gap-3 border-b px-4 py-3 ${styles.border}`}>
                    <div className="flex min-w-0 items-center gap-2">
                        <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full ">
                            <img src={FinnieIcon} alt="" className="h-full w-full object-cover" />
                        </span>
                        <div className="min-w-0">
                            <h2 className="truncate font-semibold">Finnie</h2>
                            <p className={`truncate text-xs ${styles.secondaryText}`}>Your Study Companion</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-1">
                        <button type="button" onClick={clearChat} aria-label="Start a fresh Finnie chat" title="Start a fresh chat" className={`rounded-lg p-1.5 ${styles.secondaryBgHover}`}>
                            <RotateCcw className="h-4 w-4" />
                        </button>
                        <button type="button" onClick={onClose} aria-label="Close Finnie chat" className={`rounded-lg p-1.5 ${styles.secondaryBgHover}`}>
                            <X className="h-4 w-4" />
                        </button>
                    </div>
                </header>

                <div ref={listRef} className="focus-session-scroll min-h-0 flex-1 space-y-3 overflow-x-hidden overflow-y-auto p-4" aria-live="polite" aria-relevant="additions text">
                    <div className={`rounded-2xl rounded-bl-md border px-3 py-2.5 text-sm leading-relaxed ${styles.border} ${styles.headerBg}`}>
                        <FinnieMarkdown text={GREETING} />
                    </div>
                    {messages.map((message, index) => <MessageBubble key={`${message.role}-${index}`} message={message} styles={styles} />)}
                    {loading && <div className={`flex items-center gap-2 text-sm ${styles.secondaryText}`} role="status" aria-label="Finnie is thinking"><span className="finnie-typing" aria-hidden="true"><i /><i /><i /></span><span>Finnie is thinking...</span></div>}
                    {error && (
                        <div role="alert" className={`flex items-center justify-between gap-3 rounded-lg border p-2 text-xs ${styles.border} ${styles.redText}`}>
                            <span>{error}</span>
                            {retryRequest && (
                                <button
                                    type="button"
                                    disabled={loading}
                                    onClick={() => submitMessage(retryRequest.message, retryRequest.history, false)}
                                    className="shrink-0 font-semibold underline underline-offset-2 disabled:opacity-50"
                                >
                                    Retry
                                </button>
                            )}
                        </div>
                    )}
                </div>

                <form onSubmit={send} className={`shrink-0 border-t p-3 ${styles.border}`}>
                    <label className="sr-only" htmlFor="focus-finnie-message">Message Finnie</label>
                    <div className={`flex items-end gap-2 rounded-lg border p-2 ${styles.border} ${styles.input}`}>
                        <textarea ref={inputRef} id="focus-finnie-message" value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} maxLength={2000} rows={1} disabled={loading} placeholder="Ask Finnie about these notes..." className={`min-h-8 min-w-0 flex-1 resize-none bg-transparent px-2 py-1 text-sm outline-none ${styles.primaryText}`} />
                        <button type="submit" disabled={!draft.trim() || loading} aria-label="Send message" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white disabled:opacity-40"><ArrowUp className="h-4 w-4" /></button>
                    </div>
                </form>
            </section>
        </div>
    );
}
