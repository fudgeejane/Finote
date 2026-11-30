import assert from "node:assert/strict";
import { test } from "node:test";
import { compareNotesNewestFirst } from "./noteOrdering.js";

test("compareNotesNewestFirst puts recently updated notes before older notes", () => {
    const notes = [
        { id: "old", updatedAt: "2025-01-01T00:00:00.000Z" },
        { id: "new", updatedAt: "2026-01-01T00:00:00.000Z" },
        { id: "middle", updatedAt: "2025-06-01T00:00:00.000Z" },
    ];

    assert.deepEqual(notes.sort(compareNotesNewestFirst).map((note) => note.id), [
        "new",
        "middle",
        "old",
    ]);
});

test("compareNotesNewestFirst falls back to creation date and keeps undated notes last", () => {
    const notes = [
        { id: "undated" },
        { id: "created", createdAt: "2025-01-01T00:00:00.000Z" },
    ];

    assert.deepEqual(notes.sort(compareNotesNewestFirst).map((note) => note.id), [
        "created",
        "undated",
    ]);
});
