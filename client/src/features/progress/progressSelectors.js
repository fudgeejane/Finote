export const PASS_THRESHOLD = 75;

export function filterByNotebook(items, notebookId = "all") {
    if (notebookId === "all") return items;
    return items.filter((item) => String(item.notebookId || "") === String(notebookId));
}

export function getAttemptStatus(status) {
    if (status === "abandoned") return "abandoned";
    if (status === "out-of-lives" || status === "time-up" || status === "failed") return "failed";
    return "completed";
}

export function includeAttemptInAccuracy(attempt, includeFailedRuns = true) {
    const status = getAttemptStatus(attempt?.status);
    return status !== "abandoned" && (includeFailedRuns || status !== "failed");
}

export function accuracyFromCounts(correct, total) {
    if (!Number.isFinite(correct) || !Number.isFinite(total) || total <= 0 || correct < 0) {
        return null;
    }
    return Math.round((correct / total) * 100);
}

export function aggregateAccuracy(attempts, getCounts, includeFailedRuns = true) {
    const totals = attempts.reduce((result, attempt) => {
        if (!includeAttemptInAccuracy(attempt, includeFailedRuns)) return result;
        const counts = getCounts(attempt);
        if (!counts || !Number.isFinite(counts.correct) || !Number.isFinite(counts.total) ||
            counts.correct < 0 || counts.total < 0) return result;
        return {
            correct: result.correct + counts.correct,
            total: result.total + counts.total,
            attempts: result.attempts + 1,
        };
    }, { correct: 0, total: 0, attempts: 0 });

    return { ...totals, value: accuracyFromCounts(totals.correct, totals.total) };
}

export function overallAccuracy(metrics) {
    const totals = Object.values(metrics).reduce((result, metric) => {
        const total = metric?.questionCount ?? metric?.total ?? metric?.answered ?? metric?.guesses;
        if (!Number.isFinite(metric?.correct) || !Number.isFinite(total) ||
            metric.correct < 0 || total < 0) return result;
        return {
            correct: result.correct + metric.correct,
            total: result.total + total,
        };
    }, { correct: 0, total: 0 });

    return { ...totals, value: accuracyFromCounts(totals.correct, totals.total) };
}
