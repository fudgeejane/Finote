import assert from "node:assert/strict";
import { test } from "node:test";
import {
    isAnswerComplete,
    isAnswerCorrect,
    isAutomaticallyGradable,
    normalizeAnswer,
} from "./mockExamHelpers.js";

test("normalizeAnswer trims, collapses whitespace, and lowercases", () => {
    assert.equal(normalizeAnswer("  Photosynthesis   Process "), "photosynthesis process");
});

test("isAutomaticallyGradable recognizes supported question types", () => {
    assert.equal(isAutomaticallyGradable({ type: "Fill in the Blanks" }), true);
    assert.equal(isAutomaticallyGradable({ type: "Essay", options: null }), false);
    assert.equal(isAutomaticallyGradable({ type: "Essay", options: ["A", "B"] }), false);
    assert.equal(isAutomaticallyGradable({ type: "Problem Solving", options: ["A", "B"] }), false);
});

test("enumeration answers require every item and are graded without order dependence", () => {
    const question = {
        type: "Enumeration",
        answerItems: ["Mean", "Median", "Mode"],
        answer: "Mean | Median | Mode",
    };
    assert.equal(isAnswerComplete(question, JSON.stringify(["Mean", "", "Mode"])), false);
    assert.equal(isAnswerComplete(question, JSON.stringify(["Mean", "Mode", "Median"])), true);
    assert.equal(isAutomaticallyGradable(question), true);
    assert.equal(isAnswerCorrect(question, JSON.stringify(["Mode", "Mean", "Median"])), true);
    assert.equal(isAnswerCorrect(question, JSON.stringify(["Mean", "Mode"])), false);
});
