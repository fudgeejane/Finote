import assert from "node:assert/strict";
import { test } from "node:test";
import { shuffledIndices } from "./flashcardHelpers.js";

test("shuffledIndices returns every index exactly once", () => {
    const indices = shuffledIndices(6);

    assert.equal(indices.length, 6);
    assert.deepEqual([...indices].sort((left, right) => left - right), [0, 1, 2, 3, 4, 5]);
});
