import { useDashboard } from "../../features/dashboard/useDashboard";
import Styling from "../../components/theme/Styling";
import { Link } from "react-router-dom";
import {
    Flame,
    BadgePlus,
    CalendarDays,
    Clock3,
    Ellipsis,
    Pencil,
    Trash2,
    TrendingUp,
    SquareArrowUpRightExit
} from "lucide-react";
import NotebookModal from "../../components/utils/notes/NotebookModal";
import { formatStudyDuration } from "../../features/dashboard/dashboardHelpers";

const NOTEBOOK_GRID_CLASSES = "grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3";

function NotebookCard({ notebook, index, styles, menuOpen, onToggleMenu, onEdit, onDelete }) {
    const accent = styles.notebookAccentTones[index % styles.notebookAccentTones.length];
    return (
        <article className={`group relative ${menuOpen ? "z-20" : "z-0"}`}>
            <Link
                to={`/notes?notebookId=${encodeURIComponent(notebook.id)}`}
                className={`relative flex min-h-28 items-start gap-3 overflow-hidden rounded-lg border p-6 pl-5 pr-12 transition ${styles.border} ${styles.secondaryBg} ${styles.secondaryBgHover} ${styles.studyFocusRing}`}
            >
                <span aria-hidden="true" className={`absolute inset-y-3 left-0 w-1 rounded-r ${accent.line}`} />
                <span className="min-w-0 flex-1">
                    <span className="block truncate text-base text-wrap font-semibold">{notebook.title}</span>
                    <span className={`mt-1 block text-sm ${styles.secondaryText}`}>
                        {notebook.noteCount} {notebook.noteCount === 1 ? "note" : "notes"}
                    </span>
                </span>
            </Link>
            <button type="button" aria-label={`Actions for ${notebook.title}`} aria-expanded={menuOpen} className={`absolute bottom-2 right-2 z-10 rounded-full p-1.5 transition ${styles.headerNavText} ${styles.secondaryBgHover} ${styles.studyFocusRing}`} onClick={onToggleMenu}>
                <Ellipsis className="h-4 w-4" />
            </button>
            {menuOpen && (
                <div role="menu" className={`absolute bottom-10 right-0 z-30 w-36 overflow-hidden rounded-lg border ${styles.border} ${styles.secondaryBg} ${styles.shadow}`}>
                    <button type="button" role="menuitem" onClick={onEdit} className={`flex w-full items-center gap-2 border-b px-4 py-2 text-left text-sm ${styles.border} ${styles.secondaryBgHover}`}>
                        <Pencil size={14} aria-hidden="true" />
                        Edit
                    </button>
                    <button type="button" role="menuitem" onClick={onDelete} className={`flex w-full items-center gap-2 px-4 py-2 text-left text-sm ${styles.secondaryBgHover}`}>
                        <Trash2 size={14} aria-hidden="true" />
                        Delete
                    </button>
                </div>
            )}
        </article>
    );
}

function NotebookGridSkeleton({ styles, notebookCount }) {
    const placeholders = Array.from({ length: Math.max(3, notebookCount) }, (_, index) => index);
    const shimmer = "motion-safe:animate-pulse rounded bg-current/10";
    return (
        <div role="status" aria-busy="true" aria-label="Loading subjects" className={NOTEBOOK_GRID_CLASSES}>
            {placeholders.map((index) => (
                <div key={index} aria-hidden="true" className={`flex min-h-24 items-center gap-3 rounded-lg border p-4 ${styles.border} ${styles.secondaryBg}`}>
                    <span className={`${shimmer} h-5 w-5 shrink-0`} />
                    <span className="flex-1 space-y-2">
                        <span className={`${shimmer} block h-4 w-36`} />
                        <span className={`${shimmer} block h-3 w-16`} />
                    </span>
                </div>
            ))}
        </div>
    );
}

function StudySummarySkeleton({ styles }) {
    const shimmer = "motion-safe:animate-pulse rounded bg-current/10";
    return (
        <div role="status" aria-busy="true" aria-label="Loading study summary" className={`grid grid-cols-2 border-y ${styles.border} sm:grid-cols-4`}>
            {["Current streak", "Study time today", "Study time this week", "Best streak"].map((label) => (
                <div key={label} className="space-y-3 px-4 py-4">
                    <span className="sr-only">{label}</span>
                    <span className={`${shimmer} block h-3 w-24`} aria-hidden="true" />
                    <span className={`${shimmer} block h-7 w-20`} aria-hidden="true" />
                </div>
            ))}
        </div>
    );
}

function StudySummaryMetric({ styles, label, value, description, Icon, highlighted = false, className = "" }) {
    return (
        <div className={`min-w-0 px-4 py-4 ${className}`}>
            <div className="flex items-center gap-2">
                <Icon className={`h-4 w-4 shrink-0 ${highlighted ? styles.orangeText : styles.blueText}`} aria-hidden="true" />
                <p className={`text-sm font-medium ${styles.secondaryText}`}>{label}</p>
            </div>
            <p className="mt-2 text-xl font-bold leading-tight sm:text-2xl">{value}</p>
            <p className={`mt-1 text-[13px] leading-5 ${styles.secondaryText}`}>{description}</p>
        </div>
    );
}

