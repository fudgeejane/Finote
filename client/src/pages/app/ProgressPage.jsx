import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  BookOpen,
  BrainCircuit,
  CheckCircle2,
  ChevronDown,
  CircleAlert,
  CircleDashed,
  ClipboardCheck,
  Info,
  ListFilter,
  Puzzle,
  Sparkles,
  Target,
  Trophy,
} from "lucide-react";
import Styling from "../../components/theme/Styling";
import ActivityHeatMap from "../../components/utils/progress/ActivityHeatMap.tsx";
import {
  dateLabel,
  dateTimeLabel,
  useProgress,
  useProgressInsights,
} from "../../features/progress/useProgress";
import {
  getAttemptStatus,
  PASS_THRESHOLD,
} from "../../features/progress/progressSelectors";

const TOOL_META = {
  flashcards: {
    label: "Flashcards",
    color: "#3b82f6",
    bar: "bg-blue-500",
    icon: BookOpen,
  },
  mockExams: {
    label: "Mock Exams",
    color: "#8b5cf6",
    bar: "bg-violet-500",
    icon: ClipboardCheck,
  },
  recallRush: {
    label: "Recall Rush",
    color: "#f97316",
    bar: "bg-orange-500",
    icon: BrainCircuit,
  },
  matchingType: {
    label: "Matching Type",
    color: "#14b8a6",
    bar: "bg-teal-500",
    icon: Puzzle,
  },
};
const TOOL_ORDER = Object.keys(TOOL_META);
const TOOL_ATTEMPT_FIELDS = {
  flashcards: "sessions",
  mockExams: "total",
  recallRush: "attempts",
  matchingType: "attempts",
};
const RANGE_LABELS = {
  "7d": "last 7 days",
  "30d": "last 30 days",
  "90d": "last 90 days",
  all: "all time",
};
const MINIMUM_LOADING_DURATION_MS = 2000;
const PROGRESS_GRID_STYLE = {
  gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 18rem), 1fr))",
};

function Panel({
  styles,
  title,
  action,
  children,
  className = "",
  compact = false,
}) {
  return (
    <section
      className={`rounded-xl border ${compact ? "p-6" : "p-6 sm:p-5"} ${styles.border} ${styles.secondaryBg} ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold tracking-tight font-serif">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function dateKeyInZone(zone) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
    .formatToParts(new Date())
    .reduce((values, part) => ({ ...values, [part.type]: part.value }), {});
  return `${parts.year}-${parts.month}-${parts.day}`;
}
function shiftDate(value, offset) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + offset))
    .toISOString()
    .slice(0, 10);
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
    result.push(
      day
        ? {
            date: cursor,
            performance: day.scores,
            counts: day.counts,
            total: Object.values(day.counts).reduce(
              (total, count) => total + count,
              0,
            ),
          }
        : {
            date: cursor,
            performance: {
              flashcards: null,
              mockExams: null,
              recallRush: null,
              matchingType: null,
            },
            counts: {
              flashcards: 0,
              mockExams: 0,
              recallRush: 0,
              matchingType: 0,
            },
            total: 0,
          },
    );
  }
  return result;
}
function scoreStatus(value, hasData = true) {
  if (!hasData || value == null) return "muted";
  if (value >= PASS_THRESHOLD) return "green";
  if (value >= 50) return "amber";
  return "red";
}

function StatusBadge({ styles, value, hasData = true, label }) {
  const status = scoreStatus(value, hasData);
  const meta = {
    green: {
      text: label || "On track",
      icon: CheckCircle2,
      className:
        "border-green-500/30 bg-green-500/10 text-green-700 dark:text-green-300",
    },
    amber: {
      text: label || "Keep practicing",
      icon: CircleAlert,
      className:
        "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300",
    },
    red: {
      text: label || "Needs work",
      icon: CircleAlert,
      className:
        "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300",
    },
    muted: {
      text: label || "No sessions yet",
      icon: CircleDashed,
      className: `border ${styles.border} ${styles.secondaryText}`,
    },
  }[status];
  const Icon = meta.icon;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 text-xs font-semibold ${meta.className}`}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {meta.text}
    </span>
  );
}

