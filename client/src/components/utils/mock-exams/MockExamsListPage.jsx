import { useState } from "react";
import { useStudyTools } from "../../../features/study-tools/useStudyTools";
import { MoreHorizontal, BadgePlus } from "lucide-react";
import { Link } from "react-router-dom";
import Styling from "../../theme/Styling";
import MockExamModal from "./MockExamModal";
import StudyToolListControls from "../shared/StudyToolListControls";
import StudyToolLoadingSkeleton from "../shared/StudyToolLoadingSkeleton";

export default function MockExamsListPage({ className = "" }) {
    const styles = Styling();
    const [searchQuery, setSearchQuery] = useState("");
    const { canCreate, deleteDialogRef, deleteItem, deleteMaterial, deleting, initialNoteId, itemMenuRef, menuItemId, modalOpen, navigate, notebooks, notes, notesError, notesLoading, setDeleteItem, setMenuItemId, setModalOpen, sortedMaterials } = useStudyTools("mock-exams");
    const normalizedQuery = searchQuery.trim().toLocaleLowerCase();
    const filteredMaterials = sortedMaterials.filter((item) => {
        const notebookName = notebooks.find((notebook) => notebook.id === item.sourceNotebookId)?.name || "";
        return `${item.title} ${notebookName}`.toLocaleLowerCase().includes(normalizedQuery);
    });
    const materialsGridClass = "grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3";
    return (
        <div className={`mx-auto w-full max-w-7xl space-y-6 ${className} ${styles.primaryText}`}>
            <header className={`border-b pb-6 ${styles.border}`}>
                <h1 className={styles.pageHeaderText}>
                    Mock Exams
                </h1>
                <p className={styles.pageSubheadText}>
                    Create and take mock exams generated from your notes.
                </p>
            </header>

            <section aria-label="Mock exams">
                <StudyToolListControls
                    styles={styles}
                    query={searchQuery}
                    onQueryChange={setSearchQuery}
                    placeholder="Search exams or subjects"
                    clearLabel="Clear mock exam search"
                    action={
                        <button
                            type="button"
                            disabled={!canCreate}
                            onClick={() => setModalOpen(true)}
                            className={`inline-flex items-center gap-2 text-sm font-semibold rounded-lg px-4 py-2 ${styles.buttonPrimary}`}
                        >
                            <BadgePlus className="h-4 w-4" aria-hidden="true" />
                            Create Exam
                        </button>
                    }
                />

                <div
                    id="study-tools-panel"
                    className="mt-4"
                >
                    {notesLoading ? (
                        <StudyToolLoadingSkeleton styles={styles} tool="Mock Exams" view="materials" />
                    ) : notesError ? (
                        <div
                            role="alert"
                            className={`rounded-xl border p-4 text-sm ${styles.border} ${styles.secondaryBg} ${styles.studyDanger}`}
                        >
                            {notesError}
                        </div>
                    ) : filteredMaterials.length ? (
                        <div className={materialsGridClass}>
                            {filteredMaterials.map((item) => {
                                const notebook = notebooks.find((entry) => entry.id === item.sourceNotebookId);
                                const count = `${item.questions.length} questions`;
                                return (
                                    <Link
                                        key={item.id}
                                        to={`/mock-exams/${encodeURIComponent(item.id)}`}
                                        className={`relative flex min-h-[150px] flex-col justify-between gap-5 rounded-xl border p-4 shadow-sm transition-shadow hover:shadow-md ${styles.border} ${styles.secondaryBg} ${styles.secondaryBgHover}`}
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0 flex-1">
                                                <p className={`mb-1 text-[10px] font-semibold uppercase tracking-wider ${styles.studyMutedText}`}>
                                                    Mock exam
                                                </p>

                                                <h2 className="block truncate text-sm font-semibold sm:text-base">
                                                    {item.title}
                                                </h2>

                                                <p className={`mt-2 truncate text-[10px] font-semibold uppercase tracking-wide ${styles.studyMutedText}`}>
                                                    Source subject
                                                </p>
                                                <p className={`mt-0.5 min-w-0 truncate text-sm font-medium ${styles.secondaryText}`}>
                                                    {notebook?.name || "Source unavailable"}
                                                </p>
                                            </div>

                                            {/* Dropdown menu */}
                                            <div
                                                ref={menuItemId === item.id ? itemMenuRef : null}
                                                className="relative z-20 shrink-0"
                                                onClick={(e) => {
                                                    e.preventDefault();
                                                    e.stopPropagation();
                                                }}
                                            >
                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.preventDefault();
                                                        e.stopPropagation();

                                                        setMenuItemId((current) =>
                                                            current === item.id ? null : item.id
                                                        );
                                                    }}
                                                    aria-label={`More actions for ${item.title}`}
                                                    aria-haspopup="menu"
                                                    aria-expanded={menuItemId === item.id}
                                                    className={`flex cursor-pointer items-center justify-center rounded-md p-1 ${styles.secondaryText} ${styles.headerHover} ${styles.studyFocusRing}`}
                                                >
                                                    <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                                                </button>

                                                {menuItemId === item.id && (
                                                    <div
                                                        role="menu"
                                                        className={`absolute right-0 top-full z-50 mt-1 min-w-32 rounded-lg border p-1 shadow-lg ${styles.border} ${styles.secondaryBg}`}
                                                    >
                                                        <button
                                                            type="button"
                                                            role="menuitem"
                                                            onClick={(e) => {
                                                                e.preventDefault();
                                                                e.stopPropagation();

                                                                setDeleteItem({
                                                                    ...item,
                                                                    type: item.type || "mock-exams",
                                                                });

                                                                setMenuItemId(null);
                                                            }}
                                                            className={`w-full rounded-md px-3 py-2 text-left text-xs ${styles.secondaryBgHover} ${styles.primaryText}`}
                                                        >
                                                            Delete
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        <div className="flex min-w-0 items-center gap-2">
                                            <span className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold ${styles.border} ${styles.secondaryText}`}>
                                                {count}
                                            </span>
                                        </div>
                                    </Link>

                                );
                            })}
                        </div>
                    ) : normalizedQuery ? (
                        <div className={`flex min-h-[220px] w-full items-center justify-center rounded-xl border border-dashed px-4 py-6 text-center ${styles.border} ${styles.secondaryBg}`}>
                            <div>
                                <h2 className="text-base font-semibold sm:text-lg">No matching mock exams</h2>
                                <p className={`mt-2 text-sm ${styles.secondaryText}`}>Try another exam or subject name.</p>
                                <button
                                    type="button"
                                    onClick={() => setSearchQuery("")}
                                    className={`mt-4 min-h-10 rounded-lg px-4 text-sm font-medium ${styles.studyGhostButton} ${styles.studyFocusRing}`}
                                >
                                    Clear search
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div className={`flex min-h-[250px] w-full items-center justify-center text-center gap-3 rounded-xl border border-dashed px-4 py-3 ${styles.border} ${styles.secondaryBg}`}>
                            <div className="min-w-0">
                                <h2 className="text-base sm:text-lg  font-semibold">
                                    No mock exams yet
                                </h2>
                                <p className={`mt-2 max-w-md text-sm ${styles.secondaryText}`}>
                                    {canCreate
                                        ? "Create your first exam from one of your notes."
                                        : <>Create a note in one of your subjects before generating mock exams. <Link to="/dashboard" className={`${styles.blueText} ${styles.studyFocusRing}`}>Go to subjects</Link></>}
                                </p>
                                {canCreate && (
                                    <button
                                        type="button"
                                        onClick={() => setModalOpen(true)}
                                        className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold ${styles.buttonPrimary}`}
                                    >
                                        <BadgePlus className="h-4 w-4" aria-hidden="true" />
                                        Create Exam
                                    </button>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            </section>

            {modalOpen && (
                <MockExamModal
                    notes={notes}
                    notebooks={notebooks}
                    initialNoteId={initialNoteId}
                    onClose={() => setModalOpen(false)}
                    onGenerate={(configuration) => navigate("/mock-exams/generate", { state: { configuration } })}
                />
            )}

            {deleteItem && (
                <div
                    className="modal-overlay"
                    role="presentation"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget && !deleting) setDeleteItem(null);
                    }}
                >
                    <div
                        ref={deleteDialogRef}
                        tabIndex={-1}
                        role="alertdialog"
                        aria-modal="true"
                        aria-labelledby="delete-material-title"
                        aria-describedby="delete-material-description"
                        className={`w-full max-w-md rounded-xl border p-6 ${styles.modalBg}`}
                    >
                        <h2 id="delete-material-title" className={styles.modalHeaderText}>
                            Delete this mock exam?
                        </h2>
                        <p id="delete-material-description" className={styles.modalSubheadText}>
                            "{deleteItem.title}" will be permanently deleted. This action cannot be undone.
                        </p>
                        <div className="mt-8 flex justify-end gap-2">
                            <button
                                type="button"
                                disabled={deleting}
                                onClick={() => setDeleteItem(null)}
                                className={`text-sm font-semibold rounded-lg px-4 py-2 ${styles.buttonFrost}`}
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={deleting}
                                onClick={deleteMaterial}
                                className={`text-sm font-semibold rounded-lg px-4 py-2 ${styles.buttonDanger}`}
                            >
                                {deleting ? "Deleting..." : "Delete"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

