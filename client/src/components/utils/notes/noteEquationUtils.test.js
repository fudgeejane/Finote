import assert from "node:assert/strict";
import { test } from "node:test";
import { validateEquation } from "./noteEquationUtils.js";

test("validateEquation accepts supported LaTeX", () => {
    assert.equal(validateEquation("\\frac{a}{b} + \\sqrt{x}"), "");
});

test("validateEquation rejects empty, malformed, and oversized input", () => {
    assert.match(validateEquation("  "), /Enter an equation/);
    assert.notEqual(validateEquation("\\notARealCommand{x}"), "");
    assert.match(validateEquation("x".repeat(2001)), /2,000 characters/);
});
