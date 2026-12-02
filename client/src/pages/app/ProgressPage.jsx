import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, Flame, Sparkles, TrendingUp } from "lucide-react";
import Styling from "../../components/theme/Styling";
import { dateLabel, dateTimeLabel, useProgress, useProgressInsights } from "../../features/progress/useProgress";
import { getAttemptStatus, PASS_THRESHOLD } from "../../features/progress/progressSelectors";

const TOOL_META = {
    flashcards: { label: "Flashcards", color: "#3b82f6", bar: "bg-blue-500" },
    mockExams: { label: "Mock Exams", color: "#8b5cf6", bar: "bg-violet-500" },
    recallRush: { label: "Recall Rush", color: "#f97316", bar: "bg-orange-500" },
    matchingType: { label: "Matching Type", color: "#14b8a6", bar: "bg-teal-500" },
};

const TOOL_ORDER = Object.keys(TOOL_META);
const TOOL_FILTERS = [{ id: "all", label: "All study tools" }, ...TOOL_ORDER.map((id) => ({ id, label: TOOL_META[id].label }))];
const RANGE_LABELS = { "7d": "last 7 days", "30d": "last 30 days", "90d": "last 90 days", all: "all time" };

function Panel({ styles, title, action, children, className = "" }) {
    return (
        <section className={`rounded-2xl border p-4 sm:p-5 ${styles.border} ${styles.secondaryBg} ${className}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold">{title}</h2>
                {action}
            </div>
            {children}
        </section>
    );
}

function MetricValue({ value, status }) {
    if (status === "not-started" || status === "n/a") return "No data yet";
    if (status === "awaiting-review") return "Awaiting review";
    return value == null ? "No data yet" : `${value}%`;
}

function StatusLabel({ status }) {
    const text = {
        started: "Has results",
        "not-started": "No data yet",
        "awaiting-review": "Awaiting review",
        "n/a": "No data yet",
    }[status] || "No data yet";
    return <span className="rounded-full bg-slate-500/10 px-2.5 py-1 text-[13px] font-medium">{text}</span>;
}

function AttemptStatusLabel({ status }) {
    const outcome = getAttemptStatus(status);
    const label = { completed: "Completed", failed: "Failed", abandoned: "Abandoned" }[outcome];
    const color = {
        completed: "bg-green-700 text-white",
        failed: "bg-amber-700 text-white",
        abandoned: "bg-slate-600 text-white",
    }[outcome];
    return <span className={`rounded-full px-2.5 py-1 text-[13px] font-medium ${color}`}>{label}</span>;
}

function SummaryCard({ styles, label, value, description, Icon }) {
    return (
        <article className={`min-w-0 rounded-2xl border p-4 sm:p-5 ${styles.border} ${styles.secondaryBg}`}>
            <div className="flex items-center gap-2">
                <Icon className={`h-5 w-5 shrink-0 ${styles.blueText}`} aria-hidden="true" />
                <p className={`text-sm font-medium ${styles.secondaryText}`}>{label}</p>
            </div>
            <p className="mt-3 text-2xl font-bold leading-tight">{value}</p>
            {description && <p className={`mt-1 text-[13px] leading-5 ${styles.secondaryText}`}>{description}</p>}
        </article>
    );
}

function dateKeyInZone(zone) {
    const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: zone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).formatToParts(new Date()).reduce((values, part) => ({ ...values, [part.type]: part.value }), {});
    return `${parts.year}-${parts.month}-${parts.day}`;
}

function shiftDate(value, offset) {
    const [year, month, day] = value.split("-").map(Number);
    return new Date(Date.UTC(year, month - 1, day + offset)).toISOString().slice(0, 10);
}

function formatStudyTime(minutes) {
    if (!minutes) return "0 min";
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    if (!hours) return `${remainingMinutes} min`;
    return remainingMinutes ? `${hours} hr ${remainingMinutes} min` : `${hours} hr`;
}

function getVisibleDates(period, summary) {
    const today = dateKeyInZone(summary.timezone);
    const [year, month] = today.split("-");
    const start = period === "week"
        ? summary.week.start
        : period === "month" ? `${year}-${month}-01` : `${year}-01-01`;
    const end = period === "week" ? summary.week.end : today;
    const dates = [];
    for (let cursor = start; cursor <= end; cursor = shiftDate(cursor, 1)) dates.push(cursor);
    return dates;
}

function getTrendDays(range, summary) {
    const trendByDate = new Map(summary.trend.map((day) => [day.date, day]));
    const today = dateKeyInZone(summary.timezone);
    let start;
    let end;
    if (range === "all") {
        const dates = [...trendByDate.keys()].sort();
        if (!dates.length) return [];
        [start] = dates;
        end = dates[dates.length - 1];
    } else {
        const days = { "7d": 7, "30d": 30, "90d": 90 }[range];
        end = today;
        start = shiftDate(today, -(days - 1));
    }
    const result = [];
    for (let cursor = start; cursor <= end; cursor = shiftDate(cursor, 1)) {
        const day = trendByDate.get(cursor);
        result.push(day ? {
            date: cursor,
            performance: day.scores,
            counts: day.counts,
            total: Object.values(day.counts).reduce((total, count) => total + count, 0),
        } : {
            date: cursor,
            performance: { flashcards: null, mockExams: null, recallRush: null, matchingType: null },
            counts: { flashcards: 0, mockExams: 0, recallRush: 0, matchingType: 0 },
            total: 0,
        });
    }
    return result;
}

function selectedActivityCount(day, filter) {
    if (!day) return 0;
    return filter === "all" ? day.total : day.counts[filter] || 0;
}

function heatLevel(count) {
    if (!count) return "bg-slate-100 dark:bg-slate-800";
    if (count === 1) return "bg-green-200 dark:bg-green-900";
    if (count <= 3) return "bg-green-400 dark:bg-green-700";
    if (count <= 6) return "bg-green-500 dark:bg-green-600";
    return "bg-green-700 dark:bg-green-400";
}

function ActivityHeatmap({ styles, summary, period, setPeriod, filter, setFilter }) {
    const [selectedDate, setSelectedDate] = useState(dateKeyInZone(summary.timezone));
    const byDate = useMemo(() => new Map(summary.activityByDay.map((day) => [day.date, day])), [summary.activityByDay]);
    const visibleDates = getVisibleDates(period, summary);
    const firstWeekday = (new Date(`${visibleDates[0]}T00:00:00Z`).getUTCDay() + 6) % 7;
    const selectedDay = byDate.get(selectedDate);
    const selectedCount = selectedActivityCount(selectedDay, filter);
    const periodOptions = [
        { id: "week", label: "Week" },
        { id: "month", label: "Month" },
        { id: "year", label: "Year" },
    ];
    const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const gridCells = [
        ...Array.from({ length: firstWeekday }, (_, index) => <span key={`blank-${index}`} aria-hidden="true" />),
        ...visibleDates.map((date) => {
            const day = byDate.get(date);
            const count = selectedActivityCount(day, filter);
            const selected = date === selectedDate;
            return (
                <button
                    key={date}
                    type="button"
                    title={`${dateLabel(date)} · ${count} ${count === 1 ? "completed activity" : "completed activities"}`}
                    aria-label={`${dateLabel(date)}: ${count} ${count === 1 ? "completed activity" : "completed activities"}`}
                    aria-pressed={selected}
                    onClick={() => setSelectedDate(date)}
                    className={`h-3 w-3 rounded-[3px] ring-offset-2 transition hover:ring-2 hover:ring-green-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-500 sm:h-3.5 sm:w-3.5 ${heatLevel(count)} ${selected ? "ring-2 ring-green-600 dark:ring-green-300" : ""}`}
                />
            );
        }),
    ];

    return (
        <Panel
            styles={styles}
        title="Your study days"
            action={(
                <div className="flex flex-wrap items-center gap-2">
                    <label className="sr-only" htmlFor="activity-tool-filter">Choose a study tool</label>
                    <select
                        id="activity-tool-filter"
                        value={filter}
                        onChange={(event) => setFilter(event.target.value)}
                        className={`rounded-lg border px-2.5 py-1.5 text-[13px] ${styles.border} ${styles.secondaryBg} ${styles.primaryText} ${styles.studyFocusRing}`}
                    >
                        {TOOL_FILTERS.map((item) => <option key={item.id} value={item.id}>{item.id === "all" ? "All tools" : item.label}</option>)}
                    </select>
                    <div className={`inline-flex rounded-lg border p-0.5 ${styles.border}`} aria-label="Heatmap date range">
                        {periodOptions.map((option) => (
                            <button
                                key={option.id}
                                type="button"
                                aria-pressed={period === option.id}
                                onClick={() => { setPeriod(option.id); setSelectedDate(dateKeyInZone(summary.timezone)); }}
                                className={`rounded-md px-2.5 py-1 text-[13px] font-medium ${period === option.id ? `${styles.blueBg2} ${styles.blueText}` : styles.secondaryText} ${styles.studyFocusRing}`}
                            >
                                {option.label}
                            </button>
                        ))}
                    </div>
                </div>
            )}
        >
            <p className={`mt-1 text-sm ${styles.secondaryText}`}>
                More filled squares mean more study. Showing {dateLabel(visibleDates[0], { month: "short", day: "numeric", year: "numeric" })} – {dateLabel(visibleDates.at(-1), { month: "short", day: "numeric", year: "numeric" })}.
            </p>
            <div className="mt-4 flex gap-2 overflow-x-auto pb-2" role="group" aria-label="Daily learning activity heatmap">
                <div className="grid shrink-0 grid-rows-7 gap-1 pr-1 pt-0.5 text-[13px] leading-4">
                    {weekdays.map((day, index) => <span key={day} className={`h-3.5 ${index % 2 ? "invisible" : styles.tertiaryText}`}>{day}</span>)}
                </div>
                <div
                    className="grid min-w-0 grid-flow-col grid-rows-7 gap-1"
                    style={{ gridAutoColumns: "minmax(12px, 1fr)" }}
                >
                    {gridCells}
                </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <div className={`flex items-center gap-1.5 text-sm ${styles.secondaryText}`} aria-label="Heatmap activity scale">
                    <span>Less</span>
                    {[0, 1, 2, 4, 7].map((count) => <span key={count} aria-hidden="true" className={`h-3 w-3 rounded-[3px] ${heatLevel(count)}`} />)}
                    <span>More</span>
                </div>
            </div>
            <div className={`mt-4 border-t pt-3 ${styles.border}`}>
                <p className="text-base font-semibold">{dateLabel(selectedDate)} · {selectedCount} {selectedCount === 1 ? "study session" : "study sessions"}</p>
                {selectedCount > 0 ? (
                    <div className={`mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] ${styles.secondaryText}`}>
                        {(filter === "all" ? TOOL_ORDER : [filter]).map((tool) => (
                            <span key={tool}>{TOOL_META[tool].label}: {selectedDay?.counts[tool] || 0}</span>
                        ))}
                    </div>
                ) : <p className={`mt-1 text-sm ${styles.secondaryText}`}>No study sessions on this day.</p>}
            </div>
        </Panel>
    );
}

function PerformanceTrend({ styles, daily, filter, setFilter }) {
    const items = daily.items;
    const tools = filter === "all" ? TOOL_ORDER : [filter];
    const plot = { left: 56, right: 680, top: 20, bottom: 184 };
    const xAt = (index) => plot.left + (items.length <= 1 ? (plot.right - plot.left) / 2 : (plot.right - plot.left) * index / (items.length - 1));
    const yAt = (value) => plot.bottom - (value / 100) * (plot.bottom - plot.top);
    const dateTicks = [...new Set([0, Math.floor((items.length - 1) / 2), items.length - 1])].filter((index) => items[index]);

    return (
        <Panel styles={styles} title="Performance over time" action={(
            <label className="flex items-center gap-2 text-sm">
                <span className={styles.secondaryText}>Range</span>
                <select
                    value={daily.range}
                    onChange={(event) => daily.setRange(event.target.value)}
                    aria-label="Performance trend date range"
                    className={`rounded-lg border px-2.5 py-1.5 text-sm ${styles.border} ${styles.secondaryBg} ${styles.primaryText} ${styles.studyFocusRing}`}
                >
                    <option value="7d">7 days</option>
                    <option value="30d">30 days</option>
                    <option value="90d">90 days</option>
                    <option value="all">All</option>
                </select>
            </label>
        )}>
            <p className={`mt-1 text-sm ${styles.secondaryText}`}>Dots show your result each day. Flashcards use your “Got it” rating.</p>
            {items.some((day) => tools.some((tool) => Number.isFinite(day.performance[tool]))) ? (
                <>
                    <div className="mt-4 w-full">
                        <svg viewBox="0 0 720 232" role="img" aria-label="Learning performance trend by study tool" className="h-auto w-full">
                            <title>Daily study performance by tool</title>
                            {[0, 25, 50, 75, 100].map((value) => (
                                <g key={value}>
                                    <line x1={plot.left} x2={plot.right} y1={yAt(value)} y2={yAt(value)} stroke="currentColor" opacity="0.12" />
                                    <text x="0" y={yAt(value) + 4} fontSize="13" fill="currentColor" opacity="0.6">{value}%</text>
                                </g>
                            ))}
                            {tools.map((tool) => {
                                const points = items.flatMap((day, index) => Number.isFinite(day.performance[tool])
                                    ? [{ x: xAt(index), y: yAt(day.performance[tool]), day }]
                                    : []);
                                return points.length ? (
                                    <g key={tool}>
                                        {points.length >= 2 && <polyline points={points.map((point) => `${point.x},${point.y}`).join(" ")} fill="none" stroke={TOOL_META[tool].color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />}
                                        {points.map(({ x, y, day }) => (
                                            <circle key={`${tool}-${day.date}`} cx={x} cy={y} r="4" fill={TOOL_META[tool].color}>
                                                <title>{`${dateLabel(day.date)} · ${TOOL_META[tool].label}: ${day.performance[tool]}%`}</title>
                                            </circle>
                                        ))}
                                    </g>
                                ) : null;
                            })}
                            {dateTicks.map((index) => (
                                <text key={items[index].date} x={xAt(index)} y="218" textAnchor={index === 0 ? "start" : index === items.length - 1 ? "end" : "middle"} fontSize="13" fill="currentColor" opacity="0.8">
                                    {dateLabel(items[index].date, { month: "short", day: "numeric" })}
                                </text>
                            ))}
                        </svg>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
                        {TOOL_FILTERS.map((option) => (
                            <button
                                key={option.id}
                                type="button"
                                aria-pressed={filter === option.id}
                                onClick={() => setFilter(option.id)}
                                className={`inline-flex items-center gap-1.5 rounded-md px-1 py-1 text-[13px] ${styles.studyFocusRing} ${filter === option.id ? styles.primaryText : styles.secondaryText}`}
                            >
                                {option.id !== "all" && <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: TOOL_META[option.id].color }} />}
                                {option.label}
                            </button>
                        ))}
                    </div>
                </>
            ) : <p className={`mt-4 text-sm ${styles.secondaryText}`}>No scores in this time range yet. Finish a study session to see your progress.</p>}
        </Panel>
    );
}

function ToolComparison({ styles, tools }) {
    const data = [
        { id: "flashcards", label: "Got it rate", metric: tools.flashcards.gotItRate, attempts: tools.flashcards.countedAttempts, status: tools.flashcards.status },
        { id: "mockExams", label: "Exam score", metric: tools.mockExams.average, attempts: tools.mockExams.scored, status: tools.mockExams.status },
        { id: "recallRush", label: "Accuracy", metric: tools.recallRush.averageAccuracy, attempts: tools.recallRush.countedAttempts, status: tools.recallRush.status },
        { id: "matchingType", label: "Accuracy", metric: tools.matchingType.averageAccuracy, attempts: tools.matchingType.countedAttempts, status: tools.matchingType.status },
    ];
    return (
        <Panel styles={styles} title="Scores by study tool">
            <p className={`mt-1 text-sm ${styles.secondaryText}`}>Each tool has its own score.</p>
            <div className="mt-4 space-y-4">
                {data.map((item) => {
                    const value = item.metric?.value;
                    return (
                        <div key={item.id}>
                            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[13px]">
                                <span className="font-medium">{TOOL_META[item.id].label} <span className={styles.secondaryText}>· {item.label}</span></span>
                                <span className="font-semibold">{value == null ? (item.status === "awaiting-review" ? "Awaiting review" : "No data yet") : `${value}%`}</span>
                            </div>
                            <div className={`h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700 ${value == null ? "border border-dashed border-slate-400 dark:border-slate-500" : ""}`} {...(value == null ? { "aria-hidden": "true" } : { role: "progressbar", "aria-label": `${TOOL_META[item.id].label} ${item.label}`, "aria-valuenow": value, "aria-valuemin": 0, "aria-valuemax": 100 })}>
                                {value != null && <div className={`h-full rounded-full ${TOOL_META[item.id].bar}`} style={{ width: `${value}%` }} />}
                            </div>
                            <p className={`mt-1 text-sm ${styles.secondaryText}`}>
                                {item.attempts} {item.attempts === 1 ? "attempt" : "attempts"}
                            </p>
                        </div>
                    );
                })}
            </div>
        </Panel>
    );
}

function WeekdayPattern({ styles, weekdayCounts }) {
    const counts = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
        .map((weekday) => weekdayCounts?.find((item) => item.weekday === weekday)?.count || 0);
    const maximum = Math.max(0, ...counts);
    const maximumIndex = counts.indexOf(maximum);
    return (
        <Panel styles={styles} title="Your usual study days">
            <p className={`mt-1 text-sm ${styles.secondaryText}`}>How many sessions you finish on each day.</p>
            <div className="mt-4 grid grid-cols-7 items-end gap-2">
                {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((label, index) => (
                    <div key={label} className="flex min-w-0 flex-col items-center gap-1.5">
                        <span className={`text-[13px] ${styles.secondaryText}`}>{counts[index]}</span>
                        <div className="flex h-24 w-full items-end rounded-t bg-slate-100 dark:bg-slate-800" role="img" aria-label={`${label}: ${counts[index]} completed sessions`}>
                            <div
                                className={`w-full rounded-t transition-all ${maximum > 0 && index === maximumIndex ? "bg-green-700 dark:bg-green-400" : "bg-green-500 dark:bg-green-600"}`}
                                style={{ height: `${counts[index] === 0 ? 2 : Math.max(8, counts[index] / maximum * 100)}%` }}
                            />
                        </div>
                        <span className={`text-[13px] ${styles.secondaryText}`}>{label}</span>
                    </div>
                ))}
            </div>
        </Panel>
    );
}

function ToolCard({ styles, toolId, tool }) {
    const label = TOOL_META[toolId].label;
    let metric;
    let description;
    let extra;
    if (toolId === "flashcards") {
        metric = tool.gotItRate;
        description = "Self-rated “Got it”";
        extra = [
            ["Completed rounds", tool.sessions],
            ["Cards reviewed", tool.cardsReviewed],
            ["Got it", tool.gotIt],
            ["Review again", tool.reviewAgain],
        ];
    } else if (toolId === "mockExams") {
        metric = tool.average;
        description = "Average scored result";
        extra = [
            ["Submitted", tool.total],
            ["Scored", tool.scored],
            ["Awaiting review", tool.awaitingReview],
        ];
    } else if (toolId === "recallRush") {
        metric = tool.averageAccuracy;
        description = "Correct answers out of questions";
        extra = [
            ["Attempts included", tool.countedAttempts],
            ["Correct answers", `${tool.correct} of ${tool.answered}`],
            [`Passed (≥${PASS_THRESHOLD}%)`, `${tool.passed} / ${tool.countedAttempts}`],
            ["Pass rate", tool.passRate.value == null ? "No score yet" : `${tool.passRate.value}%`],
        ];
    } else {
        metric = tool.averageAccuracy;
        description = "Correct matches out of tries";
        extra = [
            ["Attempts included", tool.countedAttempts],
            ["Correct matches", `${tool.correctMatches} of ${tool.guesses}`],
            ["Attempts with missed terms", tool.attemptsWithMissedTerms],
        ];
    }

    return (
        <article className={`rounded-xl border p-4 sm:p-5 ${styles.border} ${styles.secondaryBg}`}>
            <div className="flex items-start justify-between gap-3">
                <div>
                    <h3 className="font-bold">{label}</h3>
                    <p className={`mt-1 text-[13px] ${styles.secondaryText}`}>{description}</p>
                </div>
                <StatusLabel status={tool.status} />
            </div>
            {toolId === "recallRush" && (
                <p title={`A run passes when ${PASS_THRESHOLD}% or more of answered questions are correct.`} className={`mt-2 text-sm ${styles.secondaryText}`}>
                        Passing score: {PASS_THRESHOLD}% (ⓘ)
                </p>
            )}
            <p className="mt-4 text-3xl font-bold"><MetricValue value={metric?.value} status={tool.status} /></p>
            {metric?.value != null && (
                <p className={`mt-1 text-[13px] ${styles.secondaryText}`}>
                    {toolId === "flashcards"
                        ? `${metric.numerator}/${metric.denominator} cards rated`
                        : toolId === "mockExams"
                            ? metric.denominator
                                ? `${metric.numerator}/${metric.denominator} questions · ${tool.scored} scored attempts`
                                : `${tool.scored} saved exam scores · question counts not saved`
                            : `${tool.countedAttempts} attempts · ${metric.numerator}/${metric.denominator} correct · ${metric.value}%`}
                </p>
            )}
            {tool.status === "n/a" && <p className={`mt-2 text-sm ${styles.secondaryText}`}>No study sets for this tool yet.</p>}
            {tool.status === "not-started" && <p className={`mt-2 text-sm ${styles.secondaryText}`}>No finished sessions in this time range yet.</p>}
            {toolId === "mockExams" && tool.awaitingReview > 0 && <p className={`mt-2 text-sm ${styles.secondaryText}`}>Some test answers still need review, so they are not included in the score.</p>}
            {toolId === "mockExams" && tool.scored > 0 && metric.denominator === 0 && <p className={`mt-2 text-sm ${styles.secondaryText}`}>Older scores do not include question counts, so they cannot be combined here.</p>}
            {toolId === "flashcards" && tool.sessionsWithCardResults === 0 && <p className={`mt-2 text-sm ${styles.secondaryText}`}>Card-by-card details are not saved for these older sessions.</p>}
            {toolId === "recallRush" && tool.attemptsWithTimeoutDetail === 0 && <p className={`mt-2 text-sm ${styles.secondaryText}`}>Timer details are not saved for these older sessions.</p>}
            {toolId === "matchingType" && tool.attemptsWithMissedTerms === 0 && <p className={`mt-2 text-sm ${styles.secondaryText}`}>Missed terms are not saved for these older sessions.</p>}
            <dl className={`mt-4 grid grid-cols-2 gap-x-3 gap-y-2 border-t pt-3 text-sm ${styles.border}`}>
                {extra.map(([key, value]) => (
                    <div key={key} className="flex justify-between gap-2">
                        <dt className={styles.secondaryText}>{key}</dt>
                        <dd className="font-semibold text-right">{value}</dd>
                    </div>
                ))}
            </dl>
        </article>
    );
}

function NotebookProgress({ styles, notebooks, insightState, selectedNotebookId }) {
    const visibleNotebooks = selectedNotebookId === "all"
        ? notebooks
        : notebooks.filter((notebook) => notebook.notebookId === selectedNotebookId);
    return (
        <section aria-labelledby="notebook-insights-heading" className="space-y-3">
            <h2 id="notebook-insights-heading" className="text-xl font-bold">Subject snapshot</h2>
            {visibleNotebooks.length ? (
                <div className={`grid gap-4 ${visibleNotebooks.length > 1 ? "lg:grid-cols-2" : ""}`}>
                    {visibleNotebooks.map((notebook) => {
                        const recommendations = insightState.recommendationsByNotebook[notebook.notebookId]
                            || notebook.recommendations;
                        const hasEnoughData = notebook.completedCount >= 3;
                        const hasScoredTools = notebook.toolScores.length > 0;
                        return (
                            <article key={notebook.notebookId} className={`rounded-xl border p-5 sm:p-6 ${styles.border} ${styles.secondaryBg}`}>
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <div>
                                        <h3 className="text-lg font-semibold">{notebook.notebookName}</h3>
                                    </div>
                                    <span className={`text-sm ${styles.secondaryText}`}>{notebook.completedCount} finished {notebook.completedCount === 1 ? "session" : "sessions"}</span>
                                </div>
                                {notebook.toolScores.length > 0 && (
                                    <div className="mt-4 grid gap-2 sm:grid-cols-2">
                                        {notebook.toolScores.map((item) => (
                                            <div key={item.toolId} className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 ${styles.border}`}>
                                                <span className="text-sm font-medium">{item.tool}</span>
                                                <span className="text-base font-bold">{Math.min(100, Math.max(0, item.score))}%</span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                                <div className={`mt-5 border-t pt-4 ${styles.border}`}>
                                    {!hasEnoughData ? (
                                        <p className={`text-sm ${styles.secondaryText}`}>Finish {Math.max(0, 3 - notebook.completedCount)} more {3 - notebook.completedCount === 1 ? "session" : "sessions"} to get study tips.</p>
                                    ) : !hasScoredTools ? (
                                        <p className={`text-sm ${styles.secondaryText}`}>
                                            You’ve finished {notebook.completedCount} sessions. Complete a scored activity to see your tool results.
                                        </p>
                                    ) : (
                                        <div className="grid gap-4 md:grid-cols-3">
                                            <p className={`md:col-span-3 text-sm ${styles.secondaryText}`}>Study tips are based on {notebook.completedCount} finished sessions.</p>
                                            <div>
                                                <h4 className={`text-sm font-semibold ${styles.secondaryText}`}>Your strongest tool</h4>
                                                <p className="mt-1 text-sm">{notebook.doingBest?.tool}, {Math.min(100, Math.max(0, notebook.doingBest?.score ?? 0))}%</p>
                                            </div>
                                            <div>
                                                <h4 className={`text-sm font-semibold ${styles.secondaryText}`}>Practice this tool</h4>
                                                <p className="mt-1 text-sm">{notebook.needsImprovement?.tool}, {Math.min(100, Math.max(0, notebook.needsImprovement?.score ?? 0))}%</p>
                                            </div>
                                            <div>
                                                <h4 className={`flex items-center gap-1.5 text-sm font-semibold ${styles.secondaryText}`}><Sparkles className="h-4 w-4" aria-hidden="true" />Study tips</h4>
                                                {(() => {
                                                    const recommendation = recommendations[0];
                                                    const text = typeof recommendation === "string" ? recommendation : recommendation?.text;
                                                    const action = typeof recommendation === "object" && recommendation !== null ? recommendation.action : null;
                                                    if (!text) return <p className={`mt-1 text-sm ${styles.secondaryText}`}>Keep practicing to get a study tip.</p>;
                                                    return (
                                                        <div className="mt-1">
                                                            <p className="text-sm">{text}</p>
                                                            {typeof action?.label === "string" && typeof action.href === "string" && (
                                                                <Link to={action.href} className={`mt-2 inline-flex rounded-lg px-3 py-2 text-sm font-semibold ${styles.buttonBlue} ${styles.studyFocusRing}`}>
                                                                    {action.label}
                                                                </Link>
                                                            )}
                                                        </div>
                                                    );
                                                })()}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </article>
                        );
                    })}
                </div>
            ) : (
                <p className={`text-sm ${styles.secondaryText}`}>Create a notebook to start tracking progress by subject.</p>
            )}
            {insightState.status === "error" && visibleNotebooks.some((item) => item.completedCount >= 3) && (
                <p role="alert" className={`mt-2 text-[13px] ${styles.studyDanger}`}>
                    Finnie’s suggestions are unavailable; the notebook insights above are based on saved results.
                    <button type="button" onClick={insightState.retry} className="ml-1 underline">Try again</button>
                </p>
            )}
        </section>
    );
}

