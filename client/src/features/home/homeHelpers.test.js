import assert from "node:assert/strict";
import { test } from "node:test";
import { getNotebookUpdateTime, sortNotebooks } from "./homeHelpers.js";

test("sortNotebooks sorts by title case-insensitively", () => {
    const notebooks = [
        { id: "b", title: "beta" },
        { id: "a", title: "Alpha" },
    ];

    assert.deepEqual(
        sortNotebooks(notebooks, "name-asc").map((notebook) => notebook.id),
        ["a", "b"],
    );
});

test("getNotebookUpdateTime prefers the latest edited timestamp", () => {
    assert.equal(
        getNotebookUpdateTime({
            createdAt: "2026-01-01T00:00:00Z",
            updatedAt: "2026-02-01T00:00:00Z",
            lastEditedAt: "2026-03-01T00:00:00Z",
        }),
        Date.parse("2026-03-01T00:00:00Z"),
    );
});
