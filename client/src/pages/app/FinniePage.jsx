import { useCallback, useEffect, useRef, useState } from "react";
import { Menu, X } from "lucide-react";
import { useAuth } from "../../auth/AuthContext";
import Styling from "../../components/theme/Styling";
import FinnieComposer from "../../components/utils/finnie/FinnieComposer";
import FinnieDeleteDialog from "../../components/utils/finnie/FinnieDeleteDialog";
import FinnieMessages from "../../components/utils/finnie/FinnieMessages";
import FinnieRenameDialog from "../../components/utils/finnie/FinnieRenameDialog";
import FinnieSkeleton from "../../components/utils/finnie/FinnieSkeleton";
import FinnieSidebar from "../../components/utils/finnie/FinnieSidebar";
import FinnieWelcome from "../../components/utils/finnie/FinnieWelcome";

export default function FinniePage() {
    const styles = Styling();
    const { apiRequest } = useAuth();
    const [initialLoading, setInitialLoading] = useState(true);
    const [conversations, setConversations] = useState([]);
    const [conversationId, setConversationId] = useState("");
    const [messages, setMessages] = useState([]);
    const [draft, setDraft] = useState("");
    const [loadingHistory, setLoadingHistory] = useState(true);
    const [loadingConversation, setLoadingConversation] = useState(false);
    const [sending, setSending] = useState(false);
    const [error, setError] = useState("");
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [openMenuId, setOpenMenuId] = useState("");
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [deleting, setDeleting] = useState(false);
    const [renameTarget, setRenameTarget] = useState(null);
    const [renameTitle, setRenameTitle] = useState("");
    const [renaming, setRenaming] = useState(false);
    const [renameError, setRenameError] = useState("");
    const bottomRef = useRef(null);
    const textareaRef = useRef(null);
    const menuRef = useRef(null);

    useEffect(() => {
        const timer = window.setTimeout(() => setInitialLoading(false), 2000);
        return () => window.clearTimeout(timer);
    }, []);

    useEffect(() => {
        let active = true;
        apiRequest("/finnie/conversations")
            .then(({ conversations: saved = [] }) => {
                if (!active) return;
                setConversations(saved);
                setLoadingHistory(false);
            })
            .catch((requestError) => {
                if (!active) return;
                setError(requestError.message || "Your chat history could not be loaded.");
                setLoadingHistory(false);
            });
        return () => { active = false; };
    }, [apiRequest]);

    useEffect(() => {
        if (!conversationId) return undefined;
        let active = true;
        apiRequest(`/finnie/conversations/${encodeURIComponent(conversationId)}`)
            .then(({ conversation }) => {
                if (!active) return;
                setMessages(conversation.messages || []);
                setError("");
            })
            .catch((requestError) => {
                if (!active) return;
                setError(requestError.message || "This conversation could not be opened.");
                setMessages([]);
            })
            .finally(() => {
                if (active) setLoadingConversation(false);
            });
        return () => { active = false; };
    }, [apiRequest, conversationId]);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({
            behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
            block: "end",
        });
    }, [messages, sending]);

    useEffect(() => {
        if (!openMenuId) return undefined;
        const closeOnOutsideClick = (event) => {
            if (!menuRef.current?.contains(event.target)) setOpenMenuId("");
        };
        const closeOnEscape = (event) => {
            if (event.key === "Escape") setOpenMenuId("");
        };
        document.addEventListener("pointerdown", closeOnOutsideClick);
        document.addEventListener("keydown", closeOnEscape);
        return () => {
            document.removeEventListener("pointerdown", closeOnOutsideClick);
            document.removeEventListener("keydown", closeOnEscape);
        };
    }, [openMenuId]);

    const startNewChat = useCallback(() => {
        setConversationId("");
        setMessages([]);
        setDraft("");
        setError("");
        setLoadingConversation(false);
        setDrawerOpen(false);
        textareaRef.current?.focus();
    }, []);

    const openConversation = (item) => {
        setError("");
        setOpenMenuId("");
        setDrawerOpen(false);
        if (item.id === conversationId) return;
        setMessages([]);
        setLoadingConversation(true);
        setConversationId(item.id);
    };

    const sendMessage = async (event, suggestedMessage) => {
        event?.preventDefault();
        const message = (suggestedMessage || draft).trim();
        if (!message || sending) return;
        setDraft("");
        setMessages((items) => [...items, {
            role: "user",
            content: message,
            createdAt: new Date().toISOString(),
        }]);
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
                setConversations((items) => [
                    {
                        id: conversation.id,
                        title: conversation.title,
                        updatedAt: conversation.updatedAt,
                        lastMessage: message,
                    },
                    ...items,
                ]);
            } else {
                const { messages: added } = await apiRequest(
                    `/finnie/conversations/${encodeURIComponent(conversationId)}/messages`,
                    { method: "POST", body: JSON.stringify({ message }) }
                );
                setMessages((items) => [
                    ...items,
                    ...added.filter((item) => item.role === "assistant"),
                ]);
                setConversations((items) => items.map((item) => (
                    item.id === conversationId
                        ? { ...item, updatedAt: new Date().toISOString(), lastMessage: message }
                        : item
                )).sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt)));
            }
        } catch (requestError) {
            setDraft(message);
            setError(requestError.message || "Finnie could not respond. Please try again.");
            textareaRef.current?.focus();
        } finally {
            setSending(false);
        }
    };

    const deleteConversation = async () => {
        if (!deleteTarget || deleting) return;
        setDeleting(true);
        setError("");

        try {
            await apiRequest(`/finnie/conversations/${encodeURIComponent(deleteTarget.id)}`, { method: "DELETE" });
            setConversations((items) => items.filter((item) => item.id !== deleteTarget.id));
            if (conversationId === deleteTarget.id) {
                setConversationId("");
                setMessages([]);
                setDraft("");
                setLoadingConversation(false);
            }
            setDeleteTarget(null);
        } catch (requestError) {
            setError(requestError.message || "This conversation could not be deleted.");
            setDeleteTarget(null);
        } finally {
            setDeleting(false);
        }
    };

    const openRenameDialog = (chat) => {
        setOpenMenuId("");
        setRenameTarget(chat);
        setRenameTitle(chat.title);
        setRenameError("");
    };

    const saveConversationName = async (event) => {
        event.preventDefault();
        const title = renameTitle.trim();
        if (!renameTarget || renaming || !title) return;

        setRenaming(true);
        setRenameError("");
        try {
            const { conversation } = await apiRequest(
                `/finnie/conversations/${encodeURIComponent(renameTarget.id)}`,
                { method: "PATCH", body: JSON.stringify({ title }) }
            );
            setConversations((items) => items.map((item) => (
                item.id === renameTarget.id
                    ? { ...item, title: conversation.title, updatedAt: conversation.updatedAt }
                    : item
            )));
            setRenameTarget(null);
        } catch (requestError) {
            setRenameError(requestError.message || "This chat could not be renamed. Please try again.");
        } finally {
            setRenaming(false);
        }
    };

    const resizeTextarea = (event) => {
        setDraft(event.target.value);
        event.target.style.height = "auto";
        event.target.style.height = `${Math.min(event.target.scrollHeight, 192)}px`;
    };

    const handleComposerKeyDown = (event) => {
        if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            sendMessage();
        }
    };

    const toggleChatMenu = (event, itemId) => {
        event.stopPropagation();
        setOpenMenuId((openId) => openId === itemId ? "" : itemId);
    };

    const hasConversation = Boolean(conversationId || messages.length);
    const iconButtonClass = `h-9 w-9 shrink-0 items-center justify-center rounded-lg ${styles.finnieMutedText} ${styles.finnieHover} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400`;
    const emptyState = !hasConversation && !loadingConversation
        ? <FinnieWelcome sending={sending} onSuggest={(prompt) => sendMessage(null, prompt)} styles={styles} />
        : null;

    if (initialLoading) {
        return <FinnieSkeleton styles={styles} />;
    }

    return (
        <div className={`mx-auto flex h-[calc(100dvh-5.5rem)] min-h-0 w-full max-w-7xl flex-col sm:h-[calc(100dvh-6.5rem)] md:h-[calc(100dvh-8rem)] ${styles.primaryText} ${styles.finniePageBg}`}>
            <div className={`relative grid min-h-0 flex-1 grid-cols-[260px_minmax(0,1fr)] overflow-hidden rounded-2xl border ${styles.finnieBorder} ${styles.finniePanelBg} max-[1023px]:flex`}>
                <FinnieSidebar
                    conversations={conversations}
                    conversationId={conversationId}
                    loadingHistory={loadingHistory}
                    drawerOpen={drawerOpen}
                    openMenuId={openMenuId}
                    menuRef={menuRef}
                    iconButtonClass={iconButtonClass}
                    styles={styles}
                    onNewChat={startNewChat}
                    onOpenConversation={openConversation}
                    onToggleMenu={toggleChatMenu}
                    onRenameChat={openRenameDialog}
                    onDeleteChat={(item) => {
                        setOpenMenuId("");
                        setDeleteTarget(item);
                    }}
                    onCloseDrawer={() => setDrawerOpen(false)}
                />

                <section className="flex min-h-0 min-w-0 flex-col max-[1023px]:flex-1" aria-label="Finnie conversation">
                    <div className={`flex min-h-14 items-center gap-2 border-b px-5 ${styles.border} ${styles.secondaryBg} max-[1023px]:min-h-12 max-[1023px]:px-2.5`}>
                        <button
                            type="button"
                            className={`${iconButtonClass} hidden max-[1023px]:flex`}
                            aria-label="Open previous chats"
                            aria-expanded={drawerOpen}
                            onClick={() => setDrawerOpen(true)}
                        >
                            <Menu size={19} aria-hidden="true" />
                        </button>
                        <span className="truncate text-xs font-semibold">
                            {hasConversation ? (conversations.find((item) => item.id === conversationId)?.title || "Your conversation") : "Select a conversation"}
                        </span>
                        {drawerOpen && (
                            <button
                                type="button"
                                className={`ml-auto inline-flex ${iconButtonClass}`}
                                aria-label="Close previous chats"
                                onClick={() => setDrawerOpen(false)}
                            >
                                <X size={17} aria-hidden="true" />
                            </button>
                        )}
                    </div>

                    <FinnieMessages
                        messages={messages}
                        loadingConversation={loadingConversation}
                        sending={sending}
                        error={error}
                        bottomRef={bottomRef}
                        styles={styles}
                        emptyContent={emptyState}
                    />
                    <FinnieComposer
                        draft={draft}
                        sending={sending}
                        loadingConversation={loadingConversation}
                        textareaRef={textareaRef}
                        onDraftChange={resizeTextarea}
                        onKeyDown={handleComposerKeyDown}
                        onSubmit={(event) => sendMessage(event)}
                        styles={styles}
                    />
                </section>
            </div>

            <FinnieDeleteDialog
                chat={deleteTarget}
                deleting={deleting}
                onCancel={() => setDeleteTarget(null)}
                onConfirm={deleteConversation}
                styles={styles}
            />
            <FinnieRenameDialog
                chat={renameTarget}
                title={renameTitle}
                renaming={renaming}
                error={renameError}
                onTitleChange={setRenameTitle}
                onCancel={() => {
                    if (renaming) return;
                    setRenameTarget(null);
                    setRenameError("");
                }}
                onConfirm={saveConversationName}
                styles={styles}
            />
        </div>
    );
}