function ActivityHistory({ styles, activity, filter, statusFilter, setStatusFilter }) {
    const filtered = activity.filter((item) =>
        (filter === "all" || item.type === filter) &&
        (statusFilter === "all" || getAttemptStatus(item.status) === statusFilter));
    return (
        <section aria-label="Study activity history">
            <label className="mb-2 flex items-center gap-2 text-sm">
                <span className={styles.secondaryText}>Status</span>
                <select
                    value={statusFilter}
                    onChange={(event) => setStatusFilter(event.target.value)}
                    aria-label="Filter activity history by status"
                    className={`rounded-lg border px-2.5 py-1.5 ${styles.border} ${styles.secondaryBg} ${styles.primaryText} ${styles.studyFocusRing}`}
                >
                    <option value="all">All statuses</option>
                    <option value="completed">Completed</option>
                    <option value="failed">Failed</option>
                    <option value="abandoned">Abandoned</option>
                </select>
            </label>
            {filtered.length ? (
                <ol className={`mt-2 divide-y ${styles.divide}`}>
                    {filtered.map((item) => (
                        <li key={item.id} className="py-2.5">
                            <details className="group">
                                <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 rounded-md py-1 text-sm focus-visible:outline-2 focus-visible:outline-offset-2">
                                    <span className="min-w-0">
                                        <span className="block truncate font-medium">
                                            {item.href
                                                ? <Link className={`underline ${styles.headerNavText}`} to={item.href} onClick={(event) => event.stopPropagation()}>{item.title}</Link>
                                                : item.type === "matchingType" ? `${item.notebookName || item.title} · Matching Type` : item.title}
                                        </span>
                                        <span className={`mt-0.5 block text-[13px] ${styles.secondaryText}`}>
                                            {item.notebookName || "Notebook unavailable"} · {TOOL_META[item.type].label} · {dateTimeLabel(item.occurredAt)}
                                        </span>
                                    </span>
                                    <span className="flex shrink-0 flex-wrap items-center gap-2">
                                        <AttemptStatusLabel status={item.status} />
                                        {item.awaitingReview && <span className="rounded-full bg-amber-700 px-2.5 py-1 text-[13px] font-medium text-white">Awaiting review</span>}
                                        <span className={`text-[13px] sm:text-sm ${styles.secondaryText}`}>{item.detail}</span>
                                    </span>
                                </summary>
                                <div className={`mt-2 rounded-lg bg-slate-500/5 p-3 text-[13px] ${styles.secondaryText}`}>
                                    <dl className="grid grid-cols-2 gap-x-3 gap-y-2">
                                        {Object.entries(item.result || {}).filter(([key, value]) => key !== "pairs" && value != null).map(([key, value]) => (
                                            <div key={key} className="flex justify-between gap-2">
                                                <dt className="capitalize">{key.replaceAll(/([A-Z])/g, " $1")}</dt>
                                                <dd className="font-medium text-right">{String(value)}</dd>
                                            </div>
                                        ))}
                                    </dl>
                                    {item.details?.cardResults?.length > 0 && (
                                        <p className="mt-2">Saved card ratings: {item.details.cardResults.map((card) => card.rating).join(", ")}</p>
                                    )}
                                    {item.details?.missedTerms?.length > 0 && (
                                        <p className="mt-2">Missed terms: {item.details.missedTerms.map((term) => typeof term === "string" ? term : term.term).filter(Boolean).join(", ")}</p>
                                    )}
                                    {item.details?.timedOut === true && <p className="mt-2">This Recall Rush attempt ended when time ran out.</p>}
                                    {(item.type === "mockExams"
                                        ? !Number.isFinite(item.result?.correctCount) || !Number.isFinite(item.result?.questionCount)
                                        : item.detailAvailable !== true) && <p className="mt-2">Not enough saved detail yet.</p>}
                                </div>
                            </details>
                        </li>
                    ))}
                </ol>
            ) : <p className={`mt-3 text-sm ${styles.secondaryText}`}>No sessions found. Try changing your filters.</p>}
            {activity.length === 50 && <p className={`mt-3 text-sm ${styles.secondaryText}`}>Showing the 50 latest sessions.</p>}
        </section>
    );
}

