import { useDashboard } from "../../features/dashboard/useDashboard";
import Styling from "../../components/theme/Styling";
import { Link } from "react-router-dom";
import {
    Flame,
    BadgePlus,
    Ellipsis,
    Pencil,
    Trash2,
} from "lucide-react";
import NotebookModal from "../../components/utils/notes/NotebookModal";

const NOTEBOOK_GRID_CLASSES = "grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4";

function NotebookCard({ notebook, styles, menuOpen, onToggleMenu, onEdit, onDelete }) {
    return (
        <article className={`group relative rounded-lg transition border ${styles.border} ${menuOpen ? "z-20" : "z-0"}`}>
            <Link to={`/notes?notebookId=${encodeURIComponent(notebook.id)}`} className={`block overflow-hidden rounded-lg transition ${styles.secondaryBg} ${styles.secondaryBgHover}`}>
                <div className="flex h-28 flex-col justify-between p-4">
                    <span className={`text-[13px] font-bold uppercase tracking-[0.14em] ${styles.blueText}`}>Notebook</span>
                    <span className={`truncate font-serif text-xl font-semibold ${styles.primaryText}`}>{notebook.title}</span>
                </div>
                <div className="flex items-center justify-between gap-2 px-4 py-4">
                    <p className={`truncate text-[13px] ${styles.secondaryText}`}>{notebook.noteCount} {notebook.noteCount === 1 ? "note" : "notes"}</p>
                </div>
            </Link>
            <div className="absolute bottom-1.5 right-4 z-30">
                <button type="button" aria-label={`Actions for ${notebook.title}`} aria-expanded={menuOpen} className={`rounded-full p-1.5 transition ${styles.headerNavText} ${styles.secondaryBgHover}`} onClick={(event) => { event.preventDefault(); event.stopPropagation(); onToggleMenu(); }}>
                    <Ellipsis className="h-4 w-4" />
                </button>
                {menuOpen && (
                    <div role="menu" className={`absolute right-0 top-full z-30 mt-1 w-36 overflow-hidden rounded-lg border ${styles.border} ${styles.secondaryBg} ${styles.shadow}`}>
                        <button 
                            type="button" 
                            role="menuitem" 
                            onClick={onEdit} 
                            className={`flex items-center gap-2 w-full px-4 py-2 text-left text-sm cursor-pointer border-b ${styles.border} ${styles.secondaryBgHover}`}
                        >
                            <Pencil size={14} aria-hidden="true" />
                            Edit
                        </button>
                        <button 
                            type="button" 
                            role="menuitem" 
                            onClick={onDelete} 
                            className={`flex items-center gap-2 w-full px-4 py-2 text-left text-sm cursor-pointer ${styles.secondaryBgHover}`}
                        >
                            <Trash2 size={14} aria-hidden="true" />
                            Delete
                        </button>
                    </div>
                )}
            </div>
        </article>
    );
}

function NotebookGridSkeleton({ styles, notebookCount }) {
    const placeholders = Array.from({ length: Math.max(2, notebookCount) }, (_, index) => index);
    const shimmer = "motion-safe:animate-pulse rounded bg-current/10";
    return (
        <div role="status" aria-busy="true" aria-label="Loading notebooks">
            <div aria-hidden="true" className={NOTEBOOK_GRID_CLASSES}>
                {placeholders.map((index) => (
                    <article key={index} className={`group relative rounded-lg border ${styles.border}`}>
                        <div className={`block overflow-hidden rounded-lg ${styles.secondaryBg}`}>
                            <div className="flex h-28 flex-col justify-between p-4">
                                <span className={`${shimmer} h-3 w-16`} />
                                <span className={`${shimmer} h-6 w-3/5`} />
                            </div>
                            <div className="flex items-center justify-between gap-2 px-4 py-4">
                                <span className={`${shimmer} h-4 w-16`} />
                            </div>
                        </div>
                        <span aria-hidden="true" className={`absolute bottom-3 right-4 h-4 w-4 rounded-full ${shimmer}`} />
                    </article>
                ))}
                <div className={`flex min-h-36 flex-col items-center justify-center gap-2.5 rounded-lg border border-dashed p-4 text-center text-sm ${styles.secondaryBg} ${styles.border}`}>
                    <BadgePlus className="h-5 w-5" />
                    <span>Create Notebook</span>
                </div>
            </div>
        </div>
    );
}

function StudyStreakSkeleton({ styles }) {
    const shimmer = "motion-safe:animate-pulse rounded bg-current/10";
    return (
        <div role="status" aria-busy="true" aria-label="Loading study streak" className="flex items-center gap-2.5">
            <Flame className={`h-5 w-5 ${styles.orangeText}`} aria-hidden="true" />
            <span aria-hidden="true" className={`${shimmer} h-4 w-24`} />
        </div>
    );
}

