import { useStudyTools } from "../../features/study-tools/useStudyTools";
import { MoreHorizontal, BadgePlus } from "lucide-react";
import { Link } from "react-router-dom";
import Styling from "../../components/theme/Styling";
import FlashCardModal from "../../components/utils/study tools/FlashCardModal";
import MockExamModal from "../../components/utils/study tools/MockExamModal";

export default function StudyMaterialsPage({ type }) {
    const activeTab = type;
    const styles = Styling();
    const { canCreate, deleteDialogRef, deleteError, deleteItem, deleteMaterial, deleting, generateMaterial, initialNoteId, itemMenuRef, menuItemId, modalOpen, notebooks, notes, notesError, notesLoading, setDeleteError, setDeleteItem, setMenuItemId, setModalOpen, setSortOrder, skeletonFill, sortOrder, sortedMaterials } = useStudyTools(activeTab);
    return (
        <div className={`mx-auto space-y-4 ${styles.primaryText}`}>
            <header className={`border-b pb-4 sm:pb-6 ${styles.border}`}>
                <h1 className="font-serif text-2xl font-semibold sm:text-3xl md:text-4xl">
                    {activeTab === "flashcards" ? "Flashcards" : "Mock Exams"}
                </h1>
                <p className={`mt-2 text-sm ${styles.secondaryText}`}>
                    {activeTab === "flashcards"
                        ? "Create and study flashcard decks generated from your notes."
                        : "Create and take mock exams generated from your notes."}
                </p>
            </header>

            <section aria-label={activeTab === "flashcards" ? "Flashcard decks" : "Mock exams"}>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
                        <label className="sr-only" htmlFor="study-tools-sort">Sort study materials</label>
                        <select
                            id="study-tools-sort"
                            value={sortOrder}
                            onChange={(event) => setSortOrder(event.target.value)}
                            className={`rounded-lg border px-3 py-1.5 text-sm ${styles.input} ${styles.border}`}
                        >
                            <option value="recent">Recent</option>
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
                            {activeTab === "flashcards" ? "Create Deck" : "Create Exam"}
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
                            aria-label="Loading study materials"
                            className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3"
                        >
                            <span className="sr-only">Loading study materials...</span>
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
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                            {sortedMaterials.map((item) => {
                                const notebook = notebooks.find((entry) => entry.id === item.sourceNotebookId);
                                const count = activeTab === "flashcards"
                                    ? `${item.cards.length} cards`
                                    : `${item.questions.length} questions`;
                                return (
                                    
                                    <Link
                                        key={item.id}
                                        to={`/${activeTab}/${encodeURIComponent(item.id)}`}
                                        className={`relative flex min-h-[150px] flex-col justify-between gap-5 rounded-xl border p-4 shadow-sm transition-shadow hover:shadow-md ${styles.border} ${styles.secondaryBg}`}
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0 flex-1">
                                                <p className={`mb-1 text-[10px] font-semibold uppercase tracking-wider ${styles.studyMutedText}`}>
                                                    {activeTab === "flashcards" ? "Flashcard deck" : "Mock exam"}
                                                </p>

                                                <h1 className="block truncate text-sm font-semibold sm:text-base">
                                                    {item.title}
                                                </h1>

                                                <p className={`mt-2 min-w-0 truncate text-xs ${styles.studyMutedText}`}>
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
                                                                    type: item.type || activeTab,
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
                                            <span className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-medium ${styles.border} ${styles.secondaryText}`}>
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
                                    {activeTab === "flashcards" ? "No flashcard decks yet" : "No mock exams yet"}
                                </h2>
                                <p className={`mt-2 max-w-md text-sm  ${styles.secondaryText}`}>
                                    Create a note in one of your notebooks before generating {activeTab === "flashcards" ? "flashcards" : "mock exams"}. <Link to="/dashboard" className={`${styles.blueText} ${styles.studyFocusRing}`}>Go to notebooks</Link>
                                </p>
                            </div>
                        </div>
                    )}
                </div>
            </section>

            {modalOpen && (
                activeTab === "flashcards" ? (
                    <FlashCardModal
                        notes={notes}
                        notebooks={notebooks}
                        initialNoteId={initialNoteId}
                        onClose={() => setModalOpen(false)}
                        onGenerate={(configuration) => generateMaterial(configuration, "flashcards")}
                    />
                ) : (
                    <MockExamModal
                        notes={notes}
                        notebooks={notebooks}
                        initialNoteId={initialNoteId}
                        onClose={() => setModalOpen(false)}
                        onGenerate={(configuration) => generateMaterial(configuration, "mock-exams")}
                    />
                )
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
                            Delete this {deleteItem.type === "flashcards" ? "flashcard set" : "mock exam"}?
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

