import assert from "node:assert/strict";
import { test } from "node:test";
import { canConfirmAccountDeletion } from "./accountDeletion.js";
import { downloadUserData } from "./dataExport.js";
import { createStudentPdfExportZip } from "./studentPdfExport.js";
import { settingsSections } from "./settingsSections.js";
import JSZip from "jszip";

test("settings navigation includes separate help and legal links", () => {
  assert.equal(settingsSections.length, 3);
  assert.deepEqual(settingsSections.map(({ title }) => title), [
    "Your account",
    "Help",
    "Legal",
  ]);
  const items = settingsSections.flatMap((section) => section.items);
  const ids = new Set(items.map(({ id }) => id));

  for (const id of [
    "profile",
    "notifications",
    "account-settings",
    "data-privacy",
    "feedback",
    "terms-of-service",
    "privacy-policy",
  ]) {
    assert.ok(ids.has(id), `expected existing settings section ${id}`);
  }
});

test("export reports loading then downloads a PDF ZIP and reports success", async () => {
  const statuses = [];
  const appended = [];
  const removed = [];
  const revoked = [];
  const clicked = [];
  const requestPaths = [];
  let zipInput;
  class TestBlob {
    constructor(parts, options) {
      this.parts = parts;
      this.options = options;
    }
  }
  const link = {
    click() {
      clicked.push(true);
    },
    remove() {
      removed.push(true);
    },
  };

  await downloadUserData({
    apiRequest: async (path) => {
      requestPaths.push(path);
      return path === "/users/export"
        ? {
            profile: { firstName: "Ada" },
            notes: [{ title: "My note" }],
            notebooks: [],
          }
        : { year: 2026, heatmapDays: [], trend: [] };
    },
    createZip: async (data) => {
      zipInput = data;
      return new Uint8Array([80, 75, 3, 4]);
    },
    onStatus: (status) => statuses.push(status),
    documentRef: {
      body: { appendChild: (element) => appended.push(element) },
      createElement: () => link,
    },
    urlApi: {
      createObjectURL(blob) {
        assert.ok(blob instanceof TestBlob);
        assert.deepEqual(blob.parts[0], new Uint8Array([80, 75, 3, 4]));
        assert.equal(blob.options.type, "application/zip");
        return "blob:export";
      },
      revokeObjectURL: (url) => revoked.push(url),
    },
    BlobConstructor: TestBlob,
    now: new Date("2026-12-04T00:00:00.000Z"),
  });

  assert.equal(requestPaths[0], "/users/export");
  assert.match(requestPaths[1], /^\/learning-activity\/progress\?/);
  assert.deepEqual(zipInput, {
    profile: { firstName: "Ada" },
    notes: [{ title: "My note" }],
    notebooks: [],
    performance: { year: 2026, heatmapDays: [], trend: [] },
  });
  assert.deepEqual(statuses.map(({ type }) => type), ["loading", "success"]);
  assert.equal(link.download, "finote-data-export-2026-12-04.zip");
  assert.deepEqual(appended, [link]);
  assert.deepEqual(clicked, [true]);
  assert.deepEqual(removed, [true]);
  assert.deepEqual(revoked, ["blob:export"]);
});

test("export reports API errors without attempting a download", async () => {
  const statuses = [];

  await downloadUserData({
    apiRequest: async () => {
      throw new Error("Export unavailable.");
    },
    onStatus: (status) => statuses.push(status),
    documentRef: { createElement: () => assert.fail("unexpected download") },
    urlApi: { createObjectURL: () => assert.fail("unexpected download") },
    BlobConstructor: class {},
  });

  assert.deepEqual(statuses, [
    { type: "loading", message: "Preparing your PDF export…" },
    { type: "error", message: "Export unavailable." },
  ]);
});

test("student export combines profile and progress charts and groups notes by notebook", async () => {
  const archive = await createStudentPdfExportZip(
    {
      profile: { firstName: "Ada", email: "ada@example.test" },
      notes: [
        {
          title: "Cell Basics",
          content: "<p>Readable note content.</p>",
          notebook: "notebook-1",
        },
        {
          title: "Cell Basics",
          content: "<p>A second note.</p>",
          notebook: "notebook-1",
        },
      ],
      notebooks: [{ _id: "notebook-1", name: "Biology" }],
      performance: {
        year: 2026,
        heatmapDays: [{ date: "2026-01-02", count: 2 }],
        trend: [
          {
            date: "2026-01-02",
            scores: {
              flashcards: 80,
              mockExams: 75,
              recallRush: null,
              matchingType: null,
            },
          },
        ],
      },
    },
    { outputType: "nodebuffer" },
  );
  const zip = await JSZip.loadAsync(archive);
  const files = Object.keys(zip.files)
    .filter((name) => !zip.files[name].dir)
    .sort();

  assert.deepEqual(files, [
    "Notes/Biology/Cell Basics (2).pdf",
    "Notes/Biology/Cell Basics.pdf",
    "Profile/Student Profile and Performance.pdf",
  ]);
  for (const filename of files) {
    const pdf = await zip.file(filename).async("nodebuffer");
    assert.ok(pdf.subarray(0, 5).toString("ascii") === "%PDF-");
  }
  const notePdf = await zip
    .file("Notes/Biology/Cell Basics.pdf")
    .async("nodebuffer");
  assert.match(notePdf.toString("latin1"), /Readable note content\./);
  const profilePdf = await zip
    .file("Profile/Student Profile and Performance.pdf")
    .async("nodebuffer");
  assert.match(profilePdf.toString("latin1"), /ada@example\.test/);
  assert.match(profilePdf.toString("latin1"), /Study activity heatmap/);
  assert.match(profilePdf.toString("latin1"), /Performance over time/);
});

test("account deletion requires a password and exact DELETE confirmation", () => {
  assert.equal(
    canConfirmAccountDeletion({
      password: "password",
      confirmation: "DELETE",
      deleting: false,
    }),
    true,
  );
  assert.equal(
    canConfirmAccountDeletion({
      password: "",
      confirmation: "DELETE",
      deleting: false,
    }),
    false,
  );
  assert.equal(
    canConfirmAccountDeletion({
      password: "password",
      confirmation: "delete",
      deleting: false,
    }),
    false,
  );
  assert.equal(
    canConfirmAccountDeletion({
      password: "password",
      confirmation: "DELETE",
      deleting: true,
    }),
    false,
  );
});
