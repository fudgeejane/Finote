export const normalizeAnswer = (value) =>
    String(value || "")
        .trim()
        .replace(/\s+/g, " ")
        .toLocaleLowerCase();

export const parseMatchingAnswer = (value) => {
    try {
        const result = JSON.parse(String(value || "{}"));
        return result && typeof result === "object" && !Array.isArray(result) ? result : {};
    } catch {
        return {};
    }
};

export const isAnswerComplete = (question, value) => {
    if (question.type !== "Matching Type") return Boolean(String(value || "").trim());
    const matches = parseMatchingAnswer(value);
    return Array.isArray(question.matchingTerms) &&
        question.matchingTerms.length > 0 &&
        question.matchingTerms.every((_, index) => Boolean(matches[String(index + 1)]));
};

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
