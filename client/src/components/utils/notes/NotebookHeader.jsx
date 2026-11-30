import { ArrowLeft, Menu } from "lucide-react";
import NotesFormattingToolbar from "./NotesFormattingToolbar";

export default function NotebookHeader({
    styles,
    onOpenNotes,
    onBackToNotes,
    saved = true,
    onSave,
    savingNoteCount = 0,
    editorRef,
    rememberEditorSelection,
    applyFormat,
    applyTextColor,
    removeHighlightSelection,
    highlightToolActive,
    toggleHighlightTool,
    insertTable,
    insertImage,
    getSelectedEquation,
    saveEquation,
    removeSelectedImage,
    undoNote,
    redoNote,
}) {
    return (
        <header className="relative z-30 flex min-h-16 flex-wrap items-center justify-center gap-2 border-b border-[var(--border)] bg-[var(--surface)] px-4 py-2 max-[639px]:min-h-14">
            <div className="order-1 flex w-full items-center justify-between gap-2 lg:absolute lg:inset-x-4 lg:top-2 lg:w-auto">
                <button
                    type="button"
                    className={`hidden p-2 ${styles.buttonFrost} items-center gap-2 rounded-lg  max-[1023px]:flex max-[639px]:hidden`}
                    onClick={onOpenNotes}
                    aria-label="Open notes list"
                >
                    <Menu size={16} />
                     
                </button>
                <button
                    type="button"
                    className="hidden h-10 items-center gap-2 rounded-lg px-2 text-sm focus-visible:outline-2 focus-visible:outline-[var(--accent)] max-[639px]:flex"
                    onClick={onBackToNotes}
                >
                    <ArrowLeft size={18} />
                    Notes
                </button>
            </div>

            <div className="order-2 flex w-full min-w-0 justify-center overflow-visible">
                <NotesFormattingToolbar
                    styles={styles}
                    editorRef={editorRef}
                    rememberEditorSelection={rememberEditorSelection}
                    applyFormat={applyFormat}
                    applyTextColor={applyTextColor}
                    removeHighlightSelection={removeHighlightSelection}
                    highlightToolActive={highlightToolActive}
                    toggleHighlightTool={toggleHighlightTool}
                    insertTable={insertTable}
                    insertImage={insertImage}
                    getSelectedEquation={getSelectedEquation}
                    saveEquation={saveEquation}
                    removeSelectedImage={removeSelectedImage}
                    undoNote={undoNote}
                    redoNote={redoNote}
                    saved={saved}
                    onSave={onSave}
                    savingNoteCount={savingNoteCount}
                />
            </div>
        </header>
    );
}
