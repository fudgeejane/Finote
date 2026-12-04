export const MAX_STUDY_MINUTES = 12 * 60;
export const MAX_BREAK_MINUTES = 4 * 60;

export function getActualStudySeconds({ phase, completedBreaks, studyDurationSeconds, remainingSeconds }) {
    const duration = Math.max(0, Math.floor(Number(studyDurationSeconds) || 0));
    const breaks = Math.max(0, Math.floor(Number(completedBreaks) || 0));
    const remaining = Math.min(duration, Math.max(0, Math.floor(Number(remainingSeconds) || 0)));
    const completedStudyRounds = breaks + (phase === "break" ? 1 : 0);
    const currentStudySeconds = phase === "study" ? duration - remaining : 0;
    return completedStudyRounds * duration + currentStudySeconds;
}

export function normalizeDurationParts(parts = {}) {
    return {
        hours: Math.max(0, Math.floor(Number(parts.hours) || 0)),
        minutes: Math.max(0, Math.floor(Number(parts.minutes) || 0)),
    };
}

export function durationPartsToMinutes(parts, maximum) {
    const normalized = normalizeDurationParts(parts);
    const total = normalized.hours * 60 + normalized.minutes;
    return Math.min(maximum, total);
}

export function validateDurationParts(study, breakTime) {
    const studyParts = normalizeDurationParts(study);
    const breakParts = normalizeDurationParts(breakTime);
    const studyMinutes = studyParts.hours * 60 + studyParts.minutes;
    const breakMinutes = breakParts.hours * 60 + breakParts.minutes;
    const errors = {};

    if (studyMinutes < 1) errors.study = "Study time must be greater than zero.";
    if (studyMinutes > MAX_STUDY_MINUTES) errors.study = "Study time cannot exceed 12 hours.";
    if (breakMinutes < 1) errors.break = "Break time must be greater than zero.";
    if (breakMinutes > MAX_BREAK_MINUTES) errors.break = "Break time cannot exceed 4 hours.";
    if (studyParts.minutes > 59) errors.study = "Study minutes must be between 0 and 59.";
    if (breakParts.minutes > 59) errors.break = "Break minutes must be between 0 and 59.";

    return { errors, studyMinutes, breakMinutes, valid: !Object.keys(errors).length };
}

export function formatDuration(minutes) {
    const total = Math.max(0, Number(minutes) || 0);
    const hours = Math.floor(total / 60);
    const remainder = total % 60;
    if (hours && remainder) return `${hours} hr ${remainder} min`;
    if (hours) return `${hours} hr`;
    return `${remainder} min`;
}

export function sortNotesChronologically(notes = []) {
    return [...notes].sort((first, second) => {
        const firstTime = new Date(first.createdAt || first.updatedAt || 0).getTime();
        const secondTime = new Date(second.createdAt || second.updatedAt || 0).getTime();
        return firstTime - secondTime;
    });
}

export function formatEditedDate(value) {
    if (!value) return "Not edited yet";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "Not edited yet";
    return `Last updated: ${date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}`;
}