function PerformanceTrend({
  styles,
  daily,
  trendRange,
  setTrendRange,
  visibleTools,
  setVisibleTools,
}) {
  const items = daily.items;
  const plot = { left: 48, right: 688, top: 24, bottom: 184 };
  const scoredDateIndices = [
    ...new Set(
      visibleTools.flatMap((tool) =>
        items.flatMap((day, index) =>
          Number.isFinite(day.performance[tool]) ? [index] : [],
        ),
      ),
    ),
  ].sort((a, b) => a - b);
  const compactTimeline =
    scoredDateIndices.length > 0 && scoredDateIndices.length <= 3;
  const xAt = (index) => {
    const compactIndex = scoredDateIndices.indexOf(index);
    if (compactTimeline && compactIndex >= 0)
      return (
        plot.left +
        (plot.right - plot.left) *
          (scoredDateIndices.length <= 1
            ? 0.5
            : compactIndex / (scoredDateIndices.length - 1))
      );
    return (
      plot.left +
      (items.length <= 1
        ? (plot.right - plot.left) / 2
        : ((plot.right - plot.left) * index) / (items.length - 1))
    );
  };
  const yAt = (value) => plot.bottom - (value / 100) * (plot.bottom - plot.top);
  const dateTicks = compactTimeline
    ? scoredDateIndices
    : [
        ...new Set([0, Math.floor((items.length - 1) / 2), items.length - 1]),
      ].filter((index) => items[index]);
  const scoredPoints = visibleTools.flatMap((tool) =>
    items.filter((day) => Number.isFinite(day.performance[tool])),
  );
  const toggleTool = (tool) =>
    setVisibleTools((current) =>
      current.includes(tool)
        ? current.filter((item) => item !== tool)
        : [...current, tool],
    );
  const hasScores = items.some((day) =>
    visibleTools.some((tool) => Number.isFinite(day.performance[tool])),
  );
  return (
    <Panel
      styles={styles}
      title="Performance over time"
      action={
        <label
          className={`flex items-center gap-2 text-xs ${styles.secondaryText}`}
        >
          <span>Range</span>
          <select
            value={trendRange}
            onChange={(event) => setTrendRange(event.target.value)}
            aria-label="Performance time range"
            className={`rounded-lg border px-2.5 py-1.5 text-sm ${styles.border} ${styles.primaryText} ${styles.secondaryBg} ${styles.studyFocusRing}`}
          >
            <option value="7d">7 days</option>
            <option value="30d">30 days</option>
            <option value="90d">90 days</option>
            <option value="all">All time</option>
          </select>
        </label>
      }
    >
      <div
        className="mt-3 flex flex-wrap items-center gap-2"
        aria-label="Toggle performance trend tools"
      >
        {TOOL_ORDER.map((tool) => {
          const active = visibleTools.includes(tool);
          return (
            <button
              key={tool}
              type="button"
              aria-pressed={active}
              onClick={() => toggleTool(tool)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition ${active ? "bg-slate-500/10" : "opacity-50"} ${styles.border} ${styles.studyFocusRing}`}
            >
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: TOOL_META[tool].color }}
              />
              {TOOL_META[tool].label}
            </button>
          );
        })}
        
      </div>
      <p className={`mt-3 text-sm ${styles.secondaryText}`}>
        This chart shows your daily performance for each study tool. Mock Exam points use automatically graded questions only when an attempt needs self-review. A passing score is {PASS_THRESHOLD}% or higher.
      </p>
      {hasScores ? (
        <>
          <div
            className="mt-4 w-full overflow-hidden"
            role="img"
            aria-label="Learning performance trend by study tool"
          >
            <svg viewBox="0 0 720 232" className="h-auto w-full">
              <desc>Daily study performance by tool</desc>
              {[0, 25, 50, 75, 100].map((value) => (
                <g key={value}>
                  <line
                    x1={plot.left}
                    x2={plot.right}
                    y1={yAt(value)}
                    y2={yAt(value)}
                    stroke="currentColor"
                    opacity="0.12"
                  />
                  <text
                    x="0"
                    y={yAt(value) + 4}
                    fontSize="10"
                    fill="currentColor"
                    opacity="0.62"
                  >
                    {value}%
                  </text>
                </g>
              ))}
              <line
                x1={plot.left}
                x2={plot.right}
                y1={yAt(PASS_THRESHOLD)}
                y2={yAt(PASS_THRESHOLD)}
                stroke="currentColor"
                strokeDasharray="5 5"
                opacity="0.45"
              />
              <text
                x={plot.right - 2}
                y={yAt(PASS_THRESHOLD) - 6}
                textAnchor="end"
                fontSize="9"
                fill="currentColor"
                opacity="0.65"
              >
                Passing score
              </text>
              {visibleTools.map((tool) => {
                const points = items.flatMap((day, index) =>
                  Number.isFinite(day.performance[tool])
                    ? [{ x: xAt(index), y: yAt(day.performance[tool]), day }]
                    : [],
                );
                return points.length ? (
                  <g key={tool}>
                    {points.length >= 2 && (
                      <polyline
                        points={points
                          .map((point) => `${point.x},${point.y}`)
                          .join(" ")}
                        fill="none"
                        stroke={TOOL_META[tool].color}
                        strokeWidth="2.5"
                        strokeLinejoin="round"
                        strokeLinecap="round"
                      />
                    )}
                    {points.map(({ x, y, day }) => (
                      <circle
                        key={`${tool}-${day.date}`}
                        cx={x}
                        cy={y}
                        r="4.5"
                        fill={TOOL_META[tool].color}
                        tabIndex="0"
                        aria-label={`${TOOL_META[tool].label}, ${dateLabel(day.date)}, ${day.performance[tool]} percent`}
                      >
                        <title>{`${TOOL_META[tool].label} Â· ${dateLabel(day.date)} Â· ${day.performance[tool]}%`}</title>
                      </circle>
                    ))}
                  </g>
                ) : null;
              })}
              {dateTicks.map((index) => (
                <text
                  key={items[index].date}
                  x={xAt(index)}
                  y="218"
                  textAnchor={
                    index === dateTicks[0]
                      ? "start"
                      : index === dateTicks.at(-1)
                        ? "end"
                        : "middle"
                  }
                  fontSize="10"
                  fill="currentColor"
                  opacity="0.8"
                >
                  {dateLabel(items[index].date, {
                    month: "short",
                    day: "numeric",
                  })}
                </text>
              ))}
            </svg>
          </div>
          {scoredPoints.length <= 3 && (
            <div className={`mt-4 flex min-h-[100px] w-full items-center justify-center gap-3 rounded-xl border border-dashed px-4 py-3 text-center ${styles.border} ${styles.secondaryBg}`}>
              <p
                className={`mt-2 flex items-center gap-1.5 text-xs ${styles.secondaryText}`}
              >
                <Info className="h-3.5 w-3.5" aria-hidden="true" />
                More sessions will make this trend clearer.
              </p>
            </div>
            
          )}
        </>
      ) : (
        <div className={`mt-4 flex min-h-[100px] w-full items-center justify-center gap-3 rounded-xl border border-dashed px-4 py-3 text-center ${styles.border} ${styles.secondaryBg}`}>
            <p className={`mt-4 text-sm ${styles.secondaryText}`}>
            No scores in this time range yet. Finish a study session to see your
            progress.
          </p>
        </div>
      )}
    </Panel>
  );
}

function getToolScore(toolId, tools = {}) {
  const metric =
    toolId === "flashcards"
      ? tools[toolId]?.score
      : toolId === "mockExams"
        ? tools[toolId]?.average
        : tools[toolId]?.averageAccuracy;
  return metric?.value;
}

function getToolAttemptCount(toolId, tools = {}) {
  return tools[toolId]?.[TOOL_ATTEMPT_FIELDS[toolId]] || 0;
}

function NotebookProgress({
  styles,
  notebooks,
  insightState,
  selectedNotebookId,
  tools = {},
  allTimeTools = tools,
  allTimeToolHistoryCounts = {},
  allTimeCompletedCount = 0,
  compact = false,
}) {
  if (compact) {
    const visibleNotebooks =
      selectedNotebookId === "all"
        ? notebooks
        : notebooks.filter(
            (notebook) => notebook.notebookId === selectedNotebookId,
          );
    const scores = TOOL_ORDER.map((toolId) => {
      return { tool: TOOL_META[toolId].label, score: getToolScore(toolId, allTimeTools) };
    })
      .filter((item) => item.score != null)
      .sort((a, b) => b.score - a.score);
    const triedAllTools = TOOL_ORDER.every((toolId) =>
      (allTimeToolHistoryCounts[toolId] ?? getToolAttemptCount(toolId, allTimeTools)) > 0
    );
    const canCompareTools = triedAllTools && scores.length > 1;
    const finishedSessions = allTimeCompletedCount || visibleNotebooks.reduce(
      (total, notebook) => total + (notebook.allTimeCompletedCount ?? notebook.completedCount ?? 0),
      0,
    );
    const average = scores.length
      ? Math.round(
          scores.reduce((total, item) => total + item.score, 0) / scores.length,
        )
      : null;
    const subjectLabel =
      selectedNotebookId === "all"
        ? "All subjects combined"
        : visibleNotebooks[0]?.notebookName || "Selected subject";
    return (
      <section
        className={`rounded-xl border p-6 ${styles.border} ${styles.secondaryBg}`}
        aria-labelledby="progress-overview-heading"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="progress-overview-heading"
              className="font-serif text-xl font-bold"
            >
              Overview
            </h2>
            <p className={`mt-1 text-sm ${styles.secondaryText}`}>
              {subjectLabel}
            </p>
          </div>
          <Target
            className={`h-5 w-5 ${styles.secondaryText}`}
            aria-hidden="true"
          />
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3 xl:grid-cols-4">
          {[
            ["All-time sessions", finishedSessions],
            ["All-time average", average == null ? "0" : `${average}%`],
            ["Strongest", canCompareTools ? scores[0]?.tool || "—" : "—"],
            ["Weakest", canCompareTools ? scores.at(-1)?.tool || "—" : "—"],
          ].map(([label, value]) => (
            <div
              key={label}
              className={`rounded-xl bg-slate-500/10 border ${styles.border} px-3 py-3 ${label === "Strongest" ? "text-teal-400" : label === "Weakest" ? "text-orange-400" : ""}`}
            >
              <p className={`text-xs ${styles.secondaryText}`}>{label}</p>
              <p className="mt-1 truncate text-lg font-bold">{value}</p>
            </div>
          ))}
        </div>
      </section>
    );
  }
  const visibleNotebooks =
    selectedNotebookId === "all"
      ? notebooks
      : notebooks.filter(
          (notebook) => notebook.notebookId === selectedNotebookId,
        );
  return (
    <section aria-labelledby="progress-overview-heading">
      <div className="mb-3 flex items-end justify-between gap-3">
        <div>
          <h2
            id="progress-overview-heading"
            className="text-xl font-bold tracking-tight"
          >
            Progress overview
          </h2>
          <p className={`mt-1 text-sm ${styles.secondaryText}`}>
            A quick look at each subject and what to practice next.
          </p>
        </div>
        <Trophy
          className={`h-5 w-5 ${styles.secondaryText}`}
          aria-hidden="true"
        />
      </div>
      {visibleNotebooks.length ? (
        <div className="grid items-start gap-2.5" style={PROGRESS_GRID_STYLE}>
          {visibleNotebooks.map((notebook) => {
            const recommendations =
              insightState.recommendationsByNotebook[notebook.notebookId] ||
              notebook.recommendations ||
              [];
            const toolHistoryCounts = notebook.allTimeToolHistoryCounts || {};
            const triedToolCount = TOOL_ORDER.filter(
              (toolId) => toolHistoryCounts[toolId] > 0,
            ).length;
            const hasEnoughData = triedToolCount === TOOL_ORDER.length;
            const scores = notebook.allTimeToolScores || notebook.toolScores || [];
            const sortedScores = [...scores].sort(
              (a, b) => b.score - a.score,
            );
            const canCompareTools = hasEnoughData && sortedScores.length > 1;
            const completedCount = notebook.allTimeCompletedCount ?? notebook.completedCount;
            const average = sortedScores.length
              ? Math.round(
                  sortedScores.reduce((sum, item) => sum + item.score, 0) /
                    sortedScores.length,
                )
              : null;
            const recommendation = recommendations[0];
            const recommendationText =
              typeof recommendation === "string"
                ? recommendation
                : recommendation?.text;
            const recommendationAction =
              typeof recommendation === "object" && recommendation !== null
                ? recommendation.action
                : null;
            return (
              <article
                key={notebook.notebookId}
                className={`rounded-xl border p-6 sm:p-5 ${styles.border} ${styles.secondaryBg}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-bold">
                      {notebook.notebookName}
                    </h3>
                    <p className={`mt-1 text-sm ${styles.secondaryText}`}>
                      {completedCount} all-time{" "}
                      {completedCount === 1 ? "session" : "sessions"}
                    </p>
                  </div>
                  <BookOpen
                    className={`h-5 w-5 ${styles.secondaryText}`}
                    aria-hidden="true"
                  />
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2 xl:grid-cols-4">
                  {[
                    ["All-time sessions", completedCount],
                    [
                      "All-time average",
                      average == null ? "—" : `${average}%`,
                    ],
                    ["Strongest", canCompareTools ? sortedScores[0]?.tool || "—" : "—"],
                    ["Weakest", canCompareTools ? sortedScores.at(-1)?.tool || "—" : "—"],
                  ].map(([label, value]) => (
                    <div
                      key={label}
                      className={`rounded-xl border px-3 py-2.5 ${styles.border}`}
                    >
                      <p
                        className={`text-[11px] font-semibold uppercase tracking-wide ${styles.secondaryText}`}
                      >
                        {label}
                      </p>
                      <p className="mt-1 truncate text-sm font-bold">{value}</p>
                    </div>
                  ))}
                </div>
                {!hasEnoughData ? (
                  <div
                    className={`mt-4 rounded-xl border p-3.5 ${styles.border} bg-slate-500/5`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-sm font-semibold">
                        {triedToolCount} / {TOOL_ORDER.length} tools tried to
                        unlock study tips
                      </p>
                      <Sparkles
                        className={`h-4 w-4 ${styles.secondaryText}`}
                        aria-hidden="true"
                      />
                    </div>
                    <div
                      className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"
                      role="progressbar"
                      aria-label="Study tools tried to unlock study tips"
                      aria-valuenow={triedToolCount}
                      aria-valuemin="0"
                      aria-valuemax={TOOL_ORDER.length}
                    >
                      <div
                        className="h-full rounded-full bg-blue-600"
                        style={{
                          width: `${(triedToolCount / TOOL_ORDER.length) * 100}%`,
                        }}
                      />
                    </div>
                    <Link
                      to="/recall-rush"
                      className={`mt-3 inline-flex rounded-lg px-3 py-2 text-xs font-semibold ${styles.buttonBlue} ${styles.studyFocusRing}`}
                    >
                      Practice Recall Rush
                    </Link>
                  </div>
                ) : (
                  <div
                    className={`mt-4 rounded-xl border p-3.5 ${styles.border} ${styles.studyInfo}`}
                  >
                    <div className="flex items-start gap-2.5">
                      <Sparkles
                        className="mt-0.5 h-5 w-5 shrink-0"
                        aria-hidden="true"
                      />
                      <div>
                        <p className="text-sm font-bold">Study tips</p>
                        <p className="mt-1 text-sm">
                          {recommendationText ||
                            (sortedScores.at(-1)
                              ? `Spend a little more time on ${sortedScores.at(-1).tool}.`
                              : "Keep practicing to unlock a personalized tip.")}
                        </p>
                        {typeof recommendationAction?.label === "string" &&
                        typeof recommendationAction.href === "string" ? (
                          <Link
                            to={recommendationAction.href}
                            className={`mt-3 inline-flex rounded-lg px-3 py-2 text-xs font-semibold ${styles.buttonBlue} ${styles.studyFocusRing}`}
                          >
                            {recommendationAction.label}
                          </Link>
                        ) : (
                          <Link
                            to="/recall-rush"
                            className={`mt-3 inline-flex rounded-lg px-3 py-2 text-xs font-semibold ${styles.buttonBlue} ${styles.studyFocusRing}`}
                          >
                            Practice Recall Rush
                          </Link>
                        )}
                      </div>
                    </div>
                  </div>
                )}
                {sortedScores.length > 0 && (
                  <div className="mt-4 grid gap-2 sm:grid-cols-2">
                    {sortedScores.map((item) => (
                      <div
                        key={item.toolId}
                        className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 ${styles.border}`}
                      >
                        <span className="min-w-0 truncate text-sm font-medium">
                          {item.tool}
                        </span>
                        <span className="flex items-center gap-2">
                          <span className="sr-only">
                            {scoreStatus(item.score)} status
                          </span>
                          <StatusBadge
                            styles={styles}
                            value={item.score}
                            label={`${Math.min(100, Math.max(0, item.score))}%`}
                          />
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      ) : (
        <p
          className={`rounded-xl border p-6 text-sm ${styles.border} ${styles.secondaryText}`}
        >
          Create a subject to start tracking progress.
        </p>
      )}
      {insightState.status === "error" &&
        visibleNotebooks.some((item) => item.completedCount >= 3) && (
          <p role="alert" className={`mt-3 text-xs ${styles.studyDanger}`}>
            Finnieâ€™s suggestions are unavailable.{" "}
            <button
              type="button"
              onClick={insightState.retry}
              className="ml-1 underline"
            >
              Try again
            </button>
          </p>
        )}
    </section>
  );
}

function PracticeNext({ styles, tools, toolHistoryCounts = {}, insightState }) {
  const triedAllTools = TOOL_ORDER.every((toolId) =>
    (toolHistoryCounts[toolId] ?? getToolAttemptCount(toolId, tools)) > 0
  );
  const scoredTools = TOOL_ORDER.map((toolId) => {
    return {
      toolId,
      tool: TOOL_META[toolId].label,
      score: getToolScore(toolId, tools),
    };
  })
    .filter((item) => Number.isFinite(item.score))
    .sort((first, second) => second.score - first.score);
  const canCompareTools = triedAllTools && scoredTools.length > 1;
  const strongestMetric = canCompareTools ? scoredTools[0] : null;
  const weakestTool = canCompareTools ? scoredTools.at(-1) : null;
  const strongestNotebook = Object.entries(
    insightState.doingBestByNotebook,
  )
    .filter(([, doingBest]) => Number.isFinite(doingBest?.score))
    .sort(([, first], [, second]) => second.score - first.score)[0];
  const notebookId = strongestNotebook?.[0];
  const aiStrongestTool = strongestNotebook?.[1];
  const insight = notebookId
    ? insightState.insightsByNotebook[notebookId]
    : null;
  const recommendations = notebookId
    ? insightState.recommendationsByNotebook[notebookId] || []
    : [];
  const practiceAction = recommendations[0]?.action;

  return (
    <section
      className={`rounded-xl border p-6 ${styles.border} ${styles.secondaryBg}`}
    >
      <h2 className="font-serif text-lg font-bold">Practice next</h2>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3">
          <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
            You excel at
          </p>
          {strongestMetric ? (
            <>
              <p className="mt-2 truncate text-sm font-bold">
                {strongestMetric.tool}
              </p>
              <p className="mt-1 text-xs text-emerald-700 dark:text-emerald-300">
                {strongestMetric.score}% score
              </p>
            </>
          ) : (
            <p className={`mt-2 text-xs ${styles.secondaryText}`}>
              {triedAllTools
                ? "More scored results are needed to compare"
                : "Try every study tool to compare"}
            </p>
          )}
        </div>

        <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-3">
          <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">
            Room to improve
          </p>
          {weakestTool ? (
            <>
              <p className="mt-2 truncate text-sm font-bold">
                {weakestTool.tool}
              </p>
              <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">
                {weakestTool.score}% score
              </p>
            </>
          ) : (
            <p className={`mt-2 text-xs ${styles.secondaryText}`}>
              {triedAllTools
                ? "More scored results are needed to compare"
                : "Try every study tool to compare"}
            </p>
          )}
        </div>
      </div>

      <div className={`mt-4 border-t pt-4 ${styles.border}`}>
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          Finnie’s insight
        </h3>
        <p className={`mt-2 text-sm leading-6 ${styles.secondaryText}`}>
          {insight ||
            (insightState.status === "error"
              ? "Finnie could not prepare your personalized insight. Try again under Suggestions."
              : aiStrongestTool
                ? `You’re performing strongest in ${aiStrongestTool.tool}. Keep practicing this tool to build on your progress.`
                : "Complete a session with each study tool in the same subject to unlock a personalized insight.")}
        </p>
      </div>

      <div className={`mt-4 border-t pt-4 ${styles.border}`}>
        <h3 className="text-sm font-semibold">Suggestions</h3>
        {recommendations.length ? (
          <>
            <ul className={`mt-2 list-inside list-disc space-y-1 text-sm ${styles.secondaryText}`}>
              {recommendations.map((recommendation, index) => (
                <li key={`${notebookId}-${index}`}>
                  {recommendation.text}
                </li>
              ))}
            </ul>
            {practiceAction && (
              <Link
                to={practiceAction.href}
                className={`mt-6 inline-flex rounded-lg px-4 py-2 text-sm font-semibold ${styles.buttonPrimary}`}
              >
                {practiceAction.label}
              </Link>
            )}
          </>
        ) : insightState.status === "loading" ? (
          <p className={`mt-2 text-sm ${styles.secondaryText}`}>
            Finnie is preparing suggestions from your strongest results.
          </p>
        ) : insightState.status === "error" ? (
          <p role="alert" className={`mt-2 text-sm ${styles.studyDanger}`}>
            Finnie’s suggestions are unavailable.{" "}
            <button
              type="button"
              onClick={insightState.retry}
              className="underline"
            >
              Try again
            </button>
          </p>
        ) : (
          <p className={`mt-2 text-sm ${styles.secondaryText}`}>
            Try Flashcards, Mock Exams, Recall Rush, and Matching Type in the same subject to unlock tailored suggestions.
          </p>
        )}
      </div>
    </section>
  );
}
function ToolScoreRail({ styles, tools = {} }) {
  return (
    <section
      className={`rounded-xl border p-5 ${styles.border} ${styles.secondaryBg}`}
      aria-labelledby="tool-scores-heading"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="tool-scores-heading" className="font-serif text-lg font-bold">
            Scores by study tool
          </h2>
          <p className={`mt-1 text-xs ${styles.secondaryText}`}>
            Passing score is {PASS_THRESHOLD}%.
          </p>
        </div>
        <Target
          className={`h-5 w-5 ${styles.secondaryText}`}
          aria-hidden="true"
        />
      </div>
      <div className="mt-4 space-y-2">
        {TOOL_ORDER.map((toolId) => {
          const metric =
            toolId === "flashcards"
              ? tools[toolId]?.score
              : toolId === "mockExams"
                ? tools[toolId]?.average
                : tools[toolId]?.averageAccuracy;
          return (
            <div
              key={toolId}
              className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 ${styles.border}`}
            >
              <span className="flex min-w-0 items-center gap-2">
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: TOOL_META[toolId].color }}
                />
                <span className="truncate text-sm">
                  {TOOL_META[toolId].label}
                </span>
              </span>
              {metric?.value == null ? (
                <span className={`text-xs ${styles.secondaryText}`}>
                  No data
                </span>
              ) : (
                <span className="flex flex-col items-end gap-1">
                  <StatusBadge
                    styles={styles}
                    value={metric.value}
                    label={`${metric.value}%`}
                  />
                  {toolId === "flashcards" && (
                    <span className={`text-xs ${styles.secondaryText}`}>
                      {tools.flashcards.pointsEarned} / {tools.flashcards.pointsPossible} pts
                    </span>
                  )}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
function AttemptStatusLabel({ status }) {
  const outcome = getAttemptStatus(status);
  const label = {
    completed: "Completed",
    failed: "Failed",
    abandoned: "Abandoned",
  }[outcome];
  const color = {
    completed:
      "border-green-500/30 bg-green-500/10 text-green-700 dark:text-green-300",
    failed:
      "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300",
    abandoned:
      "border-slate-500/30 bg-slate-500/10 text-slate-700 dark:text-slate-300",
  }[outcome];
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${color}`}
    >
      {label}
    </span>
  );
}
function ActivityHistory({ styles, activity, statusFilter, setStatusFilter }) {
  const [showAll, setShowAll] = useState(false);
  const filtered = activity.filter(
    (item) =>
      statusFilter === "all" || getAttemptStatus(item.status) === statusFilter,
  );
  const visible = showAll ? filtered : filtered.slice(0, 5);
  return (
    <section aria-label="Study activity history">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <p className={`text-sm ${styles.secondaryText}`}>
          Your latest sessions, with details available on demand.
        </p>
        <label className="flex items-center gap-2 text-sm">
          <ListFilter
            className={`h-4 w-4 ${styles.secondaryText}`}
            aria-hidden="true"
          />
          <span className="sr-only">Status</span>
          <select
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value);
              setShowAll(false);
            }}
            aria-label="Filter activity history by status"
            className={`rounded-lg border px-2.5 py-1.5 ${styles.border} ${styles.secondaryBg} ${styles.primaryText} ${styles.studyFocusRing}`}
          >
            <option value="all">All statuses</option>
            <option value="completed">Completed</option>
            <option value="failed">Failed</option>
            <option value="abandoned">Abandoned</option>
          </select>
        </label>
      </div>
      {visible.length ? (
        <ol className={`divide-y ${styles.divide}`}>
          {visible.map((item) => {
            const Icon = TOOL_META[item.type]?.icon || Activity;
            const outcome = getAttemptStatus(item.status);
            const score =
              outcome === "completed" && item.score != null
                ? `${item.score}%`
                : "—";
            return (
              <li key={item.id} className="py-3">
                <details className="group">
                  <summary
                    className={`flex cursor-pointer list-none items-center justify-between gap-3 rounded-lg p-2 ${styles.secondaryBgHover} ${styles.studyFocusRing}`}
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-slate-500/10">
                        <Icon
                          className="h-4 w-4"
                          style={{ color: TOOL_META[item.type]?.color }}
                          aria-hidden="true"
                        />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-bold">
                          {item.notebookName ||
                            item.title ||
                            "Subject unavailable"}
                        </span>
                        <span
                          className={`mt-0.5 block truncate text-xs ${styles.secondaryText}`}
                        >
                          {TOOL_META[item.type]?.label || "Study session"} -{" "}
                          {dateTimeLabel(item.occurredAt)}
                        </span>
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      <AttemptStatusLabel status={item.status} />
                      {item.awaitingReview && (
                        <span className="hidden rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs font-semibold text-amber-800 dark:text-amber-300 sm:inline-flex">
                          Awaiting review
                        </span>
                      )}
                      <span
                        className={`min-w-10 text-right text-sm font-semibold ${score === "—" ? styles.secondaryText : ""}`}
                      >
                        {score}
                      </span>
                      <ChevronDown
                        className="hidden h-4 w-4 sm:block"
                        aria-hidden="true"
                      />
                    </span>
                  </summary>
                  <div
                    className={`ml-12 mt-2 rounded-lg bg-slate-500/5 p-3 text-xs ${styles.secondaryText}`}
                  >
                    <dl className="grid grid-cols-2 gap-x-3 gap-y-2">
                      {Object.entries(item.result || {})
                        .filter(
                          ([key, value]) => key !== "pairs" && value != null,
                        )
                        .map(([key, value]) => {
                          const label = {
                            cardsReviewed: "Cards",
                            gotIt: "Got it",
                            reviewAgain: "Review again",
                            pointsEarned: "Points earned",
                            pointsPossible: "Points possible",
                            skipped: "Skipped",
                          }[key] || key.replaceAll(/([A-Z])/g, " $1");
                          return (
                            <div key={key} className="flex justify-between gap-2">
                              <dt>{label}</dt>
                              <dd className="text-right font-semibold">
                                {String(value)}
                              </dd>
                            </div>
                          );
                        })}
                    </dl>
                    {item.details?.cardResults?.length > 0 && (
                      <p className="mt-2">
                        Saved card ratings:{" "}
                        {item.details.cardResults
                          .map((card) => card.rating)
                          .join(", ")}
                      </p>
                    )}
                    {item.details?.missedTerms?.length > 0 && (
                      <p className="mt-2">
                        Missed terms:{" "}
                        {item.details.missedTerms
                          .map((term) =>
                            typeof term === "string" ? term : term.term,
                          )
                          .filter(Boolean)
                          .join(", ")}
                      </p>
                    )}
                    {(item.type === "mockExams"
                      ? !Number.isFinite(item.result?.correctCount) ||
                        !Number.isFinite(item.result?.questionCount)
                      : item.detailAvailable !== true) && (
                      <p className="mt-2">
                        Detailed stats unavailable for older sessions.
                      </p>
                    )}
                  </div>
                </details>
              </li>
            );
          })}
        </ol>
      ) : (
        <div className={`mt-4 flex min-h-[100px] w-full items-center justify-center gap-3 rounded-xl border border-dashed px-4 py-3 text-center ${styles.border} ${styles.secondaryBg}`}>
            <p className={`mt-3 text-sm ${styles.secondaryText}`}>
            No sessions found. Try changing your filter.
          </p>
        </div>
      )}
      {filtered.length > 5 && (
        <button
          type="button"
          onClick={() => setShowAll((value) => !value)}
          aria-expanded={showAll}
          className={`mt-3 text-sm font-semibold underline ${styles.headerNavText} ${styles.studyFocusRing}`}
        >
          {showAll ? "Show fewer" : `View all ${filtered.length} sessions`}
        </button>
      )}
    </section>
  );
}

function ProgressSkeletonBlock({ className = "" }) {
  return (
    <span
      aria-hidden="true"
      className={`block motion-safe:animate-pulse rounded bg-current/10 ${className}`}
    />
  );
}

function ProgressPageSkeleton({ styles }) {
  const panelClass = `rounded-xl border p-5 sm:p-6 ${styles.border} ${styles.secondaryBg}`;

  return (
    <main
      className={`mx-auto w-full max-w-7xl space-y-2.5 ${styles.primaryText}`}
      aria-busy="true"
    >
      <header>
        <h1 className={styles.pageHeaderText}>Your study progress</h1>
        <p className={styles.pageSubheadText}>
          Track your performance and see what to practice next.
        </p>
      </header>

      <div
        role="status"
        aria-label="Loading progress and Finnie insights"
        className="mt-6"
      >
        <span className="sr-only">Loading progress and Finnie insights…</span>
        <div
          aria-hidden="true"
          className="grid items-start gap-2.5 lg:grid-cols-[minmax(0,2fr)_minmax(20rem,1fr)]"
        >
          <div className="min-w-0 space-y-2.5">
            <section className={`sticky top-2 flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3 shadow-sm ${styles.border} ${styles.secondaryBg}`}>
              <ProgressSkeletonBlock className="h-9 w-48 rounded-lg" />
              <ProgressSkeletonBlock className="h-4 w-36" />
            </section>

            <section className={panelClass}>
              <ProgressSkeletonBlock className="h-5 w-28" />
              <ProgressSkeletonBlock className="mt-2 h-3 w-40" />
              <div className="mt-5 grid grid-cols-2 gap-3 xl:grid-cols-4">
                {Array.from({ length: 4 }, (_, index) => (
                  <div
                    key={index}
                    className={`rounded-xl border p-3 ${styles.border}`}
                  >
                    <ProgressSkeletonBlock className="h-3 w-24" />
                    <ProgressSkeletonBlock className="mt-3 h-6 w-20" />
                  </div>
                ))}
              </div>
            </section>

            <section className={panelClass}>
              <div className="flex items-center justify-between gap-3">
                <ProgressSkeletonBlock className="h-5 w-44" />
                <ProgressSkeletonBlock className="h-8 w-24 rounded-lg" />
              </div>
              <ProgressSkeletonBlock className="mt-5 h-56 w-full rounded-lg" />
            </section>

            <section className={panelClass}>
              <ProgressSkeletonBlock className="h-5 w-48" />
              <div className="mt-5 space-y-4">
                {Array.from({ length: 4 }, (_, index) => (
                  <div key={index} className="flex items-center gap-3">
                    <ProgressSkeletonBlock className="h-9 w-9 shrink-0 rounded-xl" />
                    <div className="min-w-0 flex-1">
                      <ProgressSkeletonBlock className="h-3 w-1/3" />
                      <ProgressSkeletonBlock className="mt-2 h-3 w-1/2" />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <aside className="min-w-0 space-y-2.5">
            <section className={panelClass}>
              <ProgressSkeletonBlock className="h-5 w-28" />
              <div className="mt-4 grid grid-cols-2 gap-3">
                <ProgressSkeletonBlock className="h-20 rounded-xl" />
                <ProgressSkeletonBlock className="h-20 rounded-xl" />
              </div>
              <ProgressSkeletonBlock className="mt-5 h-4 w-32" />
              <ProgressSkeletonBlock className="mt-3 h-3 w-full" />
              <ProgressSkeletonBlock className="mt-2 h-3 w-4/5" />
              <ProgressSkeletonBlock className="mt-5 h-9 w-32 rounded-lg" />
            </section>

            <section className={panelClass}>
              <ProgressSkeletonBlock className="h-5 w-36" />
              <div className="mt-5 grid grid-cols-7 gap-1.5">
                {Array.from({ length: 35 }, (_, index) => (
                  <ProgressSkeletonBlock key={index} className="aspect-square" />
                ))}
              </div>
              <ProgressSkeletonBlock className="mt-4 h-3 w-2/3" />
            </section>

            <section className={panelClass}>
              <ProgressSkeletonBlock className="h-5 w-40" />
              <div className="mt-4 space-y-2">
                {Array.from({ length: 4 }, (_, index) => (
                  <ProgressSkeletonBlock key={index} className="h-10 rounded-lg" />
                ))}
              </div>
            </section>
          </aside>
        </div>
      </div>
    </main>
  );
}

function useMinimumLoadingDuration(isLoading, minimumDurationMs) {
  const [minimumDurationElapsed, setMinimumDurationElapsed] = useState(true);
  const loadingCycle = useRef({ active: false, startedAt: 0 });

  useEffect(() => {
    if (isLoading) {
      if (!loadingCycle.current.active) {
        loadingCycle.current = { active: true, startedAt: Date.now() };
        setMinimumDurationElapsed(false);
      }
      return undefined;
    }

    if (!loadingCycle.current.active) {
      setMinimumDurationElapsed(true);
      return undefined;
    }

    const elapsed = Date.now() - loadingCycle.current.startedAt;
    const remaining = Math.max(0, minimumDurationMs - elapsed);
    loadingCycle.current.active = false;
    const timeout = window.setTimeout(
      () => setMinimumDurationElapsed(true),
      remaining,
    );
    return () => window.clearTimeout(timeout);
  }, [isLoading, minimumDurationMs]);

  return isLoading || !minimumDurationElapsed;
}

export default function ProgressPage() {
  const styles = Styling();
  const [selectedNotebookId, setSelectedNotebookId] = useState("all");
  const [trendRange, setTrendRange] = useState("30d");
  const [includeFailedRuns, setIncludeFailedRuns] = useState(true);
  const [historyStatusFilter, setHistoryStatusFilter] = useState("all");
  const [visibleTrendTools, setVisibleTrendTools] = useState(TOOL_ORDER);
  const [heatmapYear, setHeatmapYear] = useState(() => {
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    return dateKeyInZone(timezone).slice(0, 4);
  });
  const logic = useProgress({
    notebookId: selectedNotebookId,
    year: Number(heatmapYear),
    range: trendRange,
    tool: "all",
    includeFailedRuns,
  });
  const insightState = useProgressInsights(
    logic.status === "success",
    selectedNotebookId,
  );
  const insightsLoading =
    logic.status === "success" && insightState.status === "loading";
  const showLoading = useMinimumLoadingDuration(
    logic.status === "loading" || insightsLoading,
    MINIMUM_LOADING_DURATION_MS,
  );
  if (showLoading) return <ProgressPageSkeleton styles={styles} />;
  if (logic.status === "error")
    return (
      <main
        className={`mx-auto w-full max-w-7xl space-y-3 ${styles.primaryText}`}
      >
        <h1 className="text-2xl font-bold">Learning Progress</h1>
        <p role="alert" className={styles.studyDanger}>
          Your progress could not be loaded: {logic.error}
        </p>
        <button
          type="button"
          onClick={logic.retry}
          className={`rounded-lg px-4 py-2 ${styles.buttonBlue} ${styles.studyFocusRing}`}
        >
          Retry
        </button>
      </main>
    );
  const { summary } = logic;
  const chartDays = getTrendDays(trendRange, summary);
  const notebookOptions = [
    { id: "all", label: "All subjects" },
    ...logic.notebooks
      .map((notebook) => ({
        id: notebook.id || notebook._id || notebook.notebookId,
        label: notebook.name || notebook.notebookName,
      }))
      .filter((notebook) => notebook.id && notebook.label),
  ];
  const heatmapSessions = summary.recentActivity.flatMap((item) => {
    const tool = TOOL_META[item.type]?.label;
    return tool
      ? [
          {
            id: item.id,
            tool,
            subject: item.notebookId,
            finishedAt: item.occurredAt,
            status: item.status === "completed" ? "Completed" : "Abandoned",
            href: item.href,
          },
        ]
      : [];
  });
  return (
    <main
      className={`mx-auto w-full max-w-7xl space-y-2.5 ${styles.primaryText}`}
    >
      <header>
        <div>
          <h1 className={styles.pageHeaderText}>
            Your study progress
          </h1>
          <p className={styles.pageSubheadText}>
            Track your performance and see what to practice next.
          </p>
        </div>
      </header>
      
      <div className="grid items-start gap-2.5 lg:grid-cols-[minmax(0,2fr)_minmax(20rem,1fr)] mt-6">
        <div className="min-w-0 space-y-2.5">
            <section
        aria-label="Progress filters"
        className={`sticky top-2 z-10 flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3 shadow-sm backdrop-blur ${styles.border} ${styles.secondaryBg}`}
      >
        <label
          htmlFor="progress-notebook"
          className="flex items-center gap-2 text-sm font-semibold"
        >
          <span>Subject</span>
          <select
            id="progress-notebook"
            value={selectedNotebookId}
            onChange={(event) => setSelectedNotebookId(event.target.value)}
            className={`min-w-40 cursor-pointer rounded-lg border text-sm font-semibold px-4 py-2 ${styles.input}`}
          >
            {notebookOptions.map((notebook) => (
              <option key={notebook.id} value={notebook.id}>
                {notebook.label}
              </option>
            ))}
          </select>
        </label>
        <label
          className={`flex items-center gap-2 text-xs ${styles.secondaryText}`}
        >
          <input
            type="checkbox"
            checked={includeFailedRuns}
            onChange={(event) => setIncludeFailedRuns(event.target.checked)}
            aria-label="Include failed attempts in scores"
            className={`h-3.5 w-3.5 rounded ${styles.studyAccent} ${styles.studyFocusRing}`}
          />
          <span>Include failed attempts</span>
        </label>
      </section>
          <NotebookProgress
            compact
            styles={styles}
            notebooks={summary.notebooks}
            insightState={insightState}
            selectedNotebookId={selectedNotebookId}
            tools={summary.tools}
            allTimeTools={summary.allTimeTools}
            allTimeToolHistoryCounts={summary.allTimeToolHistoryCounts}
            allTimeCompletedCount={summary.allTimeCompletedCount}
          />
          {summary.totalActivities === 0 && (
            <section
              className={`rounded-xl border p-6 ${styles.border} ${styles.secondaryBg}`}
              aria-label="No activity for selected subject"
            >
              <h2 className="text-lg font-bold tracking-tight font-serif">
                {summary.lastStudiedAt
                  ? `No sessions for ${summary.subject.name} in the ${RANGE_LABELS[trendRange]}`
                  : `No study sessions for ${summary.subject.name} yet`}
              </h2>
              <p className={`mt-2 mb-6 text-sm ${styles.secondaryText}`}>
                Pick a study tool to get started. Your results will show up
                here.
              </p>
              <div className="flex flex-wrap gap-1.5 text-sm">
                <Link
                  className={`text-sm font-semibold rounded-lg px-4 py-2 ${styles.buttonFrost}`}
                  to="/flashcards"
                >
                  Flashcards
                </Link>
                <Link
                  className={`text-sm font-semibold rounded-lg px-4 py-2 ${styles.buttonFrost}`}
                  to="/mock-exams"
                >
                  Mock Exam
                </Link>
                <Link
                  className={`text-sm font-semibold rounded-lg px-4 py-2 ${styles.buttonFrost}`}
                  to="/recall-rush"
                >
                  Recall Rush
                </Link>
                <Link
                  className={`text-sm font-semibold rounded-lg px-4 py-2 ${styles.buttonFrost}`}
                  to="/matching-type"
                >
                  Matching Type
                </Link>
              </div>
            </section>
          )}
          <PerformanceTrend
            styles={styles}
            daily={{ items: chartDays }}
            trendRange={trendRange}
            setTrendRange={setTrendRange}
            visibleTools={visibleTrendTools}
            setVisibleTools={setVisibleTrendTools}
          />
          <Panel styles={styles} title="Recent study activity">
            <div id="recent-study-activity">
              <ActivityHistory
                styles={styles}
                activity={summary.recentActivity}
                statusFilter={historyStatusFilter}
                setStatusFilter={setHistoryStatusFilter}
              />
            </div>
          </Panel>
        </div>
        <aside className="min-w-0 space-y-2.5" aria-label="Progress details">
          <PracticeNext
            styles={styles}
            tools={summary.allTimeTools}
            toolHistoryCounts={summary.allTimeToolHistoryCounts}
            insightState={insightState}
          />
          <ActivityHeatMap
            sessions={heatmapSessions}
            activityByDay={summary.activityByDay}
            selectedSubject={selectedNotebookId}
            includeFailedAttempts={includeFailedRuns}
            year={heatmapYear}
            onYearChange={setHeatmapYear}
            onRetry={logic.retry}
          />
        <ToolScoreRail styles={styles} tools={summary.tools} />
        </aside>
      </div>
    </main>
  );
}
