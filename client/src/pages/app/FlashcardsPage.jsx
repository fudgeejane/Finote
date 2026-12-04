import { useState } from "react";
import { BadgePlus } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { useStudyTools } from "../../features/study-tools/useStudyTools";
import Styling from "../../components/theme/Styling";
import FlashCardModal from "../../components/utils/flashcards/FlashCardModal";
import FlashcardDeckCard from "../../components/utils/flashcards/FlashcardDeckCard";
import FlashcardStudyPage from "../../components/utils/flashcards/FlashcardStudyPage";
import StudyToolListControls from "../../components/utils/shared/StudyToolListControls";
import StudyToolLoadingSkeleton from "../../components/utils/shared/StudyToolLoadingSkeleton";

function FlashcardDecksPage() {
    const styles = Styling(); 
    const [searchQuery, setSearchQuery] = useState("");
    const {
        canCreate,
        deleteDialogRef,
        deleteItem,
        deleteMaterial,
        deleting,
        initialNoteId,
        itemMenuRef,
        menuItemId,
        modalOpen,
        notebooks,
        notes,
        notesError,
        notesLoading,
        setDeleteItem,
        setMenuItemId,
        setModalOpen,
        navigate,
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
                <StudyToolListControls
                    styles={styles}
                    query={searchQuery}
                    onQueryChange={setSearchQuery}
                    placeholder="Search decks or subjects"
                    clearLabel="Clear deck search"
                    action={
                        <button
                            type="button"
                            disabled={!canCreate}
                            onClick={() => setModalOpen(true)}
                            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold ${styles.buttonPrimary}`}
                        >
                            <BadgePlus className="h-4 w-4" aria-hidden="true" />
                            Create Deck
                        </button>
                    }
                />

                <div className="mt-4">
                    {notesLoading ? (
                        <StudyToolLoadingSkeleton styles={styles} tool="Flashcards" view="materials" />
                    ) : notesError ? (
                        <div role="alert" className={`rounded-xl border p-4 text-sm ${styles.border} ${styles.secondaryBg} ${styles.studyDanger}`}>
                            {notesError}
                        </div>
                    ) : filteredMaterials.length ? (
                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3">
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
                                <p className={`mt-2 text-sm ${styles.secondaryText}`}>Try another deck or subject name.</p>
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
                                        : <>Create a note in one of your subjects before generating flashcards.
                                           <br/> <Link to="/dashboard" className={`${styles.blueText} hover:underline text-sm ${styles.studyFocusRing}`}>Go to subjects</Link></>}
                                </p>
                                {canCreate && (
                                    <button
                                        type="button"
                                        onClick={() => setModalOpen(true)}
                                        className={`mt-4 inline-flex py-2 text-sm items-center gap-2 rounded-lg px-4 text-sm font-medium ${styles.buttonPrimary} `}
                                    >
                                        <BadgePlus className="h-4 w-4" aria-hidden="true" />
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
                    onGenerate={(configuration) => {
                        setModalOpen(false);
                        navigate("/flashcards/generate", { state: { configuration } });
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
                        className={`w-full max-w-md rounded-xl border p-6 ${styles.modalBg} `}
                    >
                        <h2 id="delete-flashcard-title" className={styles.modalHeaderText}>
                            Delete this flashcard set?
                        </h2>
                        <p id="delete-flashcard-description" className={styles.modalContentText}>
                            "{deleteItem.title}" will be permanently deleted. This action cannot be undone.
                        </p>
                        <div className="flex justify-end gap-2">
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
