export function clampSeconds(value, minimum = 0) {
    return Math.max(minimum, Math.floor(Number(value) || 0));
}

export function getRemainingSeconds(deadline, now = Date.now()) {
    if (!deadline) return 0;
    return clampSeconds(Math.ceil((deadline - now) / 1000));
}

export function getProgressPercent(totalSeconds, remainingSeconds) {
    const total = clampSeconds(totalSeconds, 1);
    const remaining = Math.min(total, clampSeconds(remainingSeconds));
    return Math.min(100, Math.max(0, ((total - remaining) / total) * 100));
}

export function formatTimer(seconds, includeHours = true) {
    const total = clampSeconds(seconds);
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const remainder = total % 60;
    return includeHours || hours > 0
        ? [hours, minutes, remainder].map((part) => String(part).padStart(2, "0")).join(":")
        : [minutes, remainder].map((part) => String(part).padStart(2, "0")).join(":");
}
