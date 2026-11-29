import { useRef, useState } from "react";
import { useNotes } from "../../features/notes/useNotes";
import { BadgePlus, BookOpenCheck, FileUp, X } from "lucide-react";
import { useAuth } from "../../auth/AuthContext";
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
    const { apiRequest } = useAuth();
    const [studyGuideOpen, setStudyGuideOpen] = useState(false);
    const [studyGuide, setStudyGuide] = useState(null);
    const [studyGuideLoading, setStudyGuideLoading] = useState(false);
    const [studyGuideError, setStudyGuideError] = useState("");
    const [importingDocument, setImportingDocument] = useState(false);
    const [documentImportStatus, setDocumentImportStatus] = useState("");
    const documentInputRef = useRef(null);
    const { darkMode } = useDarkMode();
    const { activeId, activeNote, activeNoteHasUnsavedChanges, activeTable, applyFormat, applyTableHeaderColor, applyTextColor, blocker, canMoveCell, clearActiveTable, createNote, deleteId, deleteNote, discardAndProceed, editorRef, editorSelectionRef, exportButtonRef, exportMenuOpen, exportMenuRef, exportNote, formatPainterActive, formatStatus, formattingNote, getColumnCount, handleEditorInput, handleEditorKeyDown, handleEditorMouseUp, handleEditorPaste, handleSaveShortcut, handleTableAction, hasUnsavedChanges, highlightSelection, insertTable, loading, mobileEditorOpen, mobileNotesOpen, navigate, navigationDialogRef, navigationSaveError, notebookName, pendingNoteSaveIds, query, rememberEditorSelection, removeHighlightSelection, resizeTableColumn, runContextTableAction, runHandleMenuAction, saveActiveNote, saveAndProceed, saveError, savingBeforeNavigation, savingNoteCount, setActiveId, setDeleteId, setExportMenuOpen, setMobileEditorOpen, setMobileNotesOpen, setQuery, setTextColorOpen, stayOnPage, tableHandleMenu, tableHandleMenuRef, tableToolbarRef, textColor, textColorMenuRef, textColorOpen, toggleFormatPainter, updateActiveNote, updateTableResizeCursor, visibleNotes } = useNotes();
    const generateStudyGuide = async () => {
        if (!activeNote || activeNoteHasUnsavedChanges || studyGuideLoading) return;
        setStudyGuideOpen(true);
        setStudyGuide(null);
        setStudyGuideError("");
        setStudyGuideLoading(true);
        try {
            const { studyGuide: generated } = await apiRequest(`/study-materials/study-guide/${encodeURIComponent(activeNote.id)}`);
            setStudyGuide(generated);
        } catch (error) {
            setStudyGuideError(error.message || "Could not generate a study guide.");
        } finally {
            setStudyGuideLoading(false);
        }
    };
    const importDocument = async (event) => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file || !activeNote) return;
        setImportingDocument(true);
        setDocumentImportStatus("");
        try {
            const body = new FormData();
            body.append("file", file);
            body.append("notebookId", activeNote.notebookId);
            const { note } = await apiRequest("/notes/import", { method: "POST", body });
            navigate(`/notes?notebookId=${encodeURIComponent(note.notebookId)}&noteId=${encodeURIComponent(note.id)}`);
        } catch (error) {
            setDocumentImportStatus(error.message || "Could not import this document.");
        } finally {
            setImportingDocument(false);
        }
    };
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
                    onStudy={(tab) => navigate(tab === "mock-exams" ? "/mock-exams" : "/flashcards")}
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

                            <div className="flex flex-wrap items-center justify-end gap-2 px-3 py-2 sm:px-5">
                                <input ref={documentInputRef} type="file" accept=".pdf,.docx,.pptx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.presentationml.presentation,text/plain" onChange={importDocument} className="hidden" />
                                <button type="button" disabled={importingDocument || activeNoteHasUnsavedChanges} onClick={() => documentInputRef.current?.click()} className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm ${styles.border} ${styles.buttonFrost} disabled:cursor-not-allowed disabled:opacity-60`}>
                                    <FileUp className="h-4 w-4" aria-hidden="true" />
                                    {importingDocument ? "Importing document…" : "Import PDF, DOCX, PPTX, or TXT"}
                                </button>
                                <button type="button" disabled={activeNoteHasUnsavedChanges || studyGuideLoading} onClick={generateStudyGuide} className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm ${styles.border} ${styles.buttonFrost} disabled:cursor-not-allowed disabled:opacity-60`}>
                                    <BookOpenCheck className="h-4 w-4" aria-hidden="true" />
                                    {studyGuideLoading ? "Generating study guide…" : "Glossary & key concepts"}
                                </button>
                            </div>
                            {documentImportStatus && <p role="alert" className="px-4 pb-2 text-sm text-red-600">{documentImportStatus}</p>}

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
                            <NotesActionsFooter onStudy={(tab) => navigate(tab === "mock-exams" ? "/mock-exams" : "/flashcards")} />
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

            {studyGuideOpen && (
                <div className="fixed inset-0 z-[120] grid place-items-center bg-black/55 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setStudyGuideOpen(false); }}>
                    <section role="dialog" aria-modal="true" aria-labelledby="study-guide-title" className={`max-h-[85dvh] w-full max-w-3xl overflow-y-auto rounded-2xl border p-5 shadow-2xl sm:p-7 ${styles.border} ${styles.secondaryBg}`}>
                        <header className="flex items-start justify-between gap-4">
                            <div>
                                <h2 id="study-guide-title" className={`text-xl font-semibold ${styles.primaryText}`}>Glossary & key concepts</h2>
                                <p className={`mt-1 text-sm ${styles.secondaryText}`}>{activeNote?.title} · generated only from this note</p>
                            </div>
                            <button type="button" onClick={() => setStudyGuideOpen(false)} aria-label="Close study guide" className={`rounded-lg p-2 ${styles.secondaryBgHover}`}><X className="h-5 w-5" /></button>
                        </header>
                        {studyGuideLoading && <p role="status" className={`py-8 text-center text-sm ${styles.secondaryText}`}>Generating source-grounded study aids…</p>}
                        {studyGuideError && <p role="alert" className={`mt-4 rounded-lg border p-3 text-sm ${styles.studyDanger}`}>{studyGuideError}</p>}
                        {studyGuide && <div className="mt-6 grid gap-6 md:grid-cols-2">
                            <section aria-labelledby="study-guide-glossary-heading">
                                <h3 id="study-guide-glossary-heading" className={`mb-3 text-lg font-semibold ${styles.primaryText}`}>Glossary</h3>
                                <dl className="space-y-3">{studyGuide.glossary.map((item) => <div key={item.term} className={`border-b pb-3 ${styles.border}`}><dt className="font-medium">{item.term}</dt><dd className={`mt-1 text-sm ${styles.secondaryText}`}>{item.definition}</dd></div>)}</dl>
                            </section>
                            <section aria-labelledby="study-guide-concepts-heading">
                                <h3 id="study-guide-concepts-heading" className={`mb-3 text-lg font-semibold ${styles.primaryText}`}>Key concepts</h3>
                                <ul className="space-y-3">{studyGuide.keyConcepts.map((item) => <li key={item.title} className={`border-b pb-3 ${styles.border}`}><h4 className="font-medium">{item.title}</h4><p className={`mt-1 text-sm ${styles.secondaryText}`}>{item.detail}</p></li>)}</ul>
                            </section>
                        </div>}
                    </section>
                </div>
            )}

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

