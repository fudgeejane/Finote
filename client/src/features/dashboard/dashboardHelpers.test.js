import assert from "node:assert/strict";
import { test } from "node:test";
import { formatStudyDuration, sortNotebooksNewestFirst, waitForMinimumSkeleton } from "./dashboardHelpers.js";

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

test("waitForMinimumSkeleton keeps a quick load visible for at least two seconds", async () => {
    const startedAt = Date.now();
    await waitForMinimumSkeleton(startedAt);
    assert.ok(Date.now() - startedAt >= 2000);
});

test("formatStudyDuration rounds actual time to readable minutes and hours without seconds", () => {
    assert.equal(formatStudyDuration(45 * 60), "45 mins");
    assert.equal(formatStudyDuration(3600), "1 hr");
    assert.equal(formatStudyDuration(90 * 60), "1.5 hrs");
    assert.equal(formatStudyDuration(615), "10 mins");
    assert.equal(formatStudyDuration(3601), "1 hr");
});
