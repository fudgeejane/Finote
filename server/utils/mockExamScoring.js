const MANUAL_REVIEW_TYPES = new Set(["Problem Solving", "Short Answer", "Essay"]);

function isAutoGradableQuestion(question) {
  if (question.type === "Enumeration") {
    return Array.isArray(question.answerItems) && question.answerItems.length > 0;
  }
  return !MANUAL_REVIEW_TYPES.has(question.type) &&
    (Boolean(question.options?.length) || ["True or False", "Fill in the Blanks", "Identification", "Matching Type"].includes(question.type));
}

function normalizeAnswer(value) {
  return String(value || "").trim().replace(/\s+/g, " ").toLocaleLowerCase();
}

function isAnswerCorrect(question, submitted) {
  if (question.type !== "Enumeration") {
    return normalizeAnswer(submitted) === normalizeAnswer(question.answer);
  }
  let items;
  try { items = JSON.parse(String(submitted || "[]")); }
  catch { return false; }
  if (!Array.isArray(items) || items.length !== question.answerItems?.length) return false;
  const actual = items.map(normalizeAnswer).sort();
  const expected = question.answerItems.map(normalizeAnswer).sort();
  return actual.every((item, index) => item && item === expected[index]);
}

function gradeAutoGradableQuestions(questions, answers = {}) {
  const gradableQuestions = (questions || []).filter(isAutoGradableQuestion);
  const correctCount = gradableQuestions.filter((question) =>
    isAnswerCorrect(question, answers[question.id || question.prompt])
  ).length;
  return {
    gradableQuestions,
    correctCount: gradableQuestions.length ? correctCount : null,
    questionCount: gradableQuestions.length,
  };
}

module.exports = { gradeAutoGradableQuestions, isAutoGradableQuestion };
