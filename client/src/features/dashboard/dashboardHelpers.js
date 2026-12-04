const MINIMUM_SKELETON_MS = 2000;

function getNotebookCreatedTime(notebook) {
    const time = Date.parse(notebook.createdAt ?? "");
    return Number.isNaN(time) ? 0 : time;
}

export function waitForMinimumSkeleton(startedAt) {
    const remaining = MINIMUM_SKELETON_MS - (Date.now() - startedAt);
    if (remaining <= 0) return Promise.resolve();
    return new Promise((resolve) => setTimeout(resolve, remaining));
}

export function formatStudyDuration(seconds) {
    const totalSeconds = Math.max(0, Math.floor(Number(seconds) || 0));
    if (totalSeconds === 0) return "0 min";

    if (totalSeconds < 3600) {
        const minutes = Math.floor(totalSeconds / 60);
        return `${minutes} ${minutes === 1 ? "min" : "mins"}`;
    }

    const hours = Math.round(totalSeconds / 360) / 10;
    return Number.isInteger(hours)
        ? `${hours} ${hours === 1 ? "hr" : "hrs"}`
        : `${hours.toFixed(1)} hrs`;
}

export function sortNotebooksNewestFirst(notebooks) {
    return [...notebooks].sort((left, right) => {
        const titleOrder = left.title.localeCompare(right.title, undefined, { sensitivity: "base" });
        const createdOrder = getNotebookCreatedTime(right) - getNotebookCreatedTime(left);
        if (createdOrder !== 0) return createdOrder;
        return titleOrder;
    });
}
