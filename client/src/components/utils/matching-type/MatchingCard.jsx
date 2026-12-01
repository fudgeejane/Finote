import { CircleHelp, MessageCircle } from "lucide-react";

export default function MatchingCard({ card, selected, disabled, className, onSelect, styles }) {
    const isTerm = card.cardType === "term";

    return (
        <button
            type="button"
            onClick={onSelect}
            disabled={disabled}
            aria-pressed={selected}
            aria-label={`${isTerm ? "Term" : "Definition"}: ${isTerm ? card.term : card.definition}`}
            className={`flex aspect-square w-full min-w-0 flex-col items-center justify-between overflow-hidden rounded-xl border p-3 text-center transition-colors sm:p-4 ${className} disabled:cursor-default disabled:opacity-90`}
        >
            <span className={`text-[10px] font-semibold uppercase tracking-wider ${styles.studyMutedText}`}>
                {isTerm ? "Term" : "Definition"}
            </span>
            <span className={`flex min-h-0 w-full flex-1 items-center justify-center overflow-y-auto py-2 text-sm leading-relaxed ${isTerm ? "font-semibold" : ""}`}>
                {isTerm ? card.term : card.definition}
            </span>
            {isTerm
                ? <CircleHelp className={`h-5 w-5 shrink-0 ${styles.studyMutedText}`} aria-hidden="true" />
                : <MessageCircle className={`h-5 w-5 shrink-0 ${styles.studyMutedText}`} aria-hidden="true" />}
        </button>
    );
}
