import { useMemo, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Play } from "lucide-react";

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];
const TOOLS = ["Flashcards", "Mock Exams", "Recall Rush", "Matching Type"];
const HEAT_CLASSES = [
    "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200",
    "bg-emerald-100 text-emerald-950 dark:bg-emerald-950 dark:text-emerald-100",
    "bg-emerald-300 text-emerald-950 dark:bg-emerald-800 dark:text-emerald-50",
    "bg-emerald-500 text-white dark:bg-emerald-600 dark:text-white",
    "bg-emerald-700 text-white dark:bg-emerald-400 dark:text-emerald-950",
];

function getHeatLevel(count) { return count <= 0 ? 0 : count === 1 ? 1 : count === 2 ? 2 : count === 3 ? 3 : 4; }
const dateKey = (date) => { const parts = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date); return `${parts.find((p) => p.type === "year").value}-${parts.find((p) => p.type === "month").value}-${parts.find((p) => p.type === "day").value}`; };
const monthKey = (date) => dateKey(date).slice(0, 7);
const monthDate = (month, day = 1) => new Date(`${month}-${String(day).padStart(2, "0")}T12:00:00`);
const shiftMonth = (month, offset) => { const [year, value] = month.split("-").map(Number); return new Date(year, value - 1 + offset, 1); };
const monthLabel = (month) => new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }).format(monthDate(month));
const fullDate = (key) => new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" }).format(monthDate(key.slice(0, 7), Number(key.slice(8))));

