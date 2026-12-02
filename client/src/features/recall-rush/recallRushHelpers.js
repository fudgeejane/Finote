export const RECALL_RUSH_PASSING_ACCURACY = 75;

export function isRecallRushPassing(accuracy) {
    return Number.isFinite(accuracy) && accuracy >= RECALL_RUSH_PASSING_ACCURACY;
}

export function normalizeRecallAnswer(value) {
    return String(value || "")
        .trim()
        .replace(/\s+/g, " ")
        .replace(/[.,;:!?]+$/, "")
        .toLocaleLowerCase();
}

export function isRecallAnswerCorrect(submitted, expected) {
    const answer = normalizeRecallAnswer(submitted);
    const correctAnswer = normalizeRecallAnswer(expected);
    return answer === correctAnswer || answer.replace(/\s+analysis$/, "") === correctAnswer;
}

export function getRecallChallenge(card) {
    const question = String(card.question || "").trim();
    const term = question.match(/^what\s+(?:is|are)\s+(?:(?:the|a|an)\s+)?(.+?)[?.!]?$/i)?.[1]
        || question.match(/^define\s+(.+?)[?.!]?$/i)?.[1]
        || question.match(/^what\s+does\s+(.+?)\s+mean[?.!]?$/i)?.[1]
        || question.match(/^what\s+does\s+(?:this|the)\s+notes?\s+say\s+about\s+(.+?)[?.!]?$/i)?.[1];
    if (term && String(card.answer || "").trim()) {
        const promptCue = /\bexamples?\b/i.test(question) ? "What is this an example of?" : "";
        return {
            prompt: card.answer,
            answer: term.trim().replace(/[?.!]+$/, ""),
            explanation: card.answer,
            isReverse: true,
            promptCue,
        };
    }
    return {
        prompt: question,
        answer: card.answer,
        explanation: card.answer,
        isReverse: false,
    };
}

export function shuffleQuestionIndices(length, previousOrder = []) {
    const indices = Array.from({ length }, (_, index) => index);
    for (let index = indices.length - 1; index > 0; index -= 1) {
        const other = Math.floor(Math.random() * (index + 1));
        [indices[index], indices[other]] = [indices[other], indices[index]];
    }
    if (
        indices.length > 1 &&
        indices.every((value, index) => value === previousOrder[index])
    ) {
        indices.push(indices.shift());
    }
    return indices;
}

export function formatRecallTime(seconds) {
    const safeSeconds = Math.max(0, Math.floor(seconds));
    const minutes = Math.floor(safeSeconds / 60);
    const remainder = safeSeconds % 60;
    return `${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
}

export function buildRecallRushNotebooks(notes) {
    const byId = new Map();
    for (const note of notes) {
        const existing = byId.get(note.notebookId);
        if (existing) {
            existing.noteCount += 1;
            if (new Date(note.updatedAt) > new Date(existing.lastEditedAt)) {
                existing.lastEditedAt = note.updatedAt;
            }
        } else {
            byId.set(note.notebookId, {
                id: note.notebookId,
                name: note.notebookTitle || "Notebook",
                noteCount: 1,
                lastEditedAt: note.updatedAt,
            });
        }
    }
    return [...byId.values()].sort((first, second) => first.name.localeCompare(second.name));
}

export function statusLabel(status) {
    return ({
        completed: "Completed",
        "out-of-lives": "Out of lives",
        "time-up": "Time expired",
        abandoned: "Left early",
    })[status] || status;
}
