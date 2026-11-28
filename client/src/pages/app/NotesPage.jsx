import { useNotes } from "../../features/notes/useNotes";
import { BadgePlus } from "lucide-react";
import Styling from "../../components/theme/Styling";
import NoteTableControls from "../../components/utils/notes/NoteTableControls";
import NotesSidebar from "../../components/utils/notes/NotesSidebar";
import NotesActionsFooter from "../../components/utils/notes/NotesActionsFooter";
import NotesPageSkeleton from "../../components/utils/notes/NotesPageSkeleton";
import NotesPageDialogs from "../../components/utils/notes/NotesPageDialogs";
import NotesDocumentEditor from "../../components/utils/notes/NotesDocumentEditor";
import NotebookHeader from "../../components/utils/notes/NotebookHeader";
import { useDarkMode } from "../../components/theme/DarkModeContext";

export default function NotesPage() {
    const styles = Styling();
    const { darkMode } = useDarkMode();
    const { activeId, activeNote, activeNoteHasUnsavedChanges, activeTable, applyFormat, applyTableHeaderColor, applyTextColor, blocker, canMoveCell, clearActiveTable, createNote, deleteId, deleteNote, discardAndProceed, editorRef, editorSelectionRef, exportButtonRef, exportMenuOpen, exportMenuRef, exportNote, formatPainterActive, formatStatus, formattingNote, getColumnCount, handleEditorInput, handleEditorKeyDown, handleEditorMouseUp, handleEditorPaste, handleSaveShortcut, handleTableAction, hasUnsavedChanges, highlightSelection, insertTable, loading, mobileEditorOpen, mobileNotesOpen, navigate, navigationDialogRef, navigationSaveError, notebookName, pendingNoteSaveIds, query, rememberEditorSelection, removeHighlightSelection, resizeTableColumn, runContextTableAction, runHandleMenuAction, saveActiveNote, saveAndProceed, saveError, savingBeforeNavigation, savingNoteCount, setActiveId, setDeleteId, setExportMenuOpen, setMobileEditorOpen, setMobileNotesOpen, setQuery, setTextColorOpen, stayOnPage, tableHandleMenu, tableHandleMenuRef, tableToolbarRef, textColor, textColorMenuRef, textColorOpen, toggleFormatPainter, updateActiveNote, updateTableResizeCursor, visibleNotes } = useNotes();
    if (loading) return <NotesPageSkeleton styles={styles} />;
    return (
        <div
            onKeyDownCapture={handleSaveShortcut}
            style={styles.notesCssVars}
            className={`mx-auto flex h-[calc(100dvh-140px)] min-h-[520px] w-full overflow-hidden
                        [font-family:Inter,sans-serif] max-[1023px]:h-[calc(100dvh-140px)] 
                        max-[1023px]:min-h-[520px] max-[1023px]:gap-0 max-[1023px]:p-0 
                        max-[639px]:-mx-4 max-[639px]:w-[calc(100%+2rem)] max-[639px]:h-[calc(100dvh-120px)] max-[639px]:min-h-0 max-[639px]:p-0
                         ${mobileNotesOpen ? 
                            "max-[1023px]:[&>div>aside]:fixed max-[1023px]:[&>div>aside]:left-0 max-[1023px]:[&>div>aside]:top-0 max-[1023px]:[&>div>aside]:flex" : ""} 
                        ${mobileEditorOpen ? "max-[639px]:[&>div>aside]:!hidden" : "max-[639px]:[&>div>main]:hidden"}`}
        >
            <div className="grid min-h-0 flex-1 grid-cols-[300px_minmax(0,1fr)] gap-2.5 max-[1023px]:grid-cols-1 max-[1023px]:gap-0">
                {mobileNotesOpen && <button type="button" className="fixed inset-0 z-[70] bg-black/60" aria-label="Close notes sidebar" onClick={() => setMobileNotesOpen(false)} />}
                <NotesSidebar
                    styles={styles}
                    notebookName={notebookName}
                    visibleNotes={visibleNotes}
                    activeId={activeId}
                    setActiveId={setActiveId}
                    query={query}
                    setQuery={setQuery}
                    createNote={createNote}
                    onStudy={(tab) => navigate("/study-tools", { state: { tab } })}
                    setMobileNotesOpen={setMobileNotesOpen}
                    setMobileEditorOpen={setMobileEditorOpen}
                    mobileNotesOpen={mobileNotesOpen}
                />

                <main className={`flex min-h-0 min-w-0 flex-col overflow-hidden rounded-xl border ${styles.border} max-[639px]:h-full`}>
                    {saveError && (
                        <div role="alert" className="flex items-center justify-between gap-3 border-b border-red-500/30 bg-red-500/10 px-4 py-2 text-sm text-red-600">
                            <span>{saveError}</span>
                            {activeNote && <button type="button" onClick={saveActiveNote} className="shrink-0 font-semibold underline">Retry save</button>}
                        </div>
                    )}
                    {formatStatus && (
                        <div role={formattingNote ? "status" : "alert"} className={`border-b px-4 py-2 text-sm ${formatStatus.startsWith("Note formatted") ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700" : "border-[var(--border)] text-[var(--text-muted)]"}`}>
                            {formatStatus}
                        </div>
                    )}
                    {loading ? (
                        <div className="flex flex-1 items-center justify-center text-sm text-gray-500">Loading notes…</div>
                    ) : activeNote ? (
                        <>
                            <NotebookHeader
                                styles={styles}
                                onOpenNotes={() => setMobileNotesOpen(true)}
                                onBackToNotes={() => setMobileEditorOpen(false)}
                                saved={!activeNoteHasUnsavedChanges && !pendingNoteSaveIds.has(activeNote.id)}
                                onSave={saveActiveNote}
                                onDelete={() => setDeleteId(activeNote.id)}
                                onExport={exportNote}
                                exportMenuOpen={exportMenuOpen}
                                setExportMenuOpen={setExportMenuOpen}
                                exportMenuRef={exportMenuRef}
                                exportButtonRef={exportButtonRef}
                                savingNoteCount={savingNoteCount}
                                editorRef={editorRef}
                                textColorMenuRef={textColorMenuRef}
                                textColorOpen={textColorOpen}
                                setTextColorOpen={setTextColorOpen}
                                textColor={textColor}
                                rememberEditorSelection={rememberEditorSelection}
                                applyTextColor={applyTextColor}
                                applyFormat={applyFormat}
                                highlightSelection={highlightSelection}
                                removeHighlightSelection={removeHighlightSelection}
                                insertTable={insertTable}
                                formatPainterActive={formatPainterActive}
                                onFormatPainter={toggleFormatPainter}
                            />

                            <NotesDocumentEditor
                                activeNote={activeNote}
                                styles={styles}
                                darkMode={darkMode}
                                editorRef={editorRef}
                                editorSelectionRef={editorSelectionRef}
                                updateActiveNote={updateActiveNote}
                                handleEditorInput={handleEditorInput}
                                handleEditorPaste={handleEditorPaste}
                                handleEditorKeyDown={handleEditorKeyDown}
                                handleEditorMouseUp={handleEditorMouseUp}
                                rememberEditorSelection={rememberEditorSelection}
                                handleTableAction={handleTableAction}
                                resizeTableColumn={resizeTableColumn}
                                updateTableResizeCursor={updateTableResizeCursor}
                            /><NoteTableControls
                                activeTable={activeTable}
                                tableHandleMenu={tableHandleMenu}
                                styles={styles}
                                tableToolbarRef={tableToolbarRef}
                                tableHandleMenuRef={tableHandleMenuRef}
                                onContextAction={runContextTableAction}
                                onHandleMenuAction={runHandleMenuAction}
                                onHeaderColor={applyTableHeaderColor}
                                onClearActiveTable={clearActiveTable}
                                canMoveCell={canMoveCell}
                                getColumnCount={getColumnCount}
                            />
                            <NotesActionsFooter onStudy={(tab) => navigate("/study-tools", { state: { tab } })} />
                        </>
                    ) : (
                        <div className="flex h-full items-center justify-center px-6 text-center">
                            <div>
                                <h2 className={`font-serif text-2xl font-semibold ${styles.primaryText}`}>
                                    Create your first note
                                </h2>
                                <p className={`mt-2 text-sm ${styles.secondaryText}`}>A blank page is ready when you are.</p>
                                <button type="button" onClick={createNote} className={`mt-5 inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm ${styles.buttonFrost}`}>
                                    <BadgePlus className="h-4 w-4" />
                                    New note
                                </button>
                            </div>
                        </div>
                    )}
                </main>
            </div>

            <NotesPageDialogs
                showUnsavedChanges={blocker.state === "blocked" && hasUnsavedChanges}
                navigationDialogRef={navigationDialogRef}
                styles={styles}
                savingNoteCount={savingNoteCount}
                savingBeforeNavigation={savingBeforeNavigation}
                navigationSaveError={navigationSaveError}
                onStay={stayOnPage}
                onDiscard={discardAndProceed}
                onSaveAndLeave={saveAndProceed}
                deleteId={deleteId}
                setDeleteId={setDeleteId}
                onDelete={deleteNote}
            />
        </div>
    );
}

