import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Link } from "react-router-dom";
import {
    BookOpen,
    BrainCircuit,
    CalendarDays,
    ChevronLeft,
    ChevronRight,
    ClipboardCheck,
    Puzzle,
} from "lucide-react";
import Styling from "../../theme/Styling";

type Tool = "Flashcards" | "Mock Exams" | "Recall Rush" | "Matching Type";

type StudySession = {
    id: string;
    tool: Tool;
    subject: string;
    finishedAt: string;
    status: "Completed" | "Abandoned";
    href?: string | null;
};

type ActivityDay = {
    date: string;
    total: number;
    counts: {
        flashcards: number;
        mockExams: number;
        recallRush: number;
        matchingType: number;
    };
};

type Props = {
    sessions: StudySession[];
    selectedSubject?: string;
    includeFailedAttempts?: boolean;
    activityByDay?: ActivityDay[];
    year?: string;
    onYearChange?: (year: string) => void;
    loading?: boolean;
    error?: string;
    onRetry: () => void;
};

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];
const TOOLS: Tool[] = ["Flashcards", "Mock Exams", "Recall Rush", "Matching Type"];
const TOOL_ICONS = {
    Flashcards: BookOpen,
    "Mock Exams": ClipboardCheck,
    "Recall Rush": BrainCircuit,
    "Matching Type": Puzzle,
};
const TOOL_KEYS: Record<Tool, keyof ActivityDay["counts"]> = {
    Flashcards: "flashcards",
    "Mock Exams": "mockExams",
    "Recall Rush": "recallRush",
    "Matching Type": "matchingType",
};
const HEAT_CLASSES = [
    "bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100",
    "bg-emerald-200 text-emerald-950 dark:bg-emerald-900 dark:text-emerald-100",
    "bg-emerald-300 text-emerald-950 dark:bg-emerald-700 dark:text-white",
    "bg-emerald-500 text-white dark:bg-emerald-500 dark:text-white",
    "bg-emerald-700 text-white dark:bg-emerald-300 dark:text-emerald-950",
];

export function getHeatLevel(count: number) {
    if (!Number.isFinite(count) || count < 1) return 0;
    return count === 1 ? 1 : count === 2 ? 2 : count === 3 ? 3 : 4;
}

