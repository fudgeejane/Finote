import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../../auth/AuthContext";
import { filterByNotebook } from "./progressSelectors";

const EMPTY_COUNTS = { flashcards: 0, mockExams: 0, recallRush: 0, matchingType: 0 };
const EMPTY_SCORES = { flashcards: null, mockExams: null, recallRush: null, matchingType: null };

export function toDate(value) {
    return /^\d{4}-\d{2}-\d{2}$/.test(value)
        ? new Date(`${value}T12:00:00`)
        : new Date(value);
}

export function dateLabel(value, options = { month: "short", day: "numeric", year: "numeric" }) {
    return new Intl.DateTimeFormat(undefined, options).format(toDate(value));
}

export function dateTimeLabel(value) {
    return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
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

function toMetric(metric) {
    return {
        value: metric?.value ?? null,
        numerator: metric?.numerator ?? 0,
        denominator: metric?.denominator ?? 0,
    };
}

function toPageTools(tools = {}) {
    return {
        flashcards: {
            ...tools.flashcards,
            score: toMetric(tools.flashcards?.score ?? tools.flashcards?.gotItRate),
            gotItRate: toMetric(tools.flashcards?.gotItRate),
            recent: [],
        },
        mockExams: {
            ...tools.mockExams,
            average: toMetric(tools.mockExams?.average),
            recent: [],
        },
        recallRush: {
            ...tools.recallRush,
            averageAccuracy: toMetric(tools.recallRush?.averageAccuracy),
            passRate: toMetric(tools.recallRush?.passRate),
            recent: [],
        },
        matchingType: {
            ...tools.matchingType,
            averageAccuracy: toMetric(tools.matchingType?.averageAccuracy),
            recent: [],
        },
    };
}

function toPageSummary(progress, notebookId) {
    const trendByDate = new Map(progress.trend.map((day) => [day.date, day]));
    const activityByDay = progress.heatmapDays.map((day) => {
        const trend = trendByDate.get(day.date);
        return {
            date: day.date,
            total: day.count,
            counts: day.counts || EMPTY_COUNTS,
            averagePerformance: null,
            performanceAttempts: 0,
            performance: trend?.scores || EMPTY_SCORES,
        };
    });
    const history = filterByNotebook(progress.history.items, notebookId).map((item) => ({
        ...item,
        type: item.tool,
        detail: item.awaitingReview
            ? "Awaiting review"
            : item.score == null
                ? item.status.charAt(0).toUpperCase() + item.status.slice(1)
                : `${item.score}%`,
    }));
    const notebookList = filterByNotebook(progress.notebooks, notebookId);
    const selectedDays = progress.trend.map((day) => ({
        ...day,
        total: Object.values(day.counts).reduce((total, count) => total + count, 0),
    }));
    const mostActiveDay = selectedDays.reduce((best, day) => !best || day.total > best.total ? day : best, null);
    const bestPerformanceDay = progress.trend.reduce((best, day) => {
        if (progress.tool === "all") return best;
        const value = day.scores[progress.tool];
        if (!Number.isFinite(value)) return best;
        return value != null && (!best || value > best.value) ? { date: day.date, value } : best;
    }, null);

    return {
        subject: progress.subject,
        range: progress.range,
        tool: progress.tool,
        includeFailed: progress.includeFailed,
        timezone: progress.timezone,
        streak: progress.currentStreak,
        longestStreak: progress.longestStreak,
        activeDays: selectedDays.length,
        totalActivities: progress.completedCount,
        lastStudiedAt: progress.subject.lastStudiedAt,
        todayActivityCount: activityByDay.find((day) => day.date === dateKeyInZone(progress.timezone))?.total || 0,
        sessionsThisWeek: progress.sessionsThisWeek,
        studyMinutesThisWeek: progress.studyMinutesThisWeek,
        overallAccuracy: progress.overallAccuracy,
        passThreshold: progress.passThreshold,
        mostActiveDay,
        bestPerformanceDay,
        notebooks: notebookList,
        allTimeCompletedCount: progress.allTimeCompletedCount || 0,
        allTimeToolHistoryCounts: progress.allTimeToolHistoryCounts || EMPTY_COUNTS,
        allTimeTools: toPageTools(progress.allTimeToolMetrics),
        tools: toPageTools(progress.toolMetrics),
        days: activityByDay.filter((day) => day.date >= progress.week.start && day.date <= progress.week.end).map((day) => ({
            ...day,
            weekday: new Intl.DateTimeFormat(undefined, { weekday: "long", timeZone: "UTC" })
                .format(new Date(`${day.date}T12:00:00Z`)),
            active: day.total > 0,
        })),
        activityByDay,
        trend: progress.trend,
        weekdayCounts: progress.weekdayCounts,
        recentActivity: history,
        history: progress.history,
        heatmapDays: progress.heatmapDays,
        week: progress.week,
        insights: progress.insights,
    };
}

export function useProgress({
    notebookId = "all",
    year,
    range = "30d",
    tool = "all",
    includeFailedRuns = true,
    historyCursor = "",
} = {}) {
    const { apiRequest, user } = useAuth();
    const [revision, setRevision] = useState(0);
    const [result, setResult] = useState({ key: "", summary: null, notebooks: [], status: "loading", error: "" });
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    const requestKey = JSON.stringify([user?.id || "", notebookId, year, range, tool, includeFailedRuns, historyCursor, timezone, revision]);

    const retry = useCallback(() => {
        setRevision((value) => value + 1);
    }, []);

    useEffect(() => {
        let active = true;
        const params = new URLSearchParams({
            notebookId,
            year: String(year),
            range,
            tool,
            includeFailed: String(includeFailedRuns),
            historyLimit: "50",
            timezone,
        });
        if (historyCursor) params.set("historyCursor", historyCursor);
        Promise.all([
            apiRequest("/notebooks"),
            apiRequest(`/learning-activity/progress?${params.toString()}`),
        ]).then(([notebookResponse, progress]) => {
            if (!active) return;
            setResult({
                key: requestKey,
                summary: toPageSummary(progress, notebookId),
                notebooks: notebookResponse.notebooks || [],
                status: "success",
                error: "",
            });
        }).catch((requestError) => {
            if (!active) return;
            setResult({
                key: requestKey,
                summary: null,
                notebooks: [],
                status: "error",
                error: requestError.message || "Could not load learning progress.",
            });
        });
        return () => { active = false; };
    }, [apiRequest, historyCursor, includeFailedRuns, notebookId, range, requestKey, timezone, tool, year]);

    const isCurrent = result.key === requestKey;
    return {
        summary: isCurrent ? result.summary : null,
        notebooks: isCurrent ? result.notebooks : [],
        status: isCurrent ? result.status : "loading",
        error: isCurrent ? result.error : "",
        retry,
    };
}

export function useProgressInsights(enabled, notebookId = "all") {
    const { apiRequest, user } = useAuth();
    const [revision, setRevision] = useState(0);
    const [result, setResult] = useState({ key: "", insights: null, status: "idle", error: "" });
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    const requestKey = JSON.stringify([user?.id || "", notebookId, timezone, revision]);

    const retry = useCallback(() => {
        setRevision((value) => value + 1);
    }, []);

    useEffect(() => {
        if (!enabled) return undefined;
        let active = true;
        apiRequest("/learning-activity/insights", {
            method: "POST",
            body: JSON.stringify({ timezone, notebookId }),
        }).then((response) => {
            if (!active) return;
            setResult({
                key: requestKey,
                insights: response.insights || null,
                status: response.insights?.notebooks?.length ? "success" : "empty",
                error: "",
            });
        }).catch((requestError) => {
            if (!active) return;
            setResult({
                key: requestKey,
                insights: null,
                status: "error",
                error: requestError.message || "AI learning insights are unavailable.",
            });
        });
        return () => { active = false; };
    }, [apiRequest, enabled, notebookId, requestKey, timezone]);

    const isCurrent = result.key === requestKey;
    const notebooks = isCurrent ? result.insights?.notebooks || [] : [];
    const insightsByNotebook = Object.fromEntries(
        notebooks.map((item) => [item.notebookId, item.insight])
    );
    const doingBestByNotebook = Object.fromEntries(
        notebooks.map((item) => [item.notebookId, item.doingBest])
    );
    const recommendationsByNotebook = Object.fromEntries(
        notebooks.map((item) => [item.notebookId, item.recommendations])
    );
    return {
        insightsByNotebook,
        doingBestByNotebook,
        recommendationsByNotebook,
        status: !enabled ? "idle" : isCurrent ? result.status : "loading",
        error: isCurrent ? result.error : "",
        retry,
    };
}
