import assert from "node:assert/strict";
import { test } from "node:test";
import { getActualStudySeconds } from "./focusSessionUtils.js";

test("actual study time uses elapsed study seconds and excludes breaks", () => {
    assert.equal(getActualStudySeconds({
        phase: "study",
        completedBreaks: 0,
        studyDurationSeconds: 25 * 60,
        remainingSeconds: 15 * 60,
    }), 10 * 60);

    assert.equal(getActualStudySeconds({
        phase: "break",
        completedBreaks: 0,
        studyDurationSeconds: 25 * 60,
        remainingSeconds: 4 * 60,
    }), 25 * 60);

    assert.equal(getActualStudySeconds({
        phase: "study",
        completedBreaks: 1,
        studyDurationSeconds: 25 * 60,
        remainingSeconds: 15 * 60,
    }), 35 * 60);
});

test("finishing before any study time records zero seconds", () => {
    assert.equal(getActualStudySeconds({
        phase: "study",
        completedBreaks: 0,
        studyDurationSeconds: 25 * 60,
        remainingSeconds: 25 * 60,
    }), 0);
});
