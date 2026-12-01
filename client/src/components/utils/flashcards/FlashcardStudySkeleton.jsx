export default function FlashcardStudySkeleton({ styles }) {
    const pulse = "animate-pulse motion-reduce:animate-none";
    const placeholder = `rounded ${styles.grayBg2}`;

    return (
        <div
            role="status"
            aria-label="Loading flashcard study"
            className={`mx-auto w-full max-w-7xl space-y-4 ${styles.primaryText}`}
        >
            <span className="sr-only">Loading flashcards...</span>
            <div className="flex items-center justify-between gap-3">
                <div className={`${pulse} h-10 w-32 ${placeholder}`} />
                <div className="flex gap-2">
                    <div className={`${pulse} h-10 w-20 ${placeholder}`} />
                    <div className={`${pulse} h-10 w-20 ${placeholder}`} />
                </div>
            </div>
            <div className="space-y-3">
                <div className={`${pulse} h-8 w-40 ${placeholder}`} />
                <div className={`${pulse} h-2 w-full ${placeholder}`} />
                <div className="flex justify-between gap-3">
                    <div className={`${pulse} h-4 w-28 ${placeholder}`} />
                    <div className={`${pulse} h-4 w-36 ${placeholder}`} />
                </div>
            </div>
            <div className={`flex h-[44vh] min-h-[20rem] max-h-[34rem] flex-col items-center justify-center gap-6 rounded-2xl border ${styles.border} ${styles.secondaryBg}`}>
                <div className={`${pulse} h-4 w-20 ${placeholder}`} />
                <div className={`${pulse} h-7 w-2/3 ${placeholder}`} />
                <div className={`${pulse} h-4 w-44 ${placeholder}`} />
            </div>
            <div className="grid grid-cols-2 gap-2">
                <div className={`${pulse} h-12 ${placeholder}`} />
                <div className={`${pulse} h-12 ${placeholder}`} />
            </div>
            <div className="flex justify-between">
                <div className={`${pulse} h-10 w-28 ${placeholder}`} />
                <div className={`${pulse} h-10 w-28 ${placeholder}`} />
            </div>
        </div>
    );
}
