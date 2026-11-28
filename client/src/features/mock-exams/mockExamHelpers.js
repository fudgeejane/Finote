export const normalizeAnswer = (value) =>
    String(value || "")
        .trim()
        .replace(/\s+/g, " ")
        .toLocaleLowerCase();

export const isAutomaticallyGradable = (question) =>
    Boolean(question.options) ||
    [
        "True or False",
        "Fill in the Blanks",
        "Identification",
        "Matching Type",
    ].includes(question.type);

export const formatAttemptDate = (value) => {
    const formatter = new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
    });
    const parts = formatter.formatToParts(new Date(value));
    const part = (type) =>
        parts.find((item) => item.type === type)?.value || "";
    return `${part("month")}. ${part("day")}, ${part("year")}`;
};
