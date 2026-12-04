import { Search, X } from "lucide-react";

export default function StudyToolListControls({
    styles,
    query,
    onQueryChange,
    placeholder,
    action,
    clearLabel = "Clear search",
}) {
    return (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <label className={`flex min-h-11 w-full min-w-0 items-center gap-2 rounded-lg border px-3 sm:max-w-sm ${styles.studyInput}`}>
                <Search className={`h-4 w-4 shrink-0 ${styles.studyMutedText}`} aria-hidden="true" />
                <span className="sr-only">{placeholder}</span>
                <input
                    type="search"
                    value={query}
                    onChange={(event) => onQueryChange(event.target.value)}
                    placeholder={placeholder}
                    className={`min-w-0 flex-1 bg-transparent py-2 text-sm outline-none ${styles.studyPlaceholder} ${styles.studyFocusRing}`}
                />
                {query && (
                    <button
                        type="button"
                        onClick={() => onQueryChange("")}
                        aria-label={clearLabel}
                        className={`shrink-0 rounded p-1 ${styles.secondaryText} ${styles.studyFocusRing}`}
                    >
                        <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                )}
            </label>
            {action && <div className="flex w-full shrink-0 sm:w-auto">{action}</div>}
        </div>
    );
}