export default function DashboardPage() {
    const styles = Styling();
    const { activity, activityError, activityLoading, busy, createNotebook, deleteNotebook, editNotebook, error, greetingName, loadError, loading, modal, openMenuId, retryActivity, setError, setModal, setOpenMenuId, setReloadToken, visibleNotebooks } = useDashboard();
    return (
        <div className={`mx-auto w-full max-w-7xl space-y-6  pt-6  ${styles.primaryText} ${styles.themeTransition}`}>
            <header className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className={`font-serif text-3xl font-semibold leading-tight sm:text-4xl ${styles.primaryText}`}>
                        Hello, {greetingName}
                    </h1>
                    <p className={`${styles.pageSubheadText} italic`}>
                        “Monitor. Analyze. Improve. Success starts with the right insights.”
                    </p>
                </div>

            </header>

            <section aria-label="Your study summary" className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <h2 className="text-lg font-semibold">Your activity</h2>
                    <Link to="/progress">
                        <SquareArrowUpRightExit  className={`${styles.primaryText} w-4 h-4 hover:text-blue-600`} />
                    </Link>
                </div>
                {activityLoading ? (
                    <StudySummarySkeleton styles={styles} />
                ) : activityError ? (
                    <div role="alert" className={`flex flex-wrap items-center gap-3 border-y py-4 text-sm ${styles.border}`}>
                        <span>Study summary could not be loaded: {activityError}</span>
                        <button type="button" onClick={retryActivity} className={`underline ${styles.headerNavText}`}>Retry</button>
                    </div>
                ) : (
                    <div className={`grid grid-cols-2 border-y ${styles.border} sm:grid-cols-4`}>
                        <StudySummaryMetric
                            styles={styles}
                            label="Current streak"
                            value={`${activity.streak} ${activity.streak === 1 ? "day" : "days"}`}
                            description={activity.todayActivityCount ? "You studied today" : "Study today to keep it going"}
                            Icon={Flame}
                            highlighted
                            className={`border-r border-b ${styles.border} sm:border-b-0`}
                        />
                        <StudySummaryMetric
                            styles={styles}
                            label="Study time today"
                            value={formatStudyDuration(activity.studySecondsToday)}
                            description="Actual study time; breaks excluded"
                            Icon={Clock3}
                            className={`border-b ${styles.border} sm:border-b-0 sm:border-r`}
                        />
                        <StudySummaryMetric
                            styles={styles}
                            label="Study time this week"
                            value={formatStudyDuration(activity.studySecondsThisWeek)}
                            description="Actual study time; breaks excluded"
                            Icon={CalendarDays}
                            className={`border-r ${styles.border}`}
                        />
                        <StudySummaryMetric
                            styles={styles}
                            label="Best streak"
                            value={`${activity.longestStreak} ${activity.longestStreak === 1 ? "day" : "days"}`}
                            description="Your personal best"
                            Icon={TrendingUp}
                        />
                    </div>
                )}
            </section>

            <section aria-labelledby="notebooks-heading">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <h2 id="notebooks-heading" className="text-lg font-semibold">Your subjects</h2>
                <button
                    type="button"
                    disabled={busy}
                    onClick={() => { setError(""); setModal({ mode: "create" }); }}
                    className={`inline-flex items-center gap-1 rounded-lg px-4 py-2 text-sm font-semibold ${styles.buttonPrimary}`}
                >
                    <BadgePlus className="h-4 w-4" aria-hidden="true" />
                    Create Subject
                </button>
                </div>
                {error && !loadError && (
                    <p role="alert" className="mb-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-600">
                        {error}
                    </p>
                )}
                {loading ? (
                    <NotebookGridSkeleton styles={styles} notebookCount={visibleNotebooks.length} />
                ) : loadError ? (
                    <div role="alert" className={`rounded-lg border px-5 py-8 text-center ${styles.border}`}>
                        <p className={`text-sm ${styles.secondaryText}`}>Subjects could not be loaded: {loadError}</p>
                        <button
                            type="button"
                            onClick={() => setReloadToken((token) => token + 1)}
                            className={`mt-3 rounded-lg px-4 py-2 text-sm ${styles.buttonBlue}`}
                        >
                            Try again
                        </button>
                    </div>
                ) : (
                    <div>
                        {visibleNotebooks.length ? (
                            <div className={NOTEBOOK_GRID_CLASSES}>
                                {visibleNotebooks.map((notebook, index) => (
                                    <NotebookCard
                                        key={notebook.id}
                                        notebook={notebook}
                                        index={index}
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
                            </div>
                        ) : (
                            <div className={`flex min-h-[250px] w-full items-center justify-center gap-3 rounded-xl border border-dashed px-4 py-3 text-center ${styles.border} ${styles.secondaryBg}`}>
                            <div className="min-w-0">
                                <h2 className="text-base font-semibold sm:text-lg">No subjects found</h2>
                                <p className={`mt-2 max-w-md text-sm ${styles.secondaryText}`}>
                                    Create a subject to start organizing your notes and tracking your study progress. You can create multiple subjects for different topics or courses.
                                </p>
                                <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => { setError(""); setModal({ mode: "create" }); }}
                                    className={`inline-flex mt-6 items-center gap-1 rounded-lg px-4 py-2 text-sm font-semibold ${styles.buttonPrimary}`}
                                >
                                    <BadgePlus className="h-4 w-4" aria-hidden="true" />
                                    Create Subject
                                </button>
                            </div>
                        </div>
                        )}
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

