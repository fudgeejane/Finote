import { Link } from "react-router-dom";

export default function FlashcardStudyNav({ activeMode, materialId, styles }) {
    const deckPath = materialId ? `/${encodeURIComponent(materialId)}` : "";
    const items = [
        {
            id: "flashcards",
            label: "Flashcards",
            to: deckPath ? `/flashcards${deckPath}` : "/study-tools?tab=flashcards",
        },
        {
            id: "recall-rush",
            label: "Recall Rush",
            to: deckPath ? `/recall-rush${deckPath}` : "/recall-rush",
        },
        {
            id: "matching-type",
            label: "Matching Type",
            to: deckPath ? `/matching-type${deckPath}` : "/matching-type",
        },
    ];

    return (
        <nav
            aria-label="Flashcard study modes"
            className={`flex w-fit max-w-full flex-wrap gap-1 rounded-xl border p-1 ${styles.border} ${styles.secondaryBg}`}
        >
            {items.map((item) => (
                <Link
                    key={item.id}
                    to={item.to}
                    aria-current={activeMode === item.id ? "page" : undefined}
                    className={`rounded-lg px-3 py-2 text-sm font-medium ${styles.studyFocusRing} ${
                        activeMode === item.id
                            ? styles.studySelected
                            : `${styles.secondaryText} ${styles.secondaryBgHover}`
                    }`}
                >
                    {item.label}
                </Link>
            ))}
        </nav>
    );
}