export default function ProgressPage() {
    const styles = Styling();
    const [period, setPeriod] = useState("month");
    const [filter, setFilter] = useState("all");
    const [selectedNotebookId, setSelectedNotebookId] = useState("all");
    const [trendRange, setTrendRange] = useState("30d");
    const [includeFailedRuns, setIncludeFailedRuns] = useState(true);
    const [historyStatusFilter, setHistoryStatusFilter] = useState("all");
    const [activeSection, setActiveSection] = useState("overview");
    const [year] = useState(() => new Date().getFullYear());
    const logic = useProgress({
        notebookId: selectedNotebookId,
        year,
        range: trendRange,
        tool: filter,
        includeFailedRuns,
    });
    const insightState = useProgressInsights(logic.status === "success", selectedNotebookId);

    if (logic.status === "loading") {
        return (
            <main className="mx-auto w-full max-w-6xl space-y-6" aria-busy="true">
                <h1 className="text-3xl font-bold">Your study progress</h1>
                <div role="status" className={`grid grid-cols-2 gap-3 lg:grid-cols-4 ${styles.secondaryText}`}>
                    {["Your streak", "Finished sessions", "Study time", "Best streak"].map((label) => (
                        <div key={label} className={`h-28 animate-pulse rounded-2xl border p-4 ${styles.border} ${styles.secondaryBg}`}>
                            <span>{label}</span>
                            <div className="mt-4 h-6 w-20 rounded bg-slate-300/50 dark:bg-slate-600/50" />
                        </div>
                    ))}
                </div>
            </main>
        );
    }
    if (logic.status === "error") {
        return <div className="space-y-3"><h1 className="text-2xl font-bold">Learning Progress</h1><p role="alert" className={styles.studyDanger}>Your progress could not be loaded: {logic.error}</p><button type="button" onClick={logic.retry} className={`rounded-lg px-4 py-2 ${styles.buttonBlue} ${styles.studyFocusRing}`}>Retry</button></div>;
    }

    const { summary } = logic;
    const chartDays = getTrendDays(trendRange, summary);
    const selectedActivity = summary.mostActiveDay;
    const notebookOptions = [
        { id: "all", label: "All subjects" },
        ...logic.notebooks
            .map((notebook) => ({
                id: notebook.id || notebook._id || notebook.notebookId,
                label: notebook.name || notebook.notebookName,
            }))
            .filter((notebook) => notebook.id && notebook.label),
    ];
    const sections = [
        { id: "overview", label: "Summary" },
        { id: "activity", label: "Study days" },
        { id: "trends", label: "Scores" },
    ];
    return (
        <main className={`mx-auto w-full max-w-6xl space-y-6 ${styles.primaryText}`}>
            <header className="flex flex-wrap items-end justify-between gap-3">
                <div>
                    <h1 className="font-serif text-2xl font-semibold sm:text-3xl md:text-4xl">Your study progress</h1>
                    <p className={`mt-1 text-base ${styles.secondaryText}`}>See what you’ve practiced and what to work on next.</p>
                    <p className={`mt-1 text-sm ${styles.secondaryText}`}>
                        {summary.lastStudiedAt ? `Last study session: ${dateTimeLabel(summary.lastStudiedAt)}` : "No study sessions yet"}
                    </p>
                </div>
                <Link to="/dashboard" className={`inline-flex items-center gap-1 text-sm underline ${styles.headerNavText}`}>Dashboard <TrendingUp className="h-4 w-4" aria-hidden="true" /></Link>
            </header>

            <section aria-label="Choose a subject" className={`flex flex-wrap items-center gap-3 rounded-2xl border p-4 ${styles.border} ${styles.secondaryBg}`}>
                <label htmlFor="progress-notebook" className="text-sm font-semibold">Choose a subject</label>
                <select
                    id="progress-notebook"
                    value={selectedNotebookId}
                    onChange={(event) => setSelectedNotebookId(event.target.value)}
                    className={`min-w-48 rounded-lg border px-3 py-2 text-sm ${styles.border} ${styles.primaryText} ${styles.secondaryBg} ${styles.studyFocusRing}`}
                >
                    {notebookOptions.map((notebook) => <option key={notebook.id} value={notebook.id}>{notebook.label}</option>)}
                </select>
            </section>

            <nav aria-label="Progress sections" className={`flex gap-5 overflow-x-auto border-b ${styles.border}`} role="tablist">
                {sections.map((section) => (
                    <button
                        key={section.id}
                        type="button"
                        role="tab"
                        id={`progress-tab-${section.id}`}
                        aria-selected={activeSection === section.id}
                        aria-controls={`progress-panel-${section.id}`}
                        tabIndex={activeSection === section.id ? 0 : -1}
                        onClick={() => setActiveSection(section.id)}
                        onKeyDown={(event) => {
                            const index = sections.findIndex((item) => item.id === section.id);
                            let nextIndex;
                            if (event.key === "ArrowRight") nextIndex = (index + 1) % sections.length;
                            else if (event.key === "ArrowLeft") nextIndex = (index - 1 + sections.length) % sections.length;
                            else if (event.key === "Home") nextIndex = 0;
                            else if (event.key === "End") nextIndex = sections.length - 1;
                            else return;
                            event.preventDefault();
                            const nextSection = sections[nextIndex];
                            setActiveSection(nextSection.id);
                            event.currentTarget.parentElement?.querySelector(`#progress-tab-${nextSection.id}`)?.focus();
                        }}
                        className={`shrink-0 border-b-2 px-1 pb-2 text-sm transition ${styles.studyFocusRing} ${activeSection === section.id ? `border-blue-600 dark:border-blue-400 font-semibold ${styles.primaryText}` : `border-transparent ${styles.secondaryText}`}`}
                    >
                        {section.label}
                    </button>
                ))}
            </nav>

            <section id="progress-panel-overview" role="tabpanel" aria-labelledby="progress-tab-overview" hidden={activeSection !== "overview"} className="space-y-6">
                    {summary.totalActivities === 0 && (
                        <section className={`rounded-xl border p-4 ${styles.border} ${styles.secondaryBg}`} aria-label="No activity for selected notebook">
                            <h2 className="font-semibold">
                                {summary.lastStudiedAt
                                    ? `No sessions for ${summary.subject.name} in the ${RANGE_LABELS[trendRange]}`
                                    : `No study sessions for ${summary.subject.name} yet`}
                            </h2>
                            <p className={`mt-1 text-sm ${styles.secondaryText}`}>Pick a study tool to get started. Your results will show up here.</p>
                            <div className="mt-3 flex flex-wrap gap-3 text-sm">
                                <Link className={`underline ${styles.headerNavText}`} to="/flashcards">Start Flashcards</Link>
                                <Link className={`underline ${styles.headerNavText}`} to="/mock-exams">Start a practice test</Link>
                                <Link className={`underline ${styles.headerNavText}`} to="/recall-rush">Start Recall Rush</Link>
                            </div>
                        </section>
                    )}
                    <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Your study summary">
                        <SummaryCard
                            styles={styles}
                            label="Your streak"
                            value={`${summary.streak} ${summary.streak === 1 ? "day" : "days"}`}
                            description={summary.todayActivityCount ? "You studied today" : "Study today to keep it going"}
                            Icon={Flame}
                        />
                        <SummaryCard styles={styles} label="Finished sessions" value={summary.totalActivities} description={`In the ${RANGE_LABELS[trendRange]}`} Icon={CalendarDays} />
                        <SummaryCard styles={styles} label="Study time" value={formatStudyTime(summary.studyMinutesThisWeek)} description="Focus sessions this week" Icon={CalendarDays} />
                        <SummaryCard styles={styles} label="Best streak" value={`${summary.longestStreak} ${summary.longestStreak === 1 ? "day" : "days"}`} description="Your personal best" Icon={TrendingUp} />
                    </section>

                    <NotebookProgress
                        styles={styles}
                        notebooks={summary.notebooks}
                        insightState={insightState}
                        selectedNotebookId={selectedNotebookId}
                    />

                    <label className="flex items-center gap-2 text-sm">
                        <input
                            type="checkbox"
                            checked={includeFailedRuns}
                            onChange={(event) => setIncludeFailedRuns(event.target.checked)}
                            className={`h-4 w-4 rounded ${styles.studyFocusRing}`}
                        />
                        <span>Include failed attempts in scores</span>
                    </label>
                    <details className="space-y-4">
                        <summary className={`cursor-pointer rounded-sm text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 ${styles.studyFocusRing}`}>
                            See more about your study tools
                        </summary>
                        <div className="mt-4 space-y-5">
                            <ToolComparison styles={styles} tools={summary.tools} />
                            <section aria-label="Study tool summaries">
                                <h2 className="mb-3 text-base font-semibold">Details for each tool</h2>
                                <div className="grid gap-3 md:grid-cols-2">
                                    {TOOL_ORDER.map((toolId) => <ToolCard key={toolId} styles={styles} toolId={toolId} tool={summary.tools[toolId]} />)}
                                </div>
                            </section>
                        </div>
                    </details>
            </section>

            <section id="progress-panel-activity" role="tabpanel" aria-labelledby="progress-tab-activity" hidden={activeSection !== "activity"} className="space-y-5">
                    <section aria-label="Study summary" className={`flex flex-wrap gap-x-5 gap-y-2 border-b pb-4 text-sm ${styles.border}`}>
                        <span><span className={styles.secondaryText}>Days studied</span> · {summary.activeDays} in the {RANGE_LABELS[trendRange]}</span>
                        <span>
                            <span className={styles.secondaryText}>Busiest day</span> · {selectedActivity
                                ? `${dateLabel(selectedActivity.date, { weekday: "short", month: "short", day: "numeric" })} (${selectedActivity.total} sessions)`
                                : "No sessions yet"}
                        </span>
                    </section>
                    <ActivityHeatmap styles={styles} summary={summary} period={period} setPeriod={setPeriod} filter={filter} setFilter={setFilter} />
                    <details>
                        <summary className={`cursor-pointer rounded-sm text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 ${styles.studyFocusRing}`}>
                            Activity history
                        </summary>
                        <ActivityHistory
                            styles={styles}
                            activity={summary.recentActivity}
                            filter={filter}
                            statusFilter={historyStatusFilter}
                            setStatusFilter={setHistoryStatusFilter}
                        />
                    </details>
            </section>

            <section id="progress-panel-trends" role="tabpanel" aria-labelledby="progress-tab-trends" hidden={activeSection !== "trends"} className="space-y-5">
                    <section className="grid gap-4 lg:grid-cols-2" aria-label="Study trends">
                        <PerformanceTrend
                            styles={styles}
                            daily={{ items: chartDays, range: trendRange, setRange: setTrendRange }}
                            filter={filter}
                            setFilter={setFilter}
                        />
                        <WeekdayPattern styles={styles} weekdayCounts={summary.weekdayCounts} />
                    </section>
            </section>
        </main>
    );
}
