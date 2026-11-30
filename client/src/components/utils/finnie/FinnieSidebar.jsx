import { MoreVertical, Pencil, Plus } from "lucide-react";
import { formatChatDate } from "./finnieUtils";

export default function FinnieSidebar({
    conversations,
    conversationId,
    loadingHistory,
    drawerOpen,
    openMenuId,
    menuRef,
    iconButtonClass,
    styles,
    onNewChat,
    onOpenConversation,
    onToggleMenu,
    onRenameChat,
    onDeleteChat,
    onCloseDrawer,
}) {
    return (
        <>
            {drawerOpen && (
                <button
                    className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] max-[1023px]:block min-[1024px]:hidden"
                    type="button"
                    aria-label="Close conversation drawer"
                    onClick={onCloseDrawer}
                />
            )}
            <aside
                className={`z-[51] p-4 flex min-h-0 flex-col border-r ${styles.secondaryBg} ${styles.border} max-[1023px]:fixed max-[1023px]:inset-y-0 max-[1023px]:left-0 max-[1023px]:w-[min(260px,calc(100vw-52px))] max-[1023px]:pt-[env(safe-area-inset-top)] max-[1023px]:pb-[env(safe-area-inset-bottom)] max-[1023px]:shadow-2xl max-[1023px]:transition-transform max-[1023px]:motion-reduce:transition-none ${drawerOpen ? "max-[1023px]:translate-x-0" : "max-[1023px]:-translate-x-full"}`}
                aria-label="Previous chats"
            >
                <button
                    className={`inline-flex gap-1.5 items-center justify-center mb-4 rounded-lg text-sm px-4 py-2 w-full font-semibold ${styles.buttonPrimary}`}
                    type="button"
                    onClick={onNewChat}
                >
                    <Plus size={16} aria-hidden="true" /> New chat
                </button>
                <div className={`mb-2 text-[11px] font-semibold uppercase tracking-[.09em] border-b pb-2 ${styles.border} ${styles.finnieMutedText}`}>
                    Previous chats
                </div>
                <div className="min-h-0 flex-1 space-y-2 overflow-y-auto ">
                    {conversations.map((item) => (
                        <div
                            className={`relative flex items-center gap-0.5 pl-2 rounded-lg ${conversationId === item.id ? styles.secondaryBgActive : ""} ${styles.secondaryBgHover} cursor-pointer`}
                            key={item.id}
                        >
                            <button
                                type="button"
                                className="block min-w-0 flex-1 cursor-pointer rounded-lg bg-transparent p-1 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
                                onClick={() => onOpenConversation(item)}
                                aria-current={conversationId === item.id ? "page" : undefined}
                            >
                                <span className={`block truncate text-xs font-medium ${styles.primaryText}`}>{item.title}</span>
                                <time className={`mt-1 block text-[10px] ${styles.finnieMutedText}`} dateTime={item.updatedAt}>
                                    {formatChatDate(item.updatedAt)}
                                </time>
                            </button>
                            <button
                                type="button"
                                className={`inline-flex cursor-pointer ${iconButtonClass}`}
                                aria-label={`More options for ${item.title}`}
                                aria-haspopup="menu"
                                aria-expanded={openMenuId === item.id}
                                onClick={(event) => onToggleMenu(event, item.id)}
                            >
                                <MoreVertical size={17} aria-hidden="true" />
                            </button>
                            {openMenuId === item.id && (
                                <div
                                    className={`absolute right-1 top-[40px] z-20 min-w-[140px] rounded-lg border shadow-xl ${styles.border} ${styles.secondaryBg}`}
                                    role="menu"
                                    ref={menuRef}
                                >
                                    <button
                                        className={`flex w-full items-center gap-2 rounded-t-md px-2.5 py-2 text-left text-xs ${styles.sidebarText} ${styles.secondaryBgHover} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400`}
                                        type="button"
                                        role="menuitem"
                                        onClick={() => onRenameChat(item)}
                                    >
                                        Rename
                                    </button>
                                    <button
                                        className={`flex w-full items-center gap-2 rounded-b-md px-2.5 py-2 text-left text-xs ${styles.sidebarText} ${styles.secondaryBgHover} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400`}
                                        type="button"
                                        role="menuitem"
                                        onClick={() => onDeleteChat(item)}
                                    >
                                        Delete chat
                                    </button>
                                </div>
                            )}
                        </div>
                    ))}
                    {!loadingHistory && conversations.length === 0 && (
                        <p className={`mx-2 my-2 text-center text-xs leading-relaxed ${styles.finnieMutedText}`}>
                            No previous chats. Start a new chat to see it here.
                        </p>
                    )}
                    {loadingHistory && (
                        <p className={`mx-2 my-2 text-center text-xs ${styles.finnieMutedText}`} role="status">
                            Loading your chats…
                        </p>
                    )}
                </div>
            </aside>
        </>
    );
}
