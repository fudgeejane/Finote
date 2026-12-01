import { MoreHorizontal } from "lucide-react";
import { Link } from "react-router-dom";

export default function FlashcardDeckCard({
    item,
    notebookName,
    menuOpen,
    menuRef,
    onDelete,
    onToggleMenu,
    styles,
}) {
    return (
        <article className={`group relative rounded-lg border transition ${styles.border} ${menuOpen ? "z-20" : "z-0"}`}>
            <Link
                to={`/flashcards/${encodeURIComponent(item.id)}`}
                className={`block overflow-hidden rounded-lg transition ${styles.secondaryBg} ${styles.secondaryBgHover}`}
            >
                <div className="flex h-28 flex-col justify-between p-4">
                    <span className={`text-[10px] font-bold uppercase tracking-[0.14em] ${styles.blueText}`}>
                        {notebookName || "Source unavailable"}
                    </span>
                    <span className={`truncate font-serif text-xl font-semibold ${styles.primaryText}`}>{item.title}</span>
                </div>
                <div className="flex min-w-0 items-center justify-between gap-2 px-4 py-4">
                    <div className={`text-xs ${styles.secondaryText}`}>
                        {item.cards.length} {item.cards.length === 1 ? "card" : "cards"}
                    </div>
                    
                </div>
            </Link>
            <div ref={menuOpen ? menuRef : null} className="absolute bottom-1.5 right-4 z-30">
                <button
                    type="button"
                    aria-label={`Actions for ${item.title}`}
                    aria-haspopup="menu"
                    aria-expanded={menuOpen}
                    className={`rounded-full p-1.5 transition ${styles.headerNavText} ${styles.secondaryBgHover} ${styles.studyFocusRing}`}
                    onClick={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        onToggleMenu();
                    }}
                >
                    <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                </button>
                {menuOpen && (
                    <div role="menu" className={`absolute right-0 top-full z-30 mt-1 w-36 overflow-hidden rounded-lg border ${styles.border} ${styles.secondaryBg} ${styles.shadow}`}>
                        <button
                            type="button"
                            role="menuitem"
                            onClick={onDelete}
                            className={`w-full px-4 py-2 text-left text-sm ${styles.secondaryBgHover}`}
                        >
                            Delete
                        </button>
                    </div>
                )}
            </div>
        </article>
    );
}
