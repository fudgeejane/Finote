function SkeletonLine({ className = "" }) {
    return <span aria-hidden="true" className={`block motion-safe:animate-pulse rounded bg-current/10 ${className}`} />;
}

function SearchSkeleton({ styles, fullWidth = false }) {
    return (
        <div aria-hidden="true" className={`flex min-h-11 w-full items-center gap-3 rounded-lg border px-3 ${fullWidth ? "" : "sm:max-w-sm"} ${styles.border} ${styles.secondaryBg}`}>
            <SkeletonLine className="h-4 w-4 rounded-full" />
            <SkeletonLine className="h-3 w-32" />
        </div>
    );
}

function HistorySkeleton({ styles }) {
    return (
        <div aria-hidden="true" className={`flex min-h-11 w-24 items-center justify-center gap-2 rounded-lg border px-3 ${styles.border} ${styles.secondaryBg}`}>
            <SkeletonLine className="h-4 w-4 rounded-full" />
            <SkeletonLine className="h-3 w-10" />
        </div>
    );
}

function BackAndHistorySkeleton({ styles }) {
    return (
        <div aria-hidden="true" className={`flex items-center justify-between gap-2 border-b pb-4 ${styles.border}`}>
            <SkeletonLine className="h-10 w-20 rounded-lg" />
            <HistorySkeleton styles={styles} />
        </div>
    );
}

function NotebookCards({ styles }) {
    return (
        <ul aria-hidden="true" className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
            {Array.from({ length: 3 }, (_, index) => (
                <li key={index} className={`flex min-h-40 flex-col justify-between rounded-xl border p-4 ${styles.border} ${styles.secondaryBg}`}>
                    <div>
                        <div>
                            <SkeletonLine className="h-3 w-16" />
                            <SkeletonLine className="mt-4 h-5 w-3/4" />
                        </div>
                    </div>
                    <div className="mt-5 flex items-center justify-between gap-3">
                        <SkeletonLine className="h-3 w-28" />
                        <SkeletonLine className="h-4 w-4 rounded-full" />
                    </div>
                </li>
            ))}
        </ul>
    );
}

function MaterialCards({ styles }) {
    return (
        <ul aria-hidden="true" className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3">
            {Array.from({ length: 3 }, (_, index) => (
                <li key={index} className={`min-h-[150px] rounded-xl border p-4 ${styles.border} ${styles.secondaryBg}`}>
                    <SkeletonLine className="h-3 w-24" />
                    <SkeletonLine className="mt-4 h-5 w-3/4" />
                    <SkeletonLine className="mt-3 h-3 w-1/2" />
                    <SkeletonLine className="mt-7 h-6 w-20 rounded-full" />
                </li>
            ))}
        </ul>
    );
}

function NoteList({ styles }) {
    return (
        <div aria-hidden="true" className={`overflow-hidden rounded-xl border ${styles.border} ${styles.secondaryBg}`}>
            {Array.from({ length: 5 }, (_, index) => (
                <div key={index} className={`flex min-h-14 items-center justify-between gap-3 px-4 py-3 ${index > 0 ? `border-t ${styles.border}` : ""}`}>
                    <div className="min-w-0 flex-1">
                        <SkeletonLine className="h-3.5 w-3/4" />
                        <SkeletonLine className="mt-2 h-2.5 w-1/3" />
                    </div>
                    <SkeletonLine className="h-4 w-4 rounded-full" />
                </div>
            ))}
        </div>
    );
}

function WorkspacePanel({ styles }) {
    return (
        <div aria-hidden="true" className="space-y-4">
            <SkeletonLine className="h-4 w-1/3" />
            <SkeletonLine className="h-3 w-2/3" />
            <div className={`rounded-xl border p-4 ${styles.border} ${styles.secondaryBg}`}>
                <SkeletonLine className="h-3 w-24" />
                <SkeletonLine className="mt-4 h-8 w-full" />
                <SkeletonLine className="mt-3 h-3 w-1/2" />
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
                {Array.from({ length: 4 }, (_, index) => (
                    <SkeletonLine key={index} className="h-16 w-full rounded-xl" />
                ))}
            </div>
        </div>
    );
}

export default function StudyToolLoadingSkeleton({ styles, tool, view = "notebooks", notebookControls = null }) {
    const label = `Loading ${tool}`;

    return (
        <div role="status" aria-busy="true" aria-label={label} className="space-y-4">
            <span className="sr-only">{label}...</span>
            {(view === "notebooks" || view === "notebookCards") && (
                <>
                    {view === "notebooks" && (notebookControls || (
                        <div aria-hidden="true" className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <SearchSkeleton styles={styles} />
                            <HistorySkeleton styles={styles} />
                        </div>
                    ))}
                    <NotebookCards styles={styles} />
                </>
            )}

            {view === "materials" && <MaterialCards styles={styles} />}

            {view === "notes" && (
                <div className="grid items-start gap-2.5 lg:grid-cols-[minmax(320px,0.48fr)_minmax(0,1fr)]">
                    <aside className={`space-y-4 rounded-xl border p-6 ${styles.border} ${styles.secondaryBg}`}>
                        <div aria-hidden="true" className="space-y-4">
                            <BackAndHistorySkeleton styles={styles} />
                            <SkeletonLine className="h-5 w-2/3" />
                        </div>
                        <SearchSkeleton styles={styles} fullWidth />
                        <NoteList styles={styles} />
                    </aside>
                    <main aria-hidden="true" className={`flex min-h-80 items-center justify-center rounded-2xl border border-dashed p-6 ${styles.border} ${styles.secondaryBg}`}>
                        <SkeletonLine className="h-4 w-2/3" />
                    </main>
                </div>
            )}

            {view === "workspace" && (
                <div className="grid items-start gap-2.5 lg:grid-cols-[minmax(280px,0.42fr)_minmax(0,1fr)]">
                    <aside className={`space-y-4 rounded-xl border p-6 ${styles.border} ${styles.secondaryBg}`}>
                        <BackAndHistorySkeleton styles={styles} />
                        <WorkspacePanel styles={styles} />
                    </aside>
                    <main aria-hidden="true" className="space-y-4">
                        <div className={`min-h-80 rounded-2xl border p-6 ${styles.border} ${styles.secondaryBg}`}>
                            <SkeletonLine className="h-5 w-1/3" />
                            <SkeletonLine className="mt-4 h-4 w-2/3" />
                            <div className="mt-8 grid gap-3 sm:grid-cols-2">
                                {Array.from({ length: 6 }, (_, index) => (
                                    <SkeletonLine key={index} className="h-20 w-full rounded-xl" />
                                ))}
                            </div>
                        </div>
                    </main>
                </div>
            )}
        </div>
    );
}
