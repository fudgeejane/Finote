import { BadgePlus, FileUp, MoreVertical, Search, Sparkles, X, Trash2, Download } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { textFromHtml } from "./noteEditorUtils";

export default function NotesSidebar({
    styles,
    notebookName,
    visibleNotes,
    activeId,
    setActiveId,
    query,
    setQuery,
    createNote,
    onImport,
    onInsights,
    importDisabled,
    insightsDisabled,
    importingDocument,
    insightsLoading,
    onDelete,
    onExport,
    setMobileNotesOpen,
    setMobileEditorOpen,
    mobileNotesOpen,
}) {
    const [openMenu, setOpenMenu] = useState(null);
    const openMenuRef = useRef(null);
    const menuButtonRef = useRef(null);

    useEffect(() => {
        if (!openMenu) return undefined;
        window.requestAnimationFrame(() => {
            openMenuRef.current?.querySelector('[role="menuitem"]')?.focus();
        });
        const closeOnOutsideClick = (event) => {
            if (!openMenuRef.current?.contains(event.target) && !menuButtonRef.current?.contains(event.target)) {
                setOpenMenu(null);
            }
        };
        const closeOnEscape = (event) => {
            if (event.key === "Escape") {
                setOpenMenu(null);
                menuButtonRef.current?.focus();
            }
        };
        const closeOnScroll = () => setOpenMenu(null);
        document.addEventListener("pointerdown", closeOnOutsideClick);
        document.addEventListener("keydown", closeOnEscape);
        document.addEventListener("scroll", closeOnScroll, true);
        window.addEventListener("resize", closeOnScroll);
        return () => {
            document.removeEventListener("pointerdown", closeOnOutsideClick);
            document.removeEventListener("keydown", closeOnEscape);
            document.removeEventListener("scroll", closeOnScroll, true);
            window.removeEventListener("resize", closeOnScroll);
        };
    }, [openMenu]);

    const closeNoteMenu = () => {
        setOpenMenu(null);
        menuButtonRef.current?.focus();
    };

    const toggleNoteMenu = (event, noteId) => {
        if (openMenu?.noteId === noteId) {
            setOpenMenu(null);
            return;
        }
        const rect = event.currentTarget.getBoundingClientRect();
        const menuHeight = 128;
        const top = rect.bottom + menuHeight + 8 > window.innerHeight
            ? Math.max(8, rect.top - menuHeight - 4)
            : rect.bottom + 4;
        setOpenMenu({
            noteId,
            top,
            left: Math.max(8, Math.min(rect.right - 176, window.innerWidth - 184)),
        });
    };

    return (
        <aside className={`notes-sidebar-drawer z-[71] flex min-h-0 flex-col rounded-xl border ${styles.secondaryBg} ${styles.border} p-3 lg:w-[300px] lg:shrink-0 max-[1023px]:hidden max-[1023px]:max-h-[calc(100dvh-24px)] max-[1023px]:w-[300px] max-[1023px]:rounded-none max-[1023px]:p-4 max-[639px]:!static max-[639px]:!flex max-[639px]:!h-full max-[639px]:!w-full max-[639px]:!max-h-none max-[639px]:!rounded-none max-[639px]:!border-0 max-[639px]:!bg-transparent ${mobileNotesOpen ? "max-[1023px]:!flex max-[1023px]:!fixed max-[1023px]:!left-3 max-[1023px]:!top-3 max-[1023px]:!bottom-3 max-[1023px]:!rounded-[20px] max-[1023px]:!bg-[var(--surface)]" : ""}`}>
            <div className="mb-4 flex items-center justify-between p-1">
                <div>
                    <h1 className="max-w-[190px] text-wrap truncate font-[Fraunces,serif] text-2xl font-bold max-[639px]:text-[30px]">My Notes</h1>
                    {notebookName && (
                        <p className={`mt-1 max-w-[190px] truncate text-sm ${styles.tertiaryText}`} title={notebookName}>
                            {notebookName}
                        </p>
                    )}
                </div>
               
                <button
                    type="button"
                    onClick={() => setMobileNotesOpen(false)}
                    aria-label="Close notes sidebar"
                    className="hidden h-11 w-11 items-center justify-center rounded-xl focus-visible:outline-2 focus-visible:outline-[var(--accent)] max-[1023px]:flex max-[639px]:hidden"
                >
                    <X className="h-4 w-4" />
                </button>
            </div>

           <div className="px-1 pb-3 flex items-stretch gap-1.5">
                <label className="relative flex-1 min-w-0">
                    <Search
                        className={`absolute left-3 top-4.5 -translate-y-1/2 h-4 w-4 ${styles.tertiaryText}`}
                        aria-hidden="true"
                    />

                    <span className="sr-only">Search notes</span>

                    <input
                        type="text"
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        placeholder="Search notes"
                        className={`border rounded-md w-full px-4 py-2  text-sm pl-9 pr-2 ${styles.input}`}
                    />
                </label>
                <button 
                    type="button"
                    aria-label="Create a new note" 
                    title="Create a new note" 
                    onClick={() => { createNote(); setMobileEditorOpen(true); }} 
                    className={`px-2.5 py-2 rounded-md ${styles.buttonFrost}`}
                >
                    <BadgePlus size={16}/>
                </button>


                <button
                    type="button"
                        onClick={() => { createNote(); setMobileEditorOpen(true); }}
                    aria-label="Create a new note"
                    title="Create a new note"
                    className={`hidden h-11 w-11 shrink-0 items-center justify-center px-2.5 py-2 rounded-md ${styles.buttonFrost}`}
                >
                    <BadgePlus className="h-4 w-4" />
                </button>
            </div>

            <nav className="modal-scroll min-h-0 flex-1 space-y-2 overflow-y-auto px-1 pb-3 max-[639px]:space-y-2" aria-label="Notes">
                {visibleNotes.map((note) => (
                    <div
                        key={note.id}
                        className="w-full rounded-xl"
                    >
                        <div className={`flex items-center rounded-lg transition-colors duration-150 ${activeId === note.id ? "bg-blue-600/5" : styles.secondaryBgHover}`}>
                            <button
                                type="button"
                                onClick={() => {
                                    setActiveId(note.id);
                                    setMobileNotesOpen(false);
                                    setMobileEditorOpen(true);
                                }}
                                aria-current={activeId === note.id ? "true" : undefined}
                                className="min-h-11 min-w-0 flex-1 cursor-pointer rounded-xl px-3 py-3 text-left focus-visible:outline-2 focus-visible:outline-[var(--accent)] max-[639px]:px-4 max-[639px]:py-4"
                            >
                                <span className={`block truncate text-[15px] font-semibold max-[639px]:text-base ${activeId === note.id ? styles.blueText : "" }`}>
                                    {note.title || "Untitled note"}
                                </span>
                                <span className="mt-1 block truncate text-[13px] text-[var(--text-muted)] max-[639px]:text-sm">
                                    {textFromHtml(note.content) || "Empty page"}
                                </span>
                            </button>
                            <button
                                ref={openMenu?.noteId === note.id ? menuButtonRef : null}
                                type="button"
                                onClick={(event) => toggleNoteMenu(event, note.id)}
                                aria-label={`More options for ${note.title || "Untitled note"}`}
                                aria-haspopup="menu"
                                aria-expanded={openMenu?.noteId === note.id}
                                aria-controls={openMenu?.noteId === note.id ? `note-actions-${note.id}` : undefined}
                                className={`mr-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${styles.secondaryText} ${styles.secondaryBgHover} focus-visible:outline-2 focus-visible:outline-[var(--accent)]`}
                            >
                                <MoreVertical size={17} aria-hidden="true" />
                            </button>
                        </div>
                        {openMenu?.noteId === note.id && createPortal((
                            <div
                                ref={openMenuRef}
                                id={`note-actions-${note.id}`}
                                style={{ position: "fixed", top: openMenu.top, left: openMenu.left, zIndex: 20000 }}
                                className={`w-44 rounded-lg border shadow-xl ${styles.border} ${styles.secondaryBg}`}
                                role="menu"
                                aria-label={`Actions for ${note.title || "Untitled note"}`}
                            >
                                <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => {
                                        closeNoteMenu();
                                        onDelete(note.id);
                                    }}
                                    className={`flex items-center gap-1.5 w-full text-left text-sm px-4 py-2 border-b rounded-t-lg cursor-pointer ${styles.border} ${styles.secondaryBgHover}`}
                                >
                                    <Trash2 size={14} aria-hidden="true" />
                                    Delete
                                </button>
                                <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => {
                                        closeNoteMenu();
                                        onExport("docx", note.id);
                                    }}
                                    className={`flex items-center gap-1.5 w-full text-left text-sm px-4 py-2 border-b cursor-pointer ${styles.border} ${styles.secondaryBgHover}`}
                                >
                                    <Download size={14} aria-hidden="true" />
                                    Download DOCX
                                </button>
                                <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => {
                                        closeNoteMenu();
                                        onExport("pdf", note.id);
                                    }}
                                    className={`flex items-center gap-1.5 w-full text-left text-sm px-4 py-2 rounded-b-lg cursor-pointer ${styles.border} ${styles.secondaryBgHover}`}
                                >
                                    <Download size={14} aria-hidden="true" />
                                    Download PDF
                                </button>
                            </div>
                        ), document.body)}
                    </div>
                ))}
                {visibleNotes.length === 0 && (
                    <p className={`px-3 py-8 text-center text-sm ${styles.tertiaryText}`}>No notes found</p>
                )}
            </nav>

            <footer className="mt-auto shrink-0 border-t border-[var(--border)] pt-3">
                <div className="flex gap-1.5">
                    <button
                        type="button"
                        onClick={onImport}
                        disabled={importDisabled}
                        title="Import a document as a new note"
                        className={`inline-flex min-h-10 min-w-0 flex-1 items-center justify-center gap-1 rounded-md px-3 py-2 text-xs ${styles.buttonFrost} disabled:cursor-not-allowed disabled:opacity-60`}
                    >
                        <FileUp size={14} aria-hidden="true" />
                        {importingDocument ? "Importing…" : "Import"}
                    </button>
                    <button
                        type="button"
                        onClick={onInsights}
                        disabled={insightsDisabled}
                        title="Generate Finnie Insights for the selected note"
                        className={`inline-flex min-h-10 min-w-0 flex-1 items-center justify-center gap-1 rounded-md px-3 py-2 text-xs ${styles.buttonFrost} disabled:cursor-not-allowed disabled:opacity-60`}
                    >
                        <Sparkles size={14} aria-hidden="true" />
                        {insightsLoading ? "Generating…" : "Finnie Insights"}
                    </button>
                </div>
            </footer>
        </aside>
    );
}
