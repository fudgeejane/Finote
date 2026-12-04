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

export const parseEnumerationAnswer = (value) => {
    try {
        const result = JSON.parse(String(value || "[]"));
        return Array.isArray(result) ? result : [];
    } catch {
        return [];
    }
};

export const isAnswerComplete = (question, value) => {
    if (question.type === "Enumeration") {
        const answers = parseEnumerationAnswer(value);
        return Array.isArray(question.answerItems) &&
            question.answerItems.length > 0 &&
            answers.length === question.answerItems.length &&
            answers.every((answer) => Boolean(String(answer || "").trim()));
    }
    if (question.type !== "Matching Type") return Boolean(String(value || "").trim());
    const matches = parseMatchingAnswer(value);
    return Array.isArray(question.matchingTerms) &&
        question.matchingTerms.length > 0 &&
        question.matchingTerms.every((_, index) => Boolean(matches[String(index + 1)]));
};

export const isAnswerCorrect = (question, submittedAnswer) => {
    if (question.type !== "Enumeration") {
        return normalizeAnswer(submittedAnswer) === normalizeAnswer(question.answer);
    }
    const answers = parseEnumerationAnswer(submittedAnswer)
        .map(normalizeAnswer)
        .sort();
    const expected = (question.answerItems || []).map(normalizeAnswer).sort();
    return answers.length === expected.length &&
        answers.length > 0 &&
        answers.every((answer, index) => answer && answer === expected[index]);
};

export const isAutomaticallyGradable = (question) => {
    if (["Problem Solving", "Short Answer", "Essay"].includes(question.type)) return false;
    if (question.type === "Enumeration") return Boolean(question.answerItems?.length);
    return Boolean(question.options?.length) || [
        "True or False",
        "Fill in the Blanks",
        "Identification",
        "Matching Type",
    ].includes(question.type);
};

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
