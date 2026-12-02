import { Check, CircleHelp, MessageCircle, X } from "lucide-react";

export default function MatchingCard({ card, selected, matched, incorrect, disabled, className, onSelect, styles }) {
    const isTerm = card.cardType === "term";

    return (
        <button
            type="button"
            onClick={onSelect}
            disabled={disabled}
            aria-pressed={selected}
            aria-label={`${isTerm ? "Term" : "Definition"}: ${isTerm ? card.term : card.definition}${matched ? ", matched" : incorrect ? ", incorrect match" : selected ? ", selected" : ""}`}
            className={`flex h-full min-h-24 w-full min-w-0 flex-col items-center justify-between gap-2 rounded-lg border p-3 text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 sm:min-h-28 sm:p-4 ${className} ${styles.grayBg2Hover} ${styles.grayBg2} disabled:cursor-default disabled:opacity-90`}
        >
            <span className="flex w-full items-center justify-between gap-2">
                <span className={`text-[10px] font-semibold uppercase tracking-wider ${styles.studyMutedText}`}>
                    {isTerm ? "Term" : "Definition"}
                </span>
                {matched && <span className={`inline-flex items-center gap-1 text-[10px] font-semibold ${styles.greenText}`}><Check className="h-3.5 w-3.5" aria-hidden="true" />Matched</span>}
                {incorrect && <span className={`inline-flex items-center gap-1 text-[10px] font-semibold ${styles.redText}`}><X className="h-3.5 w-3.5" aria-hidden="true" />Incorrect</span>}
                {selected && <span className={`text-[10px] font-semibold ${styles.blueText}`}>Selected</span>}
            </span>
            <span className={`w-full break-words py-2 text-sm leading-relaxed [overflow-wrap:anywhere] ${isTerm ? "font-semibold" : ""}`}>
                {isTerm ? card.term : card.definition}
            </span>
            {isTerm
                ? <CircleHelp className={`h-4 w-4 shrink-0 self-end ${styles.studyMutedText}`} aria-hidden="true" />
                : <MessageCircle className={`h-4 w-4 shrink-0 self-end ${styles.studyMutedText}`} aria-hidden="true" />}
        </button>
    );
}
