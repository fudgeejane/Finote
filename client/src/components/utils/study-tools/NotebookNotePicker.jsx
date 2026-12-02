import { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Search } from "lucide-react";
import { formatEditedDate } from "../../../features/focus-session/utils/focusSessionUtils";

export default function NotebookNotePicker({
    notebooks,
    selectedNotebook,
    notes,
    onSelectNotebook,
    onSelectNote,
    onBack,
    headerAction,
    styles,
    emptyMessage,
}) {
    const [searchQuery, setSearchQuery] = useState("");
    const query = searchQuery.trim().toLocaleLowerCase();
    const filteredNotebooks = useMemo(
        () =>
            notebooks.filter((notebook) =>
                `${notebook.name || notebook.title || ""}`.toLocaleLowerCase().includes(query),
            ),
        [notebooks, query],
    );
    const filteredNotes = useMemo(
        () =>
            notes.filter((note) =>
                `${note.title || ""}`.toLocaleLowerCase().includes(query),
            ),
        [notes, query],
    );

    return (
        <section aria-label={selectedNotebook ? "Notes in notebook" : "Notebooks"}>
            <div className={`mb-3 ${selectedNotebook ? "space-y-3" : "flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"}`}>
                {selectedNotebook && (
                    <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                            <button
                                type="button"
                                onClick={() => onBack?.()}
                                className={`inline-flex min-h-10 shrink-0 items-center gap-2 rounded-lg px-3 text-sm font-medium ${styles.buttonFrost}`}
                            >
                                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                                Back
                            </button>
                            {headerAction}
                        </div>
                        <div className="min-w-0">
                            <h2 className="truncate text-lg font-semibold">
                                {selectedNotebook.name || selectedNotebook.title}
                            </h2>
                            <p className={`text-xs ${styles.secondaryText}`}>
                                {notes.length} {notes.length === 1 ? "note" : "notes"}
                            </p>
                        </div>
                    </div>
                )}
                <label className={`relative block w-full min-w-0 ${selectedNotebook ? "" : "sm:max-w-sm"}`}>
                    <span className="sr-only">
                        Search {selectedNotebook ? "notes" : "notebooks"}
                    </span>
                    <Search
                        className={`pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 ${styles.secondaryText}`}
                        aria-hidden="true"
                    />
                    <input
                        type="search"
                        value={searchQuery}
                        onChange={(event) => setSearchQuery(event.target.value)}
                        placeholder={`Search ${selectedNotebook ? "notes" : "notebooks"}`}
                        className={`min-h-11 w-full rounded-lg border py-2 pl-10 pr-3 text-sm ${styles.input}`}
                    />
                </label>
                {!selectedNotebook && headerAction}
            </div>

            {selectedNotebook ? (
                filteredNotes.length ? (
                    <ul className={`overflow-hidden rounded-xl border ${styles.border} ${styles.secondaryBg}`}>
                        {filteredNotes.map((note, index) => (
                            <li
                                key={note.id}
                                className={index > 0 ? `border-t ${styles.border}` : ""}
                            >
                                <button
                                    type="button"
                                    disabled={!note.hasContent}
                                    onClick={() => onSelectNote?.(note)}
                                    aria-label={
                                        note.hasContent
                                            ? `Practice ${note.title}`
                                            : `${note.title} is unavailable because it has no usable content`
                                    }
                                    className={`group flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-blue-500 disabled:cursor-not-allowed disabled:opacity-60 ${styles.secondaryBgHover}`}
                                >
                                    <span className="min-w-0">
                                        <span className="block truncate text-sm font-medium">
                                            {note.title || "Untitled note"}
                                        </span>
                                        <span className={`mt-0.5 block text-xs ${note.hasContent ? styles.secondaryText : styles.studyDanger}`}>
                                            {note.hasContent
                                                ? `Updated ${formatEditedDate(note.updatedAt)}`
                                                : "No usable content"}
                                        </span>
                                    </span>
                                    {note.hasContent && (
                                        <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                                    )}
                                </button>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className={`rounded-xl border border-dashed p-5 text-sm ${styles.border} ${styles.secondaryText}`}>
                        {query ? `No notes match “${searchQuery.trim()}”.` : emptyMessage}
                    </p>
                )
            ) : filteredNotebooks.length ? (
                <ul className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
                    {filteredNotebooks.map((notebook) => (
                        <li key={notebook.id}>
                            <button
                                type="button"
                                onClick={() => onSelectNotebook?.(notebook)}
                                aria-label={`Choose ${notebook.name || notebook.title} and select a note`}
                                className={`group flex min-h-40 w-full flex-col justify-between rounded-xl border p-4 text-left transition ${styles.secondaryBgHover} ${styles.border} ${styles.secondaryBg} ${styles.studyFocusRing}`}
                            >
                                <span className="flex flex-col items-start gap-3">
                                    <span className="text-xs">
                                        {notebook.noteCount || 0} {(notebook.noteCount || 0) === 1 ? "note" : "notes"}
                                    </span>
                                    <span className="block break-words text-base font-semibold sm:text-lg">
                                        {notebook.name || notebook.title}
                                    </span>
                                </span>
                                <span className={`mt-5 inline-flex w-full items-center gap-2 text-xs ${styles.secondaryText}`}>
                                    {formatEditedDate(notebook.lastEditedAt)}
                                    <ArrowRight className="ml-auto h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
                                </span>
                            </button>
                        </li>
                    ))}
                </ul>
            ) : (
                <p className={`rounded-xl border border-dashed p-5 text-sm ${styles.border} ${styles.secondaryText}`}>
                    {query ? `No notebooks match “${searchQuery.trim()}”.` : emptyMessage}
                </p>
            )}
        </section>
    );
}
