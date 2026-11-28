import assert from "node:assert/strict";
import { test } from "node:test";
import { isAutomaticallyGradable, normalizeAnswer } from "./mockExamHelpers.js";

test("normalizeAnswer trims, collapses whitespace, and lowercases", () => {
    assert.equal(normalizeAnswer("  Photosynthesis   Process "), "photosynthesis process");
});

test("isAutomaticallyGradable recognizes supported question types", () => {
    assert.equal(isAutomaticallyGradable({ type: "Fill in the Blanks" }), true);
    assert.equal(isAutomaticallyGradable({ type: "Essay", options: null }), false);
    assert.equal(isAutomaticallyGradable({ type: "Essay", options: ["A", "B"] }), true);
});
