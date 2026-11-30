import { useEffect, useRef, useState } from "react";
import DOMPurify from "dompurify";
import { useNotes } from "../../features/notes/useNotes";
import { BadgePlus, X } from "lucide-react";
import { useAuth } from "../../auth/AuthContext";
import Styling from "../../components/theme/Styling";
import NoteTableControls from "../../components/utils/notes/NoteTableControls";
import NotesSidebar from "../../components/utils/notes/NotesSidebar";
import NotesPageSkeleton from "../../components/utils/notes/NotesPageSkeleton";
import NotesPageDialogs from "../../components/utils/notes/NotesPageDialogs";
import NotesDocumentEditor from "../../components/utils/notes/NotesDocumentEditor";
import NotesGlossaryModal from "../../components/utils/notes/NotesGlossaryModal";
import NotebookHeader from "../../components/utils/notes/NotebookHeader";
import { useDarkMode } from "../../components/theme/DarkModeContext";
import toast from "react-hot-toast";
import "katex/dist/katex.min.css";

export default function NotesPage() {
    const styles = Styling();
    const { apiRequest } = useAuth();
    const [insightsOpen, setInsightsOpen] = useState(false);
    const [insightsNoteId, setInsightsNoteId] = useState("");
    const [glossary, setGlossary] = useState(null);
    const [glossaryKey, setGlossaryKey] = useState("");
    const [insightsLoading, setInsightsLoading] = useState(false);
    const [insightsError, setInsightsError] = useState("");
    const glossaryCacheRef = useRef(new Map());
    const insightsRequestIdRef = useRef(0);
    const [importingDocument, setImportingDocument] = useState(false);
    const [documentPreviewLoading, setDocumentPreviewLoading] = useState(false);
    const [documentImportStatus, setDocumentImportStatus] = useState("");
    const [documentPreview, setDocumentPreview] = useState(null);
    const [pendingDocumentFile, setPendingDocumentFile] = useState(null);
    const documentInputRef = useRef(null);
    const { darkMode } = useDarkMode();
    const { activeId, activeNote, activeNoteHasUnsavedChanges, activeTable, applyFormat, applyTextColor, blocker, canMoveCell, clearActiveTable, createNote, deleteId, deleteNote, discardAndProceed, editorRef, editorSelectionRef, exportNote, formatStatus, formattingNote, getColumnCount, getSelectedEquation, handleEditorInput, handleEditorKeyDown, handleEditorKeyUp, handleEditorMouseUp, handleEditorPaste, handleSaveShortcut, handleTableAction, hasUnsavedChanges, highlightToolActive, insertImage, insertTable, loading, mobileEditorOpen, mobileNotesOpen, navigate, navigationDialogRef, navigationSaveError, notebookId, notebookName, pendingNoteSaveIds, query, redoNote, rememberEditorSelection, removeHighlightSelection, removeSelectedImage, resizeTableColumn, runContextTableAction, runHandleMenuAction, saveActiveNote, saveAndProceed, saveError, saveEquation, savingBeforeNavigation, savingNoteCount, setActiveId, setDeleteId, setMobileEditorOpen, setMobileNotesOpen, setQuery, stayOnPage, tableHandleMenu, tableHandleMenuRef, tableToolbarRef, toggleHighlightTool, undoNote, updateActiveNote, updateTableResizeCursor, visibleNotes } = useNotes();
    const generateInsights = async (force = false) => {
        if (!activeNote) {
            toast.error("Select a note first to view Finnie Insights.");
            return;
        }
        if (activeNoteHasUnsavedChanges || pendingNoteSaveIds.has(activeNote.id)) {
            toast.error("Save your note before generating Finnie Insights.");
            return;
        }
        const note = activeNote;
        const contentKey = `${note.id}\u0000${note.content}`;
        setInsightsOpen(true);
        setInsightsNoteId(note.id);
        setGlossaryKey(contentKey);
        setInsightsError("");
        const cachedGlossary = glossaryCacheRef.current.get(contentKey);
        if (cachedGlossary && !force) {
            setGlossary(cachedGlossary);
            setInsightsLoading(false);
            return;
        }
        const requestId = ++insightsRequestIdRef.current;
        setGlossary(null);
        setInsightsLoading(true);
        try {
            const { glossary: generated } = await apiRequest(`/study-materials/glossary/${encodeURIComponent(note.id)}`);
            if (requestId !== insightsRequestIdRef.current) return;
            if (generated?.noteId !== note.id || !Array.isArray(generated.entries)) {
                throw new Error("The glossary response did not match the selected note.");
            }
            glossaryCacheRef.current.set(contentKey, generated);
            if (glossaryCacheRef.current.size > 20) {
                glossaryCacheRef.current.delete(glossaryCacheRef.current.keys().next().value);
            }
            setGlossary(generated);
        } catch (error) {
            if (requestId === insightsRequestIdRef.current) {
                setInsightsError(error.message || "Could not generate Finnie Insights.");
            }
        } finally {
            if (requestId === insightsRequestIdRef.current) setInsightsLoading(false);
        }
    };
    const importDocument = async (event) => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file || !notebookId) return;
        setDocumentPreview({ filename: file.name, size: file.size, html: "", warnings: [], documentMetadata: {} });
        setPendingDocumentFile(file);
        setDocumentPreviewLoading(true);
        setImportingDocument(true);
        setDocumentImportStatus("");
        try {
            const body = new FormData();
            body.append("file", file);
            body.append("notebookId", notebookId);
            body.append("previewOnly", "true");
            const { preview } = await apiRequest("/notes/import", { method: "POST", body });
            setPendingDocumentFile(file);
            setDocumentPreview(preview);
        } catch (error) {
            setPendingDocumentFile(null);
            setDocumentImportStatus(error.message || "Could not import this document.");
        } finally {
            setDocumentPreviewLoading(false);
            setImportingDocument(false);
        }
    };
    const confirmDocumentImport = async () => {
        if (!pendingDocumentFile || !notebookId || importingDocument) return;
        setImportingDocument(true);
        setDocumentImportStatus("");
        try {
            const body = new FormData();
            body.append("file", pendingDocumentFile);
            body.append("notebookId", notebookId);
            const { note } = await apiRequest("/notes/import", { method: "POST", body });
            setDocumentPreview(null);
            setPendingDocumentFile(null);
            navigate(`/notes?notebookId=${encodeURIComponent(note.notebookId)}&noteId=${encodeURIComponent(note.id)}`);
        } catch (error) {
            setDocumentImportStatus(error.message || "Could not import this document.");
        } finally {
            setImportingDocument(false);
        }
    };
    useEffect(() => {
        if (!insightsOpen && !documentPreview) return undefined;
        const closeOnEscape = (event) => {
            if (event.key !== "Escape") return;
            if (documentPreview && !importingDocument) {
                setDocumentPreview(null);
                setPendingDocumentFile(null);
            }
            else if (insightsOpen) setInsightsOpen(false);
        };
        document.addEventListener("keydown", closeOnEscape);
        return () => document.removeEventListener("keydown", closeOnEscape);
    }, [documentPreview, importingDocument, insightsOpen]);
    if (loading) return <NotesPageSkeleton styles={styles} />;
    const safeDocumentPreviewHtml = documentPreview
        ? DOMPurify.sanitize(documentPreview.html || "")
        : "";
    return (
        <div
            onKeyDownCapture={handleSaveShortcut}
            style={styles.notesCssVars}
            className={`mx-auto flex h-[var(--workspace-page-height)] min-h-0 w-full overflow-hidden
                        [font-family:Inter,sans-serif] md:h-[var(--workspace-page-height-md)]
                        max-[1023px]:gap-0 max-[1023px]:p-0
                        max-[639px]:-mx-4 max-[639px]:w-[calc(100%+2rem)] max-[639px]:min-h-0 max-[639px]:p-0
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
                    onImport={() => documentInputRef.current?.click()}
                    onInsights={generateInsights}
                    importDisabled={!notebookId || importingDocument || activeNoteHasUnsavedChanges}
                    insightsDisabled={!activeNote || activeNoteHasUnsavedChanges || insightsLoading || pendingNoteSaveIds.has(activeNote?.id)}
                    importingDocument={importingDocument}
                    insightsLoading={insightsLoading}
                    onDelete={setDeleteId}
                    onExport={exportNote}
                    setMobileNotesOpen={setMobileNotesOpen}
                    setMobileEditorOpen={setMobileEditorOpen}
                    mobileNotesOpen={mobileNotesOpen}
                />

                <main className={`flex min-h-0 min-w-0 flex-col overflow-hidden rounded-xl border ${styles.border} max-[639px]:h-full`}>
                    <input ref={documentInputRef} type="file" accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation,text/plain" onChange={importDocument} className="hidden" />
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
                                savingNoteCount={savingNoteCount}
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
                            />

                            {documentImportStatus && !documentPreview && <p role="alert" className="px-4 pb-2 text-sm text-red-600">{documentImportStatus}</p>}

                            <NotesDocumentEditor
                                activeNote={activeNote}
                                styles={styles}
                                darkMode={darkMode}
                                highlightToolActive={highlightToolActive}
                                editorRef={editorRef}
                                editorSelectionRef={editorSelectionRef}
                                updateActiveNote={updateActiveNote}
                                handleEditorInput={handleEditorInput}
                                handleEditorPaste={handleEditorPaste}
                                handleEditorKeyDown={handleEditorKeyDown}
                                handleEditorKeyUp={handleEditorKeyUp}
                                handleEditorMouseUp={handleEditorMouseUp}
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
                                onClearActiveTable={clearActiveTable}
                                canMoveCell={canMoveCell}
                                getColumnCount={getColumnCount}
                            />
                        </>
                    ) : (
                        <div className="flex h-full items-center justify-center px-6 text-center">
                            <div>
                                <h2 className={`font-serif text-2xl font-semibold ${styles.primaryText}`}>Select a note first</h2>
                                <p className={`mt-2 text-sm ${styles.secondaryText}`}>
                                    {visibleNotes.length ? "Choose a note from the sidebar to open it here." : "Create a note to get started."}
                                </p>
                                <button type="button" onClick={createNote} className={`mt-5 inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm ${styles.buttonFrost}`}>
                                    <BadgePlus className="h-4 w-4" />
                                    New note
                                </button>
                            </div>
                        </div>
                    )}
                </main>
            </div>

            {insightsOpen && activeNote && insightsNoteId === activeNote.id && (
                <NotesGlossaryModal
                    activeNote={activeNote}
                    activeNoteHasUnsavedChanges={activeNoteHasUnsavedChanges}
                    glossary={glossary}
                    glossaryKey={glossaryKey}
                    insightsLoading={insightsLoading}
                    insightsError={insightsError}
                    styles={styles}
                    onClose={() => setInsightsOpen(false)}
                    onGenerate={generateInsights}
                />
            )}

            {documentPreview && (
                <div className="fixed inset-0 z-[120] grid place-items-center bg-black/55 p-3 sm:p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !importingDocument) { setDocumentPreview(null); setPendingDocumentFile(null); } }}>
                    <section role="dialog" aria-modal="true" aria-busy={documentPreviewLoading || importingDocument} aria-labelledby="document-preview-title" className={`flex max-h-[90dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border p-5 shadow-2xl sm:p-7 ${styles.border} ${styles.secondaryBg}`}>
                        <header className="flex items-start justify-between gap-4">
                            <div className="min-w-0">
                                <h2 id="document-preview-title" className={`text-xl font-semibold ${styles.primaryText}`}>Review imported content</h2>
                                <p className={`mt-1 truncate text-sm ${styles.secondaryText}`}>{documentPreview.filename} · {Math.ceil(documentPreview.size / 1024)} KB</p>
                                {(documentPreview.documentMetadata?.title || documentPreview.documentMetadata?.author || documentPreview.documentMetadata?.pages) && (
                                    <p className={`mt-1 truncate text-xs ${styles.secondaryText}`}>
                                        {[documentPreview.documentMetadata.title, documentPreview.documentMetadata.author, documentPreview.documentMetadata.pages ? `${documentPreview.documentMetadata.pages} pages` : ""].filter(Boolean).join(" · ")}
                                    </p>
                                )}
                            </div>
                            <button type="button" autoFocus disabled={importingDocument} onClick={() => { setDocumentPreview(null); setPendingDocumentFile(null); }} aria-label="Close document preview" className={`rounded-lg p-2 ${styles.secondaryBgHover}`}><X className="h-5 w-5" /></button>
                        </header>
                        <div className={`modal-scroll mt-5 min-h-0 flex-1 overflow-y-auto break-words rounded-xl border p-4 text-sm leading-relaxed ${styles.border} ${styles.secondaryText}`}>
                            {documentPreviewLoading ? (
                            <span className="flex min-h-40 items-center justify-center gap-3" role="status">
                                <span className="h-5 w-5 animate-spin rounded-full border-2 border-current border-r-transparent" aria-hidden="true" />
                                Converting document structure…
                            </span>
                            ) : <div className="[overflow-wrap:anywhere] [&_h1]:mb-3 [&_h1]:mt-5 [&_h1]:text-2xl [&_h1]:font-bold [&_h2]:mb-2 [&_h2]:mt-4 [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:mb-2 [&_h3]:mt-3 [&_h3]:text-lg [&_h3]:font-semibold [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:my-2 [&_section.imported-page]:mb-4 [&_section.imported-page]:border-b [&_section.imported-page]:pb-4 [&_section.imported-slide]:mb-4 [&_section.imported-slide]:border-b [&_section.imported-slide]:pb-4 [&_table]:my-3 [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:p-1 [&_th]:border [&_th]:bg-[var(--note-table-header-bg)] [&_th]:p-1 [&_ul]:list-disc [&_ul]:pl-6" dangerouslySetInnerHTML={{ __html: safeDocumentPreviewHtml }} />}
                        </div>
                        {documentPreview.warnings?.length > 0 && (
                            <ul className={`mt-3 space-y-1 text-sm ${styles.secondaryText}`} aria-label="Import warnings">
                                {documentPreview.warnings.map((warning) => <li key={warning.code}>{warning.message}</li>)}
                            </ul>
                        )}
                        {documentImportStatus && <p role="alert" className={`mt-3 text-sm ${styles.studyDanger}`}>{documentImportStatus}</p>}
                        {importingDocument && !documentPreviewLoading && (
                            <p role="status" className={`mt-3 flex items-center gap-2 text-sm ${styles.secondaryText}`}>
                                <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent" aria-hidden="true" />
                                Creating your note…
                            </p>
                        )}
                        <footer className="mt-4 flex flex-wrap justify-end gap-2">
                            <button type="button" disabled={importingDocument} onClick={() => { setDocumentPreview(null); setPendingDocumentFile(null); }} className={`rounded-lg px-4 py-2 text-sm ${styles.buttonGray}`}>Cancel</button>
                            <button type="button" disabled={importingDocument || documentPreviewLoading || !pendingDocumentFile} onClick={confirmDocumentImport} className={`rounded-lg px-4 py-2 text-sm ${styles.buttonFrost} disabled:opacity-60`}>
                                {importingDocument ? "Importing…" : "Create note from document"}
                            </button>
                        </footer>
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

