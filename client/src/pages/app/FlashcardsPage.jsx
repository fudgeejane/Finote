import { useState } from "react";
import { BadgePlus, Search, X } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { useStudyTools } from "../../features/study-tools/useStudyTools";
import Styling from "../../components/theme/Styling";
import FlashCardModal from "../../components/utils/flashcards/FlashCardModal";
import FlashcardDeckCard from "../../components/utils/flashcards/FlashcardDeckCard";
import FlashcardStudyPage from "../../components/utils/flashcards/FlashcardStudyPage";

function FlashcardDecksPage() {
    const styles = Styling(); 
    const [searchQuery, setSearchQuery] = useState("");
    const {
        canCreate,
        deleteDialogRef,
        deleteError,
        deleteItem,
        deleteMaterial,
        deleting,
        generateMaterial,
        initialNoteId,
        itemMenuRef,
        menuItemId,
        modalOpen,
        notebooks,
        notes,
        notesError,
        notesLoading,
        setDeleteError,
        setDeleteItem,
        setMenuItemId,
        setModalOpen,
        setSortOrder,
        navigate,
        skeletonFill,
        sortOrder,
        sortedMaterials,
    } = useStudyTools("flashcards");
    const normalizedQuery = searchQuery.trim().toLowerCase();
    const filteredMaterials = sortedMaterials.filter((item) => {
        const notebookName = notebooks.find((notebook) => notebook.id === item.sourceNotebookId)?.name || "";
        return `${item.title} ${notebookName}`.toLowerCase().includes(normalizedQuery);
    });

    return (
        <div className={`mx-auto w-full max-w-7xl space-y-6 ${styles.primaryText}`}>
            <header className={`border-b pb-6 ${styles.border}`}>
                <h1 className={styles.pageHeaderText}>Flashcards</h1>
                <p className={styles.pageSubheadText}>
                    Create and study flashcard decks generated from your notes.
                </p>
            </header>

            <section aria-label="Flashcard decks">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className={`flex min-h-10 w-full min-w-0 items-center gap-2 rounded-lg border px-3 sm:max-w-sm ${styles.studyInput}`}>
                        <Search className={`h-4 w-4 shrink-0 ${styles.studyMutedText}`} aria-hidden="true" />
                        <label className="sr-only" htmlFor="flashcard-deck-search">Search flashcard decks</label>
                        <input
                            id="flashcard-deck-search"
                            type="search"
                            value={searchQuery}
                            onChange={(event) => setSearchQuery(event.target.value)}
                            placeholder="Search decks or notebooks"
                            className={`min-w-0 flex-1 bg-transparent py-2 text-sm outline-none ${styles.studyPlaceholder} ${styles.studyFocusRing}`}
                        />
                        {searchQuery && (
                            <button
                                type="button"
                                onClick={() => setSearchQuery("")}
                                aria-label="Clear deck search"
                                className={`shrink-0 rounded p-1 ${styles.secondaryText} ${styles.studyFocusRing}`}
                            >
                                <X className="h-4 w-4" aria-hidden="true" />
                            </button>
                        )}
                    </div>

                    <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center">
                        <label className="sr-only" htmlFor="flashcard-deck-sort">Sort flashcard decks</label>
                        <select
                            id="flashcard-deck-sort"
                            value={sortOrder}
                            onChange={(event) => setSortOrder(event.target.value)}
                            className={`w-full min-w-0 rounded-lg border px-3 py-2 text-sm sm:w-auto ${styles.input} ${styles.border}`}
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
                            className={`inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium disabled:cursor-not-allowed sm:w-auto sm:px-4 ${styles.buttonPrimary}`}
                        >
                            <BadgePlus className="h-4 w-4" aria-hidden="true" />
                            Create Deck
                        </button>
                    </div>
                </div>

                <div className="mt-6">
                    {notesLoading ? (
                        <div
                            role="status"
                            aria-label="Loading flashcard decks"
                            className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4"
                        >
                            <span className="sr-only">Loading flashcard decks...</span>
                            {Array.from({ length: 4 }, (_, index) => (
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
                        <div role="alert" className={`rounded-xl border p-4 text-sm ${styles.border} ${styles.secondaryBg} ${styles.studyDanger}`}>
                            {notesError}
                        </div>
                    ) : filteredMaterials.length ? (
                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                            {filteredMaterials.map((item) => {
                                const notebook = notebooks.find((entry) => entry.id === item.sourceNotebookId);
                                return (
                                    <FlashcardDeckCard
                                        key={item.id}
                                        item={item}
                                        notebookName={notebook?.name}
                                        menuOpen={menuItemId === item.id}
                                        menuRef={itemMenuRef}
                                        onToggleMenu={() => setMenuItemId((current) => current === item.id ? null : item.id)}
                                        onDelete={() => {
                                            setDeleteError("");
                                            setDeleteItem({ ...item, type: item.type || "flashcards" });
                                            setMenuItemId(null);
                                        }}
                                        styles={styles}
                                    />
                                );
                            })}
                        </div>
                    ) : normalizedQuery ? (
                        <div className={`flex min-h-[220px] w-full items-center justify-center rounded-xl border border-dashed px-4 py-6 text-center ${styles.border} ${styles.secondaryBg}`}>
                            <div>
                                <h2 className="text-base font-semibold sm:text-lg">No matching flashcard decks</h2>
                                <p className={`mt-2 text-sm ${styles.secondaryText}`}>Try another deck or notebook name.</p>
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
                        <div className={`flex min-h-[250px] w-full items-center justify-center gap-3 rounded-xl border border-dashed px-4 py-3 text-center ${styles.border} ${styles.secondaryBg}`}>
                            <div className="min-w-0">
                                <h2 className="text-base font-semibold sm:text-lg">No flashcard decks yet</h2>
                                <p className={`mt-2 max-w-md text-sm ${styles.secondaryText}`}>
                                    {canCreate
                                        ? "Create your first deck from one of your notes."
                                        : <>Create a note in one of your notebooks before generating flashcards. <Link to="/dashboard" className={`${styles.blueText} ${styles.studyFocusRing}`}>Go to notebooks</Link></>}
                                </p>
                                {canCreate && (
                                    <button
                                        type="button"
                                        onClick={() => setModalOpen(true)}
                                        className={`mt-4 inline-flex py-2 text-sm items-center gap-2 rounded-lg px-4 text-sm font-medium ${styles.buttonPrimary} `}
                                    >
                                        Create Deck
                                    </button>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            </section>

            {modalOpen && (
                <FlashCardModal
                    notes={notes}
                    notebooks={notebooks}
                    initialNoteId={initialNoteId}
                    onClose={() => setModalOpen(false)}
                    onGenerate={(configuration) => generateMaterial(configuration, "flashcards", { deferNavigation: true })}
                    onComplete={(material) => {
                        setModalOpen(false);
                        navigate(`/flashcards/${encodeURIComponent(material.id)}`);
                    }}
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
                        aria-labelledby="delete-flashcard-title"
                        aria-describedby="delete-flashcard-description"
                        className={`w-full max-w-sm rounded-xl border p-5 ${styles.modalBg} `}
                    >
                        <h2 id="delete-flashcard-title" className={styles.modalHeaderText}>
                            Delete this flashcard set?
                        </h2>
                        <p id="delete-flashcard-description" className={styles.modalContentText}>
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

export default function FlashcardsPage() {
    const { materialId } = useParams();
    return materialId ? <FlashcardStudyPage /> : <FlashcardDecksPage />;
}
