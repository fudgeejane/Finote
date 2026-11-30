import assert from "node:assert/strict";
import { test } from "node:test";
import { sortNotebooksNewestFirst } from "./dashboardHelpers.js";

test("sortNotebooksNewestFirst orders by creation date without mutating the input", () => {
    const notebooks = [
        { id: "older", title: "Older", createdAt: "2026-01-01T00:00:00Z" },
        { id: "newer", title: "Newer", createdAt: "2026-02-01T00:00:00Z" },
    ];

    assert.deepEqual(
        sortNotebooksNewestFirst(notebooks).map((notebook) => notebook.id),
        ["newer", "older"],
    );
    assert.deepEqual(notebooks.map((notebook) => notebook.id), ["older", "newer"]);
});