export default function ActivityHeatMap({
    sessions = [], selectedSubject = "all", includeFailedAttempts = true, loading = false, error = "", onRetry,
    startSessionHref = "/recall-rush", onStartSession, getSessionHref,
}) {
    const today = dateKey(new Date());
    const currentMonth = monthKey(new Date());
    const [month, setMonth] = useState(currentMonth);
    const [selected, setSelected] = useState(`${month}-01`);
    const cellRefs = useRef({});
    const filtered = useMemo(() => sessions.filter((session) => (selectedSubject === "all" || session.subject === selectedSubject) && (includeFailedAttempts || session.status === "Completed")), [sessions, selectedSubject, includeFailedAttempts]);
    const byDay = useMemo(() => filtered.reduce((map, session) => { const key = dateKey(new Date(session.finishedAt)); map.set(key, [...(map.get(key) || []), session]); return map; }, new Map()), [filtered]);
    const cells = useMemo(() => { const first = monthDate(month); const offset = (first.getDay() + 6) % 7; const total = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate(); return [...Array.from({ length: offset }, () => null), ...Array.from({ length: total }, (_, index) => `${month}-${String(index + 1).padStart(2, "0")}`)]; }, [month]);
    const monthSessions = filtered.filter((session) => monthKey(new Date(session.finishedAt)) === month);
    const selectedSessions = byDay.get(selected) || [];
    const moveTo = (key, delta) => { const index = cells.indexOf(key); let next = index + delta; while (next >= 0 && next < cells.length && !cells[next]) next += delta > 0 ? 1 : -1; if (cells[next]) { setSelected(cells[next]); requestAnimationFrame(() => cellRefs.current[cells[next]]?.focus()); } };
    const changeMonth = (offset) => { const next = monthKey(shiftMonth(month, offset)); setMonth(next); setSelected(`${next}-01`); };
    const selectDay = (key) => { setSelected(key); };
    const handleKeyDown = (event, key) => { const moves = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }; if (moves[event.key]) { event.preventDefault(); moveTo(key, moves[event.key]); } else if (event.key === "Home") { event.preventDefault(); moveTo(key, -cells.indexOf(key)); } else if (event.key === "End") { event.preventDefault(); moveTo(key, cells.length - 1 - cells.indexOf(key)); } };

    if (loading) return <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950/40" aria-busy="true" aria-label="Loading study activity"><div className="h-6 w-40 animate-pulse rounded bg-slate-200 motion-reduce:animate-none dark:bg-slate-800" /><div className="mt-4 grid grid-cols-7 gap-1.5">{Array.from({ length: 35 }, (_, index) => <span key={index} className="aspect-square animate-pulse rounded-md bg-slate-200 motion-reduce:animate-none dark:bg-slate-800" />)}</div></section>;
    if (error) return <section className="rounded-2xl border border-red-300 bg-red-50 p-4 text-red-900 dark:border-red-900 dark:bg-red-950/30 dark:text-red-100" role="alert"><p className="font-semibold">Study activity could not load.</p><p className="mt-1 text-sm opacity-80">{error}</p>{onRetry && <button type="button" onClick={onRetry} className="mt-3 rounded-lg bg-red-700 px-3 py-2 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400">Retry</button>}</section>;

    return <section className="rounded-2xl border border-slate-200 bg-white p-4 text-slate-900 shadow-sm dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-100" aria-labelledby="activity-heatmap-title">
        <header className="flex items-center justify-between gap-2"><h2 id="activity-heatmap-title" className="text-base font-bold">Study activity</h2><div className="flex items-center gap-1"><button type="button" aria-label="Previous month" onClick={() => changeMonth(-1)} className="rounded-lg p-1.5 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 dark:hover:bg-slate-800"><ChevronLeft className="h-4 w-4" /></button><p className="min-w-28 text-center text-sm font-semibold" aria-live="polite">{monthLabel(month)}</p><button type="button" aria-label="Next month" disabled={month >= currentMonth} onClick={() => changeMonth(1)} className="rounded-lg p-1.5 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 disabled:cursor-not-allowed disabled:opacity-30 dark:hover:bg-slate-800"><ChevronRight className="h-4 w-4" /></button></div></header>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{monthSessions.length} sessions · {new Set(monthSessions.map((s) => dateKey(new Date(s.finishedAt)))).size} days studied</p>
        {monthSessions.length === 0 && <p className="mt-3 rounded-lg bg-slate-100 p-2.5 text-sm text-slate-600 dark:bg-slate-900 dark:text-slate-400">No study activity this month yet.</p>}
        <div className="mt-4 grid grid-cols-7 gap-1.5" role="grid" aria-label={`${monthLabel(month)} study activity`}><div className="contents">{WEEKDAYS.map((day, index) => <span key={`${day}-${index}`} className="text-center text-xs font-semibold text-slate-500 dark:text-slate-400">{day}</span>)}{cells.map((key, index) => key ? <button key={key} ref={(node) => { cellRefs.current[key] = node; }} type="button" role="gridcell" aria-pressed={selected === key} aria-label={`${fullDate(key)}, ${(byDay.get(key) || []).length} ${(byDay.get(key) || []).length === 1 ? "session" : "sessions"}`} title={`${new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(monthDate(key.slice(0, 7), Number(key.slice(8))))} · ${(byDay.get(key) || []).length} sessions`} onClick={() => selectDay(key)} onKeyDown={(event) => handleKeyDown(event, key)} tabIndex={selected === key ? 0 : -1} className={`aspect-square min-w-0 rounded-md border border-transparent p-0.5 text-xs font-bold transition-colors motion-reduce:transition-none focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:focus-visible:ring-blue-300 ${HEAT_CLASSES[getHeatLevel((byDay.get(key) || []).length)]} ${today === key ? "ring-1 ring-blue-500/80 ring-offset-1 ring-offset-white dark:ring-blue-300 dark:ring-offset-slate-950" : ""} ${selected === key ? "ring-2 ring-blue-600 dark:ring-blue-300" : ""}`}>{(byDay.get(key) || []).length || Number(key.slice(8))}</button> : <span key={`pad-${index}`} aria-hidden="true" />)}</div></div>
        <div className="mt-3 flex items-center justify-end gap-1 text-xs text-slate-500 dark:text-slate-400" aria-label="Activity intensity legend"><span>Less</span>{HEAT_CLASSES.map((classes, index) => <span key={index} className={`h-3.5 w-3.5 rounded-sm ${classes.split(" ").slice(0, 2).join(" ")}`} aria-hidden="true" />)}<span>More</span></div>
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900/60"><div className="flex items-start justify-between gap-2"><div><p className="text-sm font-bold">{fullDate(selected)}</p><p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{selectedSessions.length} {selectedSessions.length === 1 ? "study session" : "study sessions"}</p></div><CalendarDays className="h-4 w-4 text-slate-500" aria-hidden="true" /></div>{selectedSessions.length ? <div className="mt-3 flex flex-wrap gap-1.5">{TOOLS.filter((tool) => selectedSessions.some((session) => session.tool === tool)).map((tool) => { const toolSessions = selectedSessions.filter((session) => session.tool === tool); const href = getSessionHref ? getSessionHref(toolSessions[0]) : `#session-${toolSessions[0].id}`; return <a key={tool} href={href} className="rounded-full border border-slate-300 px-2 py-1 text-xs font-medium hover:border-blue-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 dark:border-slate-700">{tool} ×{toolSessions.length}</a>; })}</div> : <><p className="mt-2 text-xs text-slate-600 dark:text-slate-400">No sessions this day.</p>{onStartSession ? <button type="button" onClick={onStartSession} className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"><Play className="h-3.5 w-3.5" />Start a session</button> : <a href={startSessionHref} className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"><Play className="h-3.5 w-3.5" />Start a session</a>}</>}</div>
    </section>;
}
