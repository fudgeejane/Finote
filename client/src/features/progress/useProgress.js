import useLearningActivitySummary from "../../hooks/useLearningActivitySummary";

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

export function useProgress() {
    const { summary, status, error, retry } = useLearningActivitySummary();
    if (status !== "success") {
        return { status, error, retry };
    }

    const exams = summary.exams;
    const flashcards = summary.flashcards;
    const trend = exams.trend || [];
    const feed = summary.recentActivity || [];
    const activeDays = summary.days.filter((day) => day.active).length;
    const trendSummary = trend.length < 2
        ? "At least two scored submissions are needed to describe a trend."
        : trend.at(-1).score === trend[0].score
            ? `Scores are unchanged across ${trend.length} scored submissions.`
            : `Scores ${trend.at(-1).score > trend[0].score ? "rose" : "fell"} from ${trend[0].score}% to ${trend.at(-1).score}% across ${trend.length} scored submissions.`;

    return { activeDays, exams, feed, flashcards, summary, trend, trendSummary, status, error, retry };
}