export default function DashboardPage() {
    const styles = Styling();
    const { activity, activityError, activityLoading, busy, createNotebook, deleteNotebook, editNotebook, error, greetingName, loadError, loading, modal, openMenuId, retryActivity, setError, setModal, setOpenMenuId, setReloadToken, visibleNotebooks } = useDashboard();
    return (
        <div className={`mx-auto w-full max-w-6xl space-y-8 ${styles.primaryText} ${styles.themeTransition}`}>
            <header className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className={`font-serif text-3xl font-semibold leading-tight sm:text-4xl ${styles.primaryText}`}>
                        Hello, {greetingName}
                    </h1>
                    <p className={`mt-1 text-sm ${styles.secondaryText}`}>Where would you like to start?</p>
                </div>
                <button
                    type="button"
                    disabled={busy}
                    onClick={() => { setError(""); setModal({ mode: "create" }); }}
                    className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold ${styles.buttonFrost}`}
                >
                    <BadgePlus className="h-4 w-4" aria-hidden="true" />
                    Create Notebook
                </button>
            </header>

            <section className="flex flex-wrap items-center justify-between gap-3" aria-label="Study streak">
                {activityLoading ? (
                    <StudyStreakSkeleton styles={styles} />
                ) : activityError ? (
                    <div className="flex flex-wrap items-center gap-3 text-sm">
                        <span role="alert">Could not load your streak: {activityError}</span>
                        <button type="button" onClick={retryActivity} className={`underline ${styles.headerNavText}`}>Retry</button>
                    </div>
                ) : (
                    <div className="flex items-center gap-2.5">
                        <Flame className={`h-5 w-5 ${styles.orangeText}`} fill={activity?.streak > 0 ? "currentColor" : "none"} aria-hidden="true" />
                        <p className="text-sm font-semibold">{activity?.streak || 0} {activity?.streak === 1 ? "day" : "days"} streak</p>
                    </div>
                )}
                <Link to="/progress" className={`rounded-sm text-sm underline ${styles.headerNavText} ${styles.studyFocusRing}`}>
                    View progress
                </Link>
            </section>

            <section aria-labelledby="notebooks-heading">
                <h2 id="notebooks-heading" className="mb-3 text-lg font-semibold">Notebooks</h2>
                {error && !loadError && (
                    <p role="alert" className="mb-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-600">
                        {error}
                    </p>
                )}
                {loading ? (
                    <NotebookGridSkeleton styles={styles} notebookCount={visibleNotebooks.length} />
                ) : loadError ? (
                    <div role="alert" className={`rounded-lg border px-5 py-8 text-center ${styles.border}`}>
                        <p className={`text-sm ${styles.secondaryText}`}>Notebooks could not be loaded: {loadError}</p>
                        <button
                            type="button"
                            onClick={() => setReloadToken((token) => token + 1)}
                            className={`mt-3 rounded-lg px-4 py-2 text-sm ${styles.buttonBlue}`}
                        >
                            Try again
                        </button>
                    </div>
                ) : (
                    <div className={NOTEBOOK_GRID_CLASSES}>
                        {visibleNotebooks.map((notebook) => (
                            <NotebookCard
                                key={notebook.id}
                                notebook={notebook}
                                styles={styles}
                                menuOpen={openMenuId === notebook.id}
                                onToggleMenu={() => setOpenMenuId((id) => id === notebook.id ? null : notebook.id)}
                                onEdit={() => {
                                    setOpenMenuId(null);
                                    setError("");
                                    setModal({ mode: "edit", notebook });
                                }}
                                onDelete={() => {
                                    setOpenMenuId(null);
                                    setError("");
                                    setModal({ mode: "delete", notebook });
                                }}
                            />
                        ))}
                        <button
                            type="button"
                            disabled={busy}
                            onClick={() => { setError(""); setModal({ mode: "create" }); }}
                            className={`flex min-h-36 flex-col items-center justify-center cursor-pointer 
                                        gap-2.5 rounded-lg border border-dashed p-4 text-center text-sm transition  
                                        disabled:cursor-not-allowed disabled:opacity-50
                                        ${styles.secondaryBg} ${styles.secondaryBgHover} ${styles.border}`}
                        >
                            <BadgePlus className="h-5 w-5" />
                            <span>{visibleNotebooks.length ? "Create Notebook" : "Create your first notebook"}</span>
                            {!visibleNotebooks.length && (
                                <span className={`text-[13px] ${styles.tertiaryText}`}>
                                    Keep your notes organized by subject.
                                </span>
                            )}
                        </button>
                    </div>
                )}
            </section>

            {modal && (
                <NotebookModal
                    key={`${modal.mode}-${modal.notebook?.id ?? "new"}`}
                    mode={modal.mode}
                    notebook={modal.notebook}
                    onClose={() => setModal(null)}
                    onSubmit={modal.mode === "edit" ? editNotebook : createNotebook}
                    onDelete={deleteNotebook}
                    busy={busy}
                />
            )}
        </div>
    );
}

