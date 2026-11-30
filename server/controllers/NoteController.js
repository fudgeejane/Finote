const mongoose = require("mongoose");
const Notebook = require("../models/Notebook");
const Note = require("../models/Note");
const uniqueName = require("../utils/uniqueName");
const { recordLearningActivity } = require("../utils/recordLearningActivity");
const { extractDocument } = require("../services/DocumentTextExtractor");

const MAX_TITLE_LENGTH = 120;
const MAX_CONTENT_LENGTH = 750000;
const MAX_MIGRATION_NOTES = 250;

function validationError(message) {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
}

function isObjectBody(value) {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function readTitle(value, fallback = "Untitled note") {
  const candidate = value === undefined ? fallback : value;
  if (typeof candidate !== "string") {
    throw validationError("Note title must be a text value.");
  }
  const title = candidate.trim();
  if (title.length > MAX_TITLE_LENGTH) {
    throw validationError(
      `Note title must be ${MAX_TITLE_LENGTH} characters or fewer.`
    );
  }
  return title;
}

function readContent(value, fallback = "") {
  const candidate = value === undefined ? fallback : value;
  if (typeof candidate !== "string") {
    throw validationError("Note content must be a text value.");
  }
  if (candidate.length > MAX_CONTENT_LENGTH) {
    throw validationError(
      `Note content must be ${MAX_CONTENT_LENGTH} characters or fewer.`
    );
  }
  return candidate;
}

function serializeNote(note, notebookName) {
  return {
    id: String(note._id),
    title: note.title,
    content: note.content,
    notebookId: String(note.notebook),
    notebookTitle: notebookName || "",
    createdAt: note.createdAt,
    updatedAt: note.updatedAt,
    sourceFile: note.sourceFile?.filename ? {
      filename: note.sourceFile.filename,
      mimeType: note.sourceFile.mimeType,
      size: note.sourceFile.size,
      documentMetadata: note.sourceFile.documentMetadata || {},
    } : null,
  };
}

function handleError(res, error, action) {
  if (error.statusCode === 429) {
    return res.status(429).json({ error: error.message });
  }
  if (error.statusCode === 400 || error.name === "ValidationError") {
    return res.status(400).json({ error: error.message });
  }
  console.error(`${action} failed:`, error.message);
  return res.status(500).json({ error: `Could not ${action}.` });
}

async function getOwnedNotebook(notebookId, userId) {
  if (!mongoose.isValidObjectId(notebookId)) {
    throw validationError("Notebook ID is invalid.");
  }
  const notebook = await Notebook.findOne({
    _id: notebookId,
    user: userId,
  }).select("_id name");
  if (!notebook) {
    const error = new Error("Notebook not found.");
    error.statusCode = 404;
    throw error;
  }
  return notebook;
}

async function listNotes(req, res) {
  try {
    let filter = { user: req.user._id };
    if (req.query.notebookId !== undefined) {
      const notebook = await getOwnedNotebook(
        req.query.notebookId,
        req.user._id
      );
      filter = { ...filter, notebook: notebook._id };
    }
    const notes = await Note.find(filter).sort({ updatedAt: -1 }).lean();
    const notebookIds = [...new Set(notes.map((note) => String(note.notebook)))];
    const notebooks = await Notebook.find({
      _id: { $in: notebookIds },
      user: req.user._id,
    })
      .select("_id name")
      .lean();
    const namesById = new Map(
      notebooks.map((notebook) => [String(notebook._id), notebook.name])
    );
    return res.status(200).json({
      notes: notes
        .filter((note) => namesById.has(String(note.notebook)))
        .map((note) =>
          serializeNote(note, namesById.get(String(note.notebook)))
        ),
    });
  } catch (error) {
    if (error.statusCode === 404) {
      return res.status(404).json({ error: error.message });
    }
    return handleError(res, error, "load notes");
  }
}

async function createNote(req, res) {
  try {
    if (!isObjectBody(req.body)) {
      throw validationError("Note data must be an object.");
    }
    const notebook = await getOwnedNotebook(
      req.body.notebookId,
      req.user._id
    );
    const createId = req.body.createId;
    if (createId !== undefined && (typeof createId !== "string" || !/^[\w-]{1,100}$/.test(createId))) throw validationError("Note creation ID is invalid.");
    if (createId) {
      const existing = await Note.findOne({ user: req.user._id, createId }).lean();
      if (existing) {
        if (String(existing.notebook) !== String(notebook._id)) return res.status(409).json({ error: "Note creation ID was already used for another notebook." });
        await recordLearningActivity({ user: req.user._id, eventId: `note:${existing._id}`, type: "note-created", reference: existing._id, title: existing.title, timezone: req.body.timezone });
        return res.status(201).json({ note: serializeNote(existing, notebook.name) });
      }
    }
    const requestedTitle = readTitle(req.body.title) || "Untitled note";
    const existingTitles = await Note.distinct("title", {
      user: req.user._id,
      notebook: notebook._id,
    });
    let note;
    try {
      note = await Note.create({
        user: req.user._id,
        notebook: notebook._id,
        title: uniqueName(requestedTitle, existingTitles, MAX_TITLE_LENGTH),
        content: readContent(req.body.content),
        ...(createId ? { createId } : {}),
      });
    } catch (error) {
      if (error.code !== 11000 || !createId) throw error;
      note = await Note.findOne({ user: req.user._id, createId }).lean();
      if (!note) throw error;
      if (String(note.notebook) !== String(notebook._id)) return res.status(409).json({ error: "Note creation ID was already used for another notebook." });
    }
    try {
      await recordLearningActivity({ user: req.user._id, eventId: `note:${note._id}`, type: "note-created", reference: note._id, title: note.title, timezone: req.body.timezone });
    } catch (activityError) {
      if (activityError.code === 11000 && createId) {
        const existing = await Note.findOne({ user: req.user._id, createId }).lean();
        if (existing) {
          if (String(existing.notebook) !== String(notebook._id)) return res.status(409).json({ error: "Note creation ID was already used for another notebook." });
          await recordLearningActivity({ user: req.user._id, eventId: `note:${existing._id}`, type: "note-created", reference: existing._id, title: existing.title, timezone: req.body.timezone });
          return res.status(201).json({ note: serializeNote(existing, notebook.name) });
        }
      }
      throw activityError;
    }
    return res.status(201).json({
      note: serializeNote(note, notebook.name),
    });
  } catch (error) {
    if (error.statusCode === 404) {
      return res.status(404).json({ error: error.message });
    }
    return handleError(res, error, "create note");
  }
}

async function importDocument(req, res) {
  try {
    const notebook = await getOwnedNotebook(req.body?.notebookId, req.user._id);
    if (!req.file) throw validationError("Choose a document to import.");
    const { filename, mimeType, html, text, warnings, documentMetadata } = await extractDocument(req.file);
    if (req.body.previewOnly === "true") {
      return res.status(200).json({
        preview: {
          filename,
          mimeType,
          size: req.file.buffer.length,
          html,
          text,
          warnings,
          documentMetadata,
        },
      });
    }
    const existingTitles = await Note.distinct("title", { user: req.user._id, notebook: notebook._id });
    const baseTitle = filename.replace(/\.[^.]+$/, "").slice(0, MAX_TITLE_LENGTH) || "Imported document";
    const title = uniqueName(baseTitle, existingTitles, MAX_TITLE_LENGTH);
    const note = await Note.create({
      user: req.user._id,
      notebook: notebook._id,
      title,
      content: html,
      sourceFile: {
        filename,
        mimeType,
        size: req.file.buffer.length,
        data: req.file.buffer,
        documentMetadata,
      },
    });
    return res.status(201).json({ note: serializeNote(note, notebook.name) });
  } catch (error) {
    if (error.statusCode === 404) return res.status(404).json({ error: error.message });
    return handleError(res, error, "import document");
  }
}

async function downloadSourceDocument(req, res) {
  if (!mongoose.isValidObjectId(req.params.noteId)) return res.status(400).json({ error: "Note ID is invalid." });
  const note = await Note.findOne({ _id: req.params.noteId, user: req.user._id }).select("title sourceFile.filename sourceFile.mimeType sourceFile.data");
  if (!note?.sourceFile?.data) return res.status(404).json({ error: "Original document not found." });
  const filename = String(note.sourceFile.filename || note.title || "document").replace(/[\\"\r\n]/g, "_");
  res.set({ "Content-Type": note.sourceFile.mimeType || "application/octet-stream", "Content-Length": String(note.sourceFile.data.length), "Content-Disposition": `attachment; filename="${filename}"; filename*=UTF-8''${encodeURIComponent(filename)}`, "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store" });
  return res.send(note.sourceFile.data);
}

async function updateNote(req, res) {
  if (!mongoose.isValidObjectId(req.params.noteId)) {
    return res.status(400).json({ error: "Note ID is invalid." });
  }
  try {
    if (!isObjectBody(req.body)) {
      throw validationError("Note data must be an object.");
    }
    const ownedNote = await Note.findOne({
      _id: req.params.noteId,
      user: req.user._id,
    }).select("notebook");
    if (!ownedNote) {
      return res.status(404).json({ error: "Note not found." });
    }
    const notebook = await getOwnedNotebook(ownedNote.notebook, req.user._id);
    const changes = {};
    if (Object.hasOwn(req.body, "title")) {
      const requestedTitle = readTitle(req.body.title) || "Untitled note";
      const existingTitles = await Note.distinct("title", {
        user: req.user._id,
        notebook: notebook._id,
        _id: { $ne: ownedNote._id },
      });
      changes.title = uniqueName(requestedTitle, existingTitles, MAX_TITLE_LENGTH);
    }
    if (Object.hasOwn(req.body, "content")) {
      changes.content = readContent(req.body.content);
    }
    if (!Object.keys(changes).length) {
      throw validationError("Provide a note title or content to update.");
    }

    const note = await Note.findOneAndUpdate(
      {
        _id: req.params.noteId,
        user: req.user._id,
        notebook: notebook._id,
      },
      { $set: changes },
      { new: true, runValidators: true }
    ).lean();
    if (!note) {
      return res.status(404).json({ error: "Note not found." });
    }
    return res.status(200).json({
      note: serializeNote(note, notebook.name),
    });
  } catch (error) {
    if (error.statusCode === 404) {
      return res.status(404).json({ error: error.message });
    }
    return handleError(res, error, "update note");
  }
}

async function deleteNote(req, res) {
  if (!mongoose.isValidObjectId(req.params.noteId)) {
    return res.status(400).json({ error: "Note ID is invalid." });
  }
  try {
    const ownedNote = await Note.findOne({
      _id: req.params.noteId,
      user: req.user._id,
    }).select("notebook");
    if (!ownedNote) {
      return res.status(404).json({ error: "Note not found." });
    }
    const notebook = await getOwnedNotebook(ownedNote.notebook, req.user._id);
    const note = await Note.findOneAndDelete({
      _id: req.params.noteId,
      user: req.user._id,
      notebook: notebook._id,
    });
    if (!note) return res.status(404).json({ error: "Note not found." });
    return res.status(200).json({ message: "Note deleted." });
  } catch (error) {
    if (error.statusCode === 404) {
      return res.status(404).json({ error: error.message });
    }
    return handleError(res, error, "delete note");
  }
}

async function migrateLegacyNotes(req, res) {
  try {
    if (!isObjectBody(req.body) || !Array.isArray(req.body.notes)) {
      throw validationError("Legacy notes must be provided as a list.");
    }
    if (req.body.notes.length > MAX_MIGRATION_NOTES) {
      throw validationError(
        `Import no more than ${MAX_MIGRATION_NOTES} notes at a time.`
      );
    }
    const entries = req.body.notes.map((item) => {
      if (!isObjectBody(item)) {
        throw validationError("Each legacy note must be an object.");
      }
      if (
        (typeof item.id !== "string" && typeof item.id !== "number") ||
        !String(item.id).trim() ||
        String(item.id).length > 128
      ) {
        throw validationError("Each legacy note must have a valid ID.");
      }
      return {
        legacyId: String(item.id),
        title: readTitle(item.title),
        content: readContent(item.content),
      };
    });
    if (!entries.length) {
      return res.status(200).json({ imported: 0 });
    }

    let notebook = await Notebook.findOne({
      user: req.user._id,
      name: "My Notes",
    });
    if (!notebook) {
      notebook = await Notebook.create({
        user: req.user._id,
        name: "My Notes",
      });
    }

    let imported = 0;
    for (const entry of entries) {
      const existing = await Note.findOne({
        user: req.user._id,
        legacyId: entry.legacyId,
      }).select("_id");
      if (existing) continue;

      try {
        await Note.create({
          user: req.user._id,
          notebook: notebook._id,
          ...entry,
        });
        imported += 1;
      } catch (error) {
        if (error.code !== 11000) throw error;
      }
    }
    return res.status(200).json({ imported });
  } catch (error) {
    return handleError(res, error, "import legacy notes");
  }
}

module.exports = {
  createNote,
  deleteNote,
  downloadSourceDocument,
  importDocument,
  listNotes,
  migrateLegacyNotes,
  updateNote,
};
