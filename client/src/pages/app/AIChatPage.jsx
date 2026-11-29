import { useEffect, useRef, useState } from "react";
import { MessageCircle, Plus, Send } from "lucide-react";
import { useAuth } from "../../auth/AuthContext";
import Styling from "../../components/theme/Styling";

export default function AIChatPage() {
    const styles = Styling();
    const { apiRequest } = useAuth();
    const [conversations, setConversations] = useState([]);
    const [conversationId, setConversationId] = useState("");
    const [messages, setMessages] = useState([]);
    const [draft, setDraft] = useState("");
    const [loading, setLoading] = useState(true);
    const [sending, setSending] = useState(false);
    const [error, setError] = useState("");
    const bottomRef = useRef(null);

    useEffect(() => {
        let active = true;
        apiRequest("/finnie/conversations")
            .then(({ conversations: saved }) => {
                if (!active) return;
                const items = saved || [];
                setConversations(items);
                if (items.length) {
                    setLoading(true);
                    setConversationId(items[0].id);
                } else {
                    setLoading(false);
                }
            })
            .catch((requestError) => {
                if (!active) return;
                setError(requestError.message);
                setLoading(false);
            });
        return () => { active = false; };
    }, [apiRequest]);

    useEffect(() => {
        if (!conversationId) {
            return undefined;
        }
        let active = true;
        apiRequest(`/finnie/conversations/${encodeURIComponent(conversationId)}`)
            .then(({ conversation }) => { if (active) setMessages(conversation.messages || []); })
            .catch((requestError) => { if (active) setError(requestError.message); })
            .finally(() => { if (active) setLoading(false); });
        return () => { active = false; };
    }, [apiRequest, conversationId]);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }, [messages, sending]);

    const newConversation = () => {
        setConversationId("");
        setMessages([]);
        setDraft("");
        setError("");
        setLoading(false);
    };

    const send = async (event) => {
        event.preventDefault();
        const message = draft.trim();
        if (!message || sending) return;
        setDraft("");
        setSending(true);
        setError("");
        try {
            if (!conversationId) {
                const { conversation } = await apiRequest("/finnie/conversations", {
                    method: "POST",
                    body: JSON.stringify({ message }),
                });
                setConversationId(conversation.id);
                setMessages(conversation.messages || []);
                setConversations((current) => [{ id: conversation.id, title: conversation.title, updatedAt: conversation.updatedAt, lastMessage: message }, ...current]);
            } else {
                const { messages: added } = await apiRequest(`/finnie/conversations/${encodeURIComponent(conversationId)}/messages`, {
                    method: "POST",
                    body: JSON.stringify({ message }),
                });
                setMessages((current) => [...current, ...added]);
                setConversations((current) => current.map((item) => item.id === conversationId ? { ...item, updatedAt: new Date().toISOString(), lastMessage: message } : item).sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt)));
            }
        } catch (requestError) {
            setDraft(message);
            setError(requestError.message || "Finnie could not respond. Please try again.");
        } finally {
            setSending(false);
        }
    };

    return (
        <div className={`mx-auto flex h-[calc(100dvh-150px)] min-h-[520px] w-full max-w-7xl flex-col gap-4 ${styles.primaryText}`}>
            <header>
                <h1 className="font-serif text-3xl font-semibold sm:text-4xl">AI Study Chat</h1>
                <p className={`mt-1 text-sm ${styles.secondaryText}`}>Ask about your saved notes. Finnie retrieves relevant passages and tells you when your notes don’t contain an answer.</p>
            </header>
            <div className={`grid min-h-0 flex-1 overflow-hidden rounded-2xl border ${styles.border} ${styles.secondaryBg} md:grid-cols-[16rem_minmax(0,1fr)]`}>
                <aside className={`flex min-h-0 flex-col border-b md:border-b-0 md:border-r ${styles.border}`} aria-label="Past conversations">
                    <button type="button" onClick={newConversation} className={`m-3 inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm ${styles.buttonPrimary}`}><Plus className="h-4 w-4" />New chat</button>
                    <div className="min-h-0 flex-1 space-y-1 overflow-y-auto px-2 pb-2">
                        {conversations.map((item) => <button key={item.id} type="button" onClick={() => { setError(""); if (item.id !== conversationId) setLoading(true); setConversationId(item.id); }} aria-current={conversationId === item.id ? "true" : undefined} className={`w-full rounded-lg p-3 text-left ${conversationId === item.id ? styles.studySelected : styles.secondaryBgHover}`}>
                            <span className="block truncate text-sm font-medium">{item.title}</span>
                            <span className={`mt-1 block truncate text-xs ${styles.tertiaryText}`}>{item.lastMessage}</span>
                        </button>)}
                        {!loading && !conversations.length && <p className={`px-3 py-5 text-center text-xs ${styles.secondaryText}`}>Your conversations will appear here.</p>}
                    </div>
                </aside>
                <section className="flex min-h-0 min-w-0 flex-col" aria-label="Chat conversation">
                    <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-6" aria-live="polite">
                        {!messages.length && !loading && <div className={`flex h-full flex-col items-center justify-center text-center ${styles.secondaryText}`}><MessageCircle className="h-9 w-9" /><p className={`mt-3 font-medium ${styles.primaryText}`}>What are you studying?</p><p className="mt-1 max-w-sm text-sm">Ask Finnie a question about the notes in your notebooks.</p></div>}
                        {loading && <p role="status" className={`text-center text-sm ${styles.secondaryText}`}>Loading conversation…</p>}
                        {messages.map((message, index) => <article key={`${message.createdAt || index}-${index}`} className={`max-w-[90%] rounded-2xl p-3 sm:max-w-[80%] ${message.role === "user" ? `ml-auto ${styles.blueBg2}` : `mr-auto border ${styles.border}`}`}>
                            <p className="whitespace-pre-wrap text-sm leading-6">{message.content}</p>
                            {message.sources?.length > 0 && <p className={`mt-2 border-t pt-2 text-xs ${styles.tertiaryText} ${styles.border}`}>Sources: {[...new Set(message.sources.map((source) => source.title))].join(", ")}</p>}
                        </article>)}
                        {sending && <p role="status" className={`text-sm ${styles.secondaryText}`}>Finnie is searching your notes…</p>}
                        <div ref={bottomRef} />
                    </div>
                    {error && <p role="alert" className="mx-4 mb-2 rounded-lg border border-red-400/50 bg-red-500/10 px-3 py-2 text-sm text-red-700">{error}</p>}
                    <form onSubmit={send} className={`flex items-end gap-2 border-t p-3 sm:p-4 ${styles.border}`}>
                        <label className="sr-only" htmlFor="study-chat-message">Ask Finnie</label>
                        <textarea id="study-chat-message" value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={2000} rows={2} placeholder="Ask a question about your notes…" className={`min-h-12 flex-1 resize-y rounded-xl border px-3 py-2 text-sm ${styles.studyInput}`} />
                        <button type="submit" disabled={!draft.trim() || sending} aria-label="Send message" className={`inline-flex h-11 items-center gap-2 rounded-xl px-4 ${styles.buttonPrimary} disabled:opacity-50`}><Send className="h-4 w-4" /><span className="hidden sm:inline">Send</span></button>
                    </form>
                </section>
            </div>
        </div>
    );
}