const dateKey = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
        date.getDate(),
    ).padStart(2, "0")}`;

const monthDate = (month: string, day = 1) =>
    new Date(`${month}-${String(day).padStart(2, "0")}T12:00:00`);

const fullDate = (key: string) =>
    new Intl.DateTimeFormat(undefined, {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric",
    }).format(monthDate(key.slice(0, 7), Number(key.slice(8))));

const monthLabel = (month: string) =>
    new Intl.DateTimeFormat(undefined, {
        month: "long",
        year: "numeric",
    }).format(monthDate(month));

export default function ActivityHeatMap({
    sessions,
    selectedSubject = "all",
    includeFailedAttempts = true,
    activityByDay = [],
    year: controlledYear,
    onYearChange,
    loading = false,
    error = "",
    onRetry,
}: Props) {
    const styles = Styling();
    const currentDate = new Date();
    const currentYear = String(currentDate.getFullYear());
    const [yearState, setYearState] = useState(currentYear);
    const year = controlledYear || yearState;
    const [monthIndex, setMonthIndex] = useState(currentDate.getMonth());
    const month = `${year}-${String(monthIndex + 1).padStart(2, "0")}`;
    const today = dateKey(currentDate);
    const [selected, setSelected] = useState(() =>
        today.startsWith(year) ? today : `${month}-01`,
    );
    const cellRefs = useRef<Record<string, HTMLButtonElement | null>>({});

    const filteredSessions = useMemo(
        () =>
            sessions.filter(
                (session) =>
                    (selectedSubject === "all" || session.subject === selectedSubject) &&
                    (includeFailedAttempts || session.status === "Completed"),
            ),
        [sessions, selectedSubject, includeFailedAttempts],
    );
    const byDay = useMemo(
        () =>
            filteredSessions.reduce((sessionsByDate, session) => {
                const key = dateKey(new Date(session.finishedAt));
                sessionsByDate.set(key, [
                    ...(sessionsByDate.get(key) || []),
                    session,
                ]);
                return sessionsByDate;
            }, new Map<string, StudySession[]>()),
        [filteredSessions],
    );
    const daily = useMemo(
        () => new Map(activityByDay.map((day) => [day.date, day])),
        [activityByDay],
    );
    const first = monthDate(month);
    const offset = (first.getDay() + 6) % 7;
    const daysInMonth = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    const dates = Array.from({ length: daysInMonth }, (_, index) =>
        dateKey(new Date(first.getFullYear(), first.getMonth(), index + 1)),
    );
    const cells: Array<string | null> = [
        ...Array.from({ length: offset }, () => null),
        ...dates,
    ];

    while (cells.length % 7) cells.push(null);

    const countFor = (key: string) =>
        daily.get(key)?.total ?? (byDay.get(key) || []).length;
    const sessionCount = dates.reduce((total, key) => total + countFor(key), 0);
    const studiedDays = dates.filter((key) => countFor(key) > 0).length;
    const selectedSessions = byDay.get(selected) || [];
    const selectedDay = daily.get(selected);
    const selectedCount = selectedDay?.total ?? selectedSessions.length;
    const currentMonth = `${currentYear}-${String(currentDate.getMonth() + 1).padStart(2, "0")}`;

    const changeMonth = (delta: number) => {
        const next = new Date(Number(year), monthIndex + delta, 1);
        const nextYear = String(next.getFullYear());

        if (nextYear < "1970" || dateKey(next).slice(0, 7) > currentMonth) return;

        if (nextYear !== year) {
            if (onYearChange) onYearChange(nextYear);
            else setYearState(nextYear);
        }

        setMonthIndex(next.getMonth());
        setSelected(`${dateKey(next).slice(0, 7)}-01`);
    };

    const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, key: string) => {
        const moves: Record<string, number> = {
            ArrowLeft: -1,
            ArrowRight: 1,
            ArrowUp: -7,
            ArrowDown: 7,
        };
        const movement = moves[event.key];

        if (movement !== undefined) {
            event.preventDefault();

            const next = dates[dates.indexOf(key) + movement];
            if (next) {
                setSelected(next);
                requestAnimationFrame(() => cellRefs.current[next]?.focus());
            }
        }
    };

    if (loading) {
        return (
            <section
                className={`rounded-xl border p-6 border ${styles.border} ${styles.secondaryBg}`}
                aria-busy="true"
                aria-label="Loading study activity"
            >
                <div className="h-6 w-40 rounded bg-slate-200 dark:bg-slate-800" />
                <div className="mx-auto mt-4 grid w-[88%] max-w-[20rem] grid-cols-7 gap-1.5">
                    {Array.from({ length: 42 }, (_, index) => (
                        <span
                            key={index}
                            className="aspect-square rounded-md bg-slate-200 dark:bg-slate-800"
                        />
                    ))}
                </div>
            </section>
        );
    }

    if (error) {
        return (
            <section
                className="rounded-2xl border border-red-300 bg-red-50 p-4 text-red-900 dark:border-red-900 dark:bg-red-950/30 dark:text-red-100"
                role="alert"
            >
                <p className="font-semibold">Study activity could not load.</p>
                <p className="mt-1 text-sm">{error}</p>
                <button
                    type="button"
                    onClick={onRetry}
                    className="mt-3 rounded-lg bg-red-700 px-3 py-2 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400"
                >
                    Retry
                </button>
            </section>
        );
    }

    return (
        <section
            className={`rounded-xl border p-6 ${styles.border} ${styles.secondaryBg}`}
            aria-labelledby="activity-heatmap-title"
        >
            <header className="flex items-center justify-between gap-2">
                <h2 id="activity-heatmap-title" className="text-base font-bold font-serif">
                    Study activity
                </h2>
                <div className="flex items-center gap-1">
                    <button
                        type="button"
                        aria-label="Previous month"
                        onClick={() => changeMonth(-1)}
                        disabled={month <= "1970-01"}
                        className="rounded-lg p-1.5 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 disabled:opacity-30 dark:hover:bg-slate-800"
                    >
                        <ChevronLeft className="h-4 w-4" />
                    </button>
                    <p
                        className="min-w-28 text-center text-xs font-semibold"
                        aria-live="polite"
                    >
                        {monthLabel(month)}
                    </p>
                    <button
                        type="button"
                        aria-label="Next month"
                        onClick={() => changeMonth(1)}
                        disabled={month >= currentMonth}
                        className="rounded-lg p-1.5 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 disabled:cursor-not-allowed disabled:opacity-30 dark:hover:bg-slate-800"
                    >
                        <ChevronRight className="h-4 w-4" />
                    </button>
                </div>
            </header>

       
            {sessionCount === 0 && (
                <p className="mt-4 text-sm text-slate-600 dark:text-slate-400">
                    No study activity this month yet.
                </p>
            )}

            <div
                className="mx-auto mt-3 grid  grid-cols-7 gap-2"
                role="group"
                aria-label={`${monthLabel(month)} study activity`}
            >
                {WEEKDAYS.map((day, index) => (
                    <span
                        key={`${day}-${index}`}
                        className="text-center text-xs font-semibold text-slate-500 dark:text-slate-400"
                        aria-hidden="true"
                    >
                        {day}
                    </span>
                ))}

                {cells.map((key, index) => {
                    if (!key) {
                        return (
                            <span
                                key={`pad-${index}`}
                                className="aspect-square"
                                aria-hidden="true"
                            />
                        );
                    }

                    const count = countFor(key);
                    const day = Number(key.slice(8));
                    const tooltipDate = new Intl.DateTimeFormat(undefined, {
                        month: "short",
                        day: "numeric",
                    }).format(monthDate(month, day));

                    return (
                        <button
                            key={key}
                            ref={(node) => {
                                cellRefs.current[key] = node;
                            }}
                            type="button"
                            aria-pressed={selected === key}
                            aria-label={`${fullDate(key)}, ${count} ${count === 1 ? "session" : "sessions"}`}
                            onClick={() => setSelected(key)}
                            onKeyDown={(event) => handleKeyDown(event, key)}
                            tabIndex={selected === key ? 0 : -1}
                            className={`group relative aspect-square min-w-0 rounded-md p-0.5 text-xs font-bold transition-colors motion-reduce:transition-none hover:z-10 focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:focus-visible:ring-blue-300 ${HEAT_CLASSES[getHeatLevel(count)]} ${selected === key ? "outline outline-1 outline-blue-500 outline-offset-1 dark:outline-blue-300" : ""} ${today === key ? "ring-1 ring-blue-500/80 ring-offset-1 ring-offset-white dark:ring-blue-300 dark:ring-offset-slate-950" : ""}`}
                        >
                            <span
                                role="tooltip"
                                aria-hidden="true"
                                className="pointer-events-none invisible absolute bottom-full left-1/2 z-20 mb-1 w-max -translate-x-1/2 rounded bg-slate-950 px-2 py-1 text-[10px] font-medium text-white opacity-0 shadow transition-opacity group-hover:visible group-hover:opacity-100 group-focus-visible:visible group-focus-visible:opacity-100 motion-reduce:transition-none"
                            >
                                {tooltipDate} · {count} {count === 1 ? "session" : "sessions"}
                            </span>
                        </button>
                    );
                })}
            </div>

            <div
                role="img"
                className="mt-6 flex items-center  gap-1 text-xs text-slate-500 dark:text-slate-400"
                aria-label="Activity intensity legend"
            >
                <span>Less</span>
                {HEAT_CLASSES.map((classes, index) => (
                    <span
                        key={index}
                        className={`h-3.5 w-3.5 rounded-sm ${classes}`}
                        aria-hidden="true"
                    />
                ))}
                <span>More</span>
            </div>

        </section>
    );
}
