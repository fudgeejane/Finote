import { useState } from "react";
import { Clock3, Search } from "lucide-react";
import Styling from "../../theme/Styling";
import NotebookSelector from "./NotebookSelector";

function SkeletonLine({ className = "" }) {
    return <span aria-hidden="true" className={`block motion-safe:animate-pulse rounded bg-current/10 ${className}`} />;
}

function FocusControlsSkeleton({ styles }) {
    return (
        <div aria-hidden="true" className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className={`flex min-h-11 w-full items-center gap-3 rounded-lg border px-3 sm:max-w-sm ${styles.border} ${styles.secondaryBg}`}>
                <SkeletonLine className="h-4 w-4 rounded-full" />
                <SkeletonLine className="h-3 w-32" />
            </div>
            <div className={`flex h-11 w-36 items-center justify-center gap-2 rounded-lg border px-3 ${styles.border} ${styles.secondaryBg}`}>
                <SkeletonLine className="h-4 w-4 rounded-full" />
                <SkeletonLine className="h-3 w-20" />
            </div>
        </div>
    );
}

function NotebookGridSkeleton({ styles }) {
    return (
        <div role="status" aria-label="Loading your notebooks">
            <span className="sr-only">Loading your notebooks...</span>
            <div aria-hidden="true" className="mt-3 grid gap-2 sm:grid-cols-2 md:grid-cols-3">
                {[0, 1, 2].map((item) => (
                    <div
                        key={item}
                        className={`flex min-h-40 animate-pulse flex-col justify-between rounded-xl border p-4 ${styles.border} ${styles.secondaryBg}`}
                    >
                        <div className="flex flex-col items-start gap-3">
                            <SkeletonLine className="h-3 w-12" />
                            <SkeletonLine className="h-5 w-3/4" />
                        </div>
                        <div className="mt-5 flex items-center justify-between">
                            <SkeletonLine className="h-3 w-24" />
                            <SkeletonLine className="h-4 w-4 rounded-full" />
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}

export default function FocusSetup({
    notebooks, 
    selectedNotebookId, 
    onSelectNotebook, 
    onConfigureTime, 
    loading, 
    error 
}) {
    const styles = Styling();
    const [searchQuery, setSearchQuery] = useState("");
    const showSkeleton = loading;
    const normalizedSearch = searchQuery.trim().toLocaleLowerCase();
    const filteredNotebooks = notebooks.filter((notebook) =>
        notebook.name.toLocaleLowerCase().includes(normalizedSearch)
    );

    return (
        <div className="focus-session-scroll mx-auto max-h-[calc(100dvh-2rem)] w-full max-w-7xl overflow-x-hidden overflow-y-auto space-y-6 px-1">
            <header className={`mb-6 border-b pb-6 ${styles.border}`}>
                <div>
                    <h1 className={`${styles.pageHeaderText}`}>
                        Focus session
                    </h1>
                    <p className={`${styles.pageSubheadText}`}>
                        Study distraction-free with customizable study and break durations.                    </p>
                </div>
            </header>
            {showSkeleton ? (
                <FocusControlsSkeleton styles={styles} />
            ) : (
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <label className="relative min-w-0 flex-1 sm:max-w-sm">
                        <span className="sr-only">Search notebooks</span>
                        <Search className={`pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 ${styles.secondaryText}`} aria-hidden="true" />
                        <input
                            type="search"
                            value={searchQuery}
                            onChange={(event) => setSearchQuery(event.target.value)}
                            placeholder="Search notebooks"
                            className={`min-h-11 w-full rounded-lg border py-2 pl-10 pr-3 text-sm ${styles.input}`}
                        />
                    </label>
                    <button
                        type="button"
                        onClick={onConfigureTime}
                        className={`inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-sm ${styles.buttonFrost} ${styles.border}`}
                    >
                        <Clock3 className="h-4 w-4" aria-hidden="true" />
                        <span>Configure time</span>
                    </button>
                </div>
            )}
            {showSkeleton && <NotebookGridSkeleton styles={styles} />}
            {!showSkeleton && error &&
                <p
                    role="alert" 
                    className={`rounded-lg border p-3 text-sm ${styles.studyDanger}`}
                >
                    {error}
                </p>
            }
            {!showSkeleton && !error && (
                filteredNotebooks.length ? (
                    <NotebookSelector
                        notebooks={filteredNotebooks}
                        selectedNotebookId={selectedNotebookId}
                        onSelect={onSelectNotebook}
                        disabled={loading}
                    />
                ) : notebooks.length ? (
                    <div className={`rounded-xl border border-dashed px-4 py-8 text-center text-sm ${styles.border} ${styles.secondaryText}`}>
                        No notebooks match: {searchQuery.trim()}.
                    </div>
                ) : (
                    <NotebookSelector
                        notebooks={[]}
                        selectedNotebookId={selectedNotebookId}
                        onSelect={onSelectNotebook}
                        disabled={loading}
                    />
                )
            )}
        </div>
    );
}
