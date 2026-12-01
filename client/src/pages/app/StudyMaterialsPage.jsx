import { useStudyTools } from "../../features/study-tools/useStudyTools";
import { MoreHorizontal, BadgePlus } from "lucide-react";
import { Link } from "react-router-dom";
import Styling from "../../components/theme/Styling";
import MockExamModal from "../../components/utils/study tools/MockExamModal";

export default function StudyMaterialsPage({ className = "" }) {
    const styles = Styling();
    const { canCreate, deleteDialogRef, deleteError, deleteItem, deleteMaterial, deleting, generateMaterial, initialNoteId, itemMenuRef, menuItemId, modalOpen, notebooks, notes, notesError, notesLoading, setDeleteError, setDeleteItem, setMenuItemId, setModalOpen, setSortOrder, skeletonFill, sortOrder, sortedMaterials } = useStudyTools("mock-exams");
    const materialsGridClass = "grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3";
    return (
        <div className={`mx-auto w-full space-y-4 ${className} ${styles.primaryText}`}>
            <header className={`border-b pb-4 sm:pb-6 ${styles.border}`}>
                <h1 className="font-serif text-2xl font-semibold sm:text-3xl md:text-4xl">
                    Mock Exams
                </h1>
                <p className={`mt-2 text-sm ${styles.secondaryText}`}>
                    Create and take mock exams generated from your notes.
                </p>
            </header>

            <section aria-label="Mock exams">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
                        <label className="sr-only" htmlFor="mock-exam-sort">Sort mock exams</label>
                        <select
                            id="mock-exam-sort"
                            value={sortOrder}
                            onChange={(event) => setSortOrder(event.target.value)}
                            className={`rounded-lg border px-3 py-1.5 text-sm ${styles.input} ${styles.border}`}
                        >
                            <option value="newest">Newest first</option>
                            <option value="oldest">Oldest</option>
                            <option value="title">A to Z</option>
                            <option value="title-desc">Z to A</option>
                        </select>
                        <button
                            type="button"
                            disabled={!canCreate}
                            onClick={() => setModalOpen(true)}
                            className={`inline-flex  items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium disabled:cursor-not-allowed ${styles.blueBg2} ${styles.blueBg2hover}`}
                        >
                            <BadgePlus className="h-4 w-4" aria-hidden="true" />
                            Create Exam
                        </button>
                    </div>
                </div>

                <div
                    id="study-tools-panel"
                    className="mt-4"
                >
                    {notesLoading ? (
                        <div
                            role="status"
                            aria-label="Loading mock exams"
                            className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3"
                        >
                            <span className="sr-only">Loading mock exams...</span>
                            {Array.from({ length: 3 }, (_, index) => (
                                <div
                                    key={index}
                                    aria-hidden="true"
                                    className={`min-h-[150px] rounded-xl border p-4 ${styles.border} ${styles.secondaryBg}`}
                                >
                                    <div className="animate-pulse">
                                        <div className={`h-3 w-24 rounded ${skeletonFill}`} />
                                        <div className={`mt-3 h-4 w-3/4 rounded ${skeletonFill}`} />
                                        <div className={`mt-2 h-3 w-1/2 rounded ${skeletonFill}`} />
                                        <div className={`mt-7 h-6 w-20 rounded-full ${skeletonFill}`} />
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : notesError ? (
                        <div
                            role="alert"
                            className={`rounded-xl border p-4 text-sm ${styles.border} ${styles.secondaryBg} ${styles.studyDanger}`}
                        >
                            {notesError}
                        </div>
                    ) : sortedMaterials.length ? (
                        <div className={materialsGridClass}>
                            {sortedMaterials.map((item) => {
                                const notebook = notebooks.find((entry) => entry.id === item.sourceNotebookId);
                                const count = `${item.questions.length} questions`;
                                return (
                                    <Link
                                        key={item.id}
                                        to={`/mock-exams/${encodeURIComponent(item.id)}`}
                                        className={`relative flex min-h-[150px] flex-col justify-between gap-5 rounded-xl border p-4 shadow-sm transition-shadow hover:shadow-md ${styles.border} ${styles.secondaryBg}`}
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
                                                    Source notebook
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

                                                                setDeleteError("");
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
                    ) : notesLoading ? null : (
                        <div className={`flex min-h-[250px] w-full items-center justify-center text-center gap-3 rounded-xl border border-dashed px-4 py-3 ${styles.border} ${styles.secondaryBg}`}>
                            <div className="min-w-0">
                                <h2 className="text-base sm:text-lg  font-semibold">
                                    No mock exams yet
                                </h2>
                                <p className={`mt-2 max-w-md text-sm ${styles.secondaryText}`}>
                                    {canCreate
                                        ? "Create your first exam from one of your notes."
                                        : <>Create a note in one of your notebooks before generating mock exams. <Link to="/dashboard" className={`${styles.blueText} ${styles.studyFocusRing}`}>Go to notebooks</Link></>}
                                </p>
                                {canCreate && (
                                    <button
                                        type="button"
                                        onClick={() => setModalOpen(true)}
                                        className={`mt-4 inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-medium ${styles.studyPrimaryButton} ${styles.studyFocusRing}`}
                                    >
                                        <BadgePlus className="h-4 w-4" aria-hidden="true" />
                                        Create your first exam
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
                    onGenerate={(configuration) => generateMaterial(configuration, "mock-exams")}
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
                        className={`w-full max-w-sm rounded-xl border p-5 ${styles.border} ${styles.secondaryBg} ${styles.shadow}`}
                    >
                        <h2 id="delete-material-title" className={`font-semibold ${styles.primaryText}`}>
                            Delete this mock exam?
                        </h2>
                        <p id="delete-material-description" className={`mt-2 text-sm ${styles.secondaryText}`}>
                            "{deleteItem.title}" will be permanently deleted. This action cannot be undone.
                        </p>
                        {deleteError && (
                            <p role="alert" className={`mt-3 rounded-lg border px-3 py-2 text-sm ${styles.studyDanger}`}>{deleteError}</p>
                        )}
                        <div className="mt-5 flex justify-end gap-2">
                            <button
                                type="button"
                                disabled={deleting}
                                onClick={() => setDeleteItem(null)}
                                className={`min-h-10 rounded-lg px-4 py-2 text-sm ${styles.buttonGray} ${styles.studyFocusRing}`}
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={deleting}
                                onClick={deleteMaterial}
                                className={`min-h-10 rounded-lg px-4 py-2 text-sm ${styles.buttonRed} ${styles.studyFocusRing}`}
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

