const mongoose = require("mongoose");
const Conversation = require("../models/Conversation");
const Notebook = require("../models/Notebook");
const Note = require("../models/Note");
const { answer, answerForUser } = require("../services/FinnieAssistant");

function readMessage(value) {
  return typeof value === "string" ? value.trim() : "";
}

function readConversationTitle(value) {
  if (typeof value !== "string") return "";
  const title = value.trim();
  return title.length > 0 && title.length <= 120 ? title : "";
}

function makeConversationTitle(message) {
  const fillerWords = new Set([
    "about", "after", "again", "also", "and", "are", "can", "could", "does",
    "for", "from", "how", "into", "just", "like", "please", "that", "the",
    "their", "them", "then", "there", "these", "this", "through", "what",
    "when", "where", "which", "who", "with", "would", "your", "you",
    "a", "an", "in", "is", "it", "me", "my", "of", "on", "to",
  ]);
  const words = message.match(/[\p{L}\p{N}]+/gu) || [];
  const keywords = words.filter((word) => !fillerWords.has(word.toLowerCase())).slice(0, 4);
  return (keywords.length ? keywords : words.slice(0, 4))
    .map((word) => word.charAt(0).toLocaleUpperCase() + word.slice(1))
    .join(" ");
}

function conversationMessage(message, sources = []) {
  return {
    role: message.role,
    content: message.content,
    sources: message.sources?.length ? message.sources : sources,
    createdAt: message.createdAt,
  };
}

async function listConversations(req, res) {
  const conversations = await Conversation.find({ user: req.user._id })
    .sort({ updatedAt: -1 })
    .limit(100)
    .select("title updatedAt messages")
    .lean();
  return res.json({ conversations: conversations.map((item) => ({
    id: String(item._id),
    title: item.title,
    updatedAt: item.updatedAt,
    lastMessage: item.messages.at(-1)?.content || "",
  })) });
}

async function createConversation(req, res) {
  const message = readMessage(req.body?.message);
  if (!message || message.length > 2000) return res.status(400).json({ error: "Enter a message between 1 and 2,000 characters." });
  try {
    const { response, context } = await answerForUser({ userId: req.user._id, message, history: [], studentName: req.user.firstName });
    const conversation = await Conversation.create({
      user: req.user._id,
      title: makeConversationTitle(message).slice(0, 120),
      messages: [
        { role: "user", content: message },
        { role: "assistant", content: response, sources: context.map(({ noteId, notebook, title }) => ({ note: noteId, notebook, title })) },
      ],
    });
    return res.status(201).json({ conversation: {
      id: String(conversation._id),
      title: conversation.title,
      messages: conversation.messages.map((item) => conversationMessage(item)),
      updatedAt: conversation.updatedAt,
    } });
  } catch (error) {
    console.error("Finnie conversation creation failed:", error.message);
    return res.status(error.statusCode || 502).json({ error: "Finnie could not create this conversation right now. Please try again." });
  }
}

async function getConversation(req, res) {
  if (!mongoose.isValidObjectId(req.params.conversationId)) return res.status(400).json({ error: "Conversation ID is invalid." });
  const conversation = await Conversation.findOne({ _id: req.params.conversationId, user: req.user._id }).lean();
  if (!conversation) return res.status(404).json({ error: "Conversation not found." });
  return res.json({ conversation: {
    id: String(conversation._id),
    title: conversation.title,
    messages: (conversation.messages || []).map(conversationMessage),
    updatedAt: conversation.updatedAt,
  } });
}

async function sendConversationMessage(req, res) {
  if (!mongoose.isValidObjectId(req.params.conversationId)) return res.status(400).json({ error: "Conversation ID is invalid." });
  const message = readMessage(req.body?.message);
  if (!message || message.length > 2000) return res.status(400).json({ error: "Enter a message between 1 and 2,000 characters." });
  const conversation = await Conversation.findOne({ _id: req.params.conversationId, user: req.user._id });
  if (!conversation) return res.status(404).json({ error: "Conversation not found." });
  if (conversation.messages.length >= 200) return res.status(409).json({ error: "This conversation reached its message limit. Start a new conversation." });
  try {
    const history = conversation.messages.map(({ role, content }) => ({ role, content }));
    const { response, context } = await answerForUser({ userId: req.user._id, message, history, studentName: req.user.firstName });
    conversation.messages.push(
      { role: "user", content: message },
      { role: "assistant", content: response, sources: context.map(({ noteId, notebook, title }) => ({ note: noteId, notebook, title })) },
    );
    await conversation.save();
    return res.status(201).json({ messages: conversation.messages.slice(-2).map(conversationMessage) });
  } catch (error) {
    console.error("Finnie conversation reply failed:", error.message);
    return res.status(error.statusCode || 502).json({ error: "Finnie could not respond right now. Please try again." });
  }
}

async function chat(req, res) {
  const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
  const message = typeof body.message === "string" ? body.message.trim() : "";
  const history = Array.isArray(body.history) ? body.history : [];

  if (!message || message.length > 2000) {
    return res.status(400).json({ error: "Enter a message between 1 and 2,000 characters." });
  }
  if (history.length > 10 || history.some((item) =>
    !item || !["user", "assistant"].includes(item.role) ||
    typeof item.content !== "string" || item.content.length > 2000
  )) {
    return res.status(400).json({ error: "Conversation history is invalid. Please start a new chat." });
  }

  try {
    const { response } = await answerForUser({ userId: req.user._id, message, history, studentName: req.user.firstName });
    return res.json({ response });
  } catch (error) {
    console.error("Finnie request failed:", error.message);
    let userMessage = "Finnie could not respond right now. Please try again.";
    if (error.code === "AI_NOT_CONFIGURED") {
      userMessage = "Finnie is unavailable because the server is missing GROQ_API_KEY. Configure it in server/.env and restart the server.";
    } else if (error.code === "AI_MODEL_NOT_FREE") {
      userMessage = "Finnie is restricted to the configured Groq Free Plan models. Set GROQ_MODEL to openai/gpt-oss-20b or openai/gpt-oss-120b.";
    } else if (error.code === "AI_AUTH") {
      userMessage = "Finnie could not authenticate with GroqCloud. Check that GROQ_API_KEY is valid.";
    } else if (error.statusCode === 503) {
      userMessage = "Finnie is temporarily busy. Please try again shortly.";
    } else if (error.code === "AI_MODEL") {
      userMessage = "Finnie could not find the configured GroqCloud model. Check GROQ_MODEL in server/.env.";
    } else if (error.code === "AI_CONNECTION") {
      userMessage = "Finnie could not connect to GroqCloud. Check the server's network access and try again.";
    } else if (error.code === "AI_TIMEOUT") {
      userMessage = "GroqCloud took too long to respond. Please try again.";
    } else if (error.code === "AI_UPSTREAM") {
      const detail = String(error.message || "GroqCloud rejected the request.")
        .replaceAll(process.env.GROQ_API_KEY || "\u0000", "[redacted]")
        .replace(/[\r\n]+/g, " ")
        .slice(0, 300);
      userMessage = `GroqCloud rejected the request: ${detail}`;
    }
    return res.status(error.statusCode || 502).json({
      error: userMessage,
    });
  }
}

function focusNoteText(value) {
  return String(value || "")
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<\s*br\s*\/?>|<\/(p|div|li|h[1-6]|tr|blockquote)>/gi, "\n")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'")
    .replace(/\s+/g, " ").trim();
}

async function focusChat(req, res) {
  const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
  const message = readMessage(body.message);
  const history = Array.isArray(body.history) ? body.history : [];
  const noteIds = Array.isArray(body.noteIds) ? [...new Set(body.noteIds.map(String))] : [];
  if (!message || message.length > 2000 || !mongoose.isValidObjectId(body.notebookId) || noteIds.length > 50 || noteIds.some((id) => !mongoose.isValidObjectId(id)) || history.length > 10 || history.some((item) => !item || !["user", "assistant"].includes(item.role) || typeof item.content !== "string" || item.content.length > 2000) || Object.keys(body).some((key) => !["message", "history", "notebookId", "noteIds"].includes(key))) {
    return res.status(400).json({ error: "Focus chat request is invalid." });
  }
  try {
    const notebook = await Notebook.findOne({ _id: body.notebookId, user: req.user._id }).select("_id name").lean();
    if (!notebook) return res.status(404).json({ error: "Notebook not found." });
    const filter = { user: req.user._id, notebook: notebook._id };
    if (noteIds.length) filter._id = { $in: noteIds };
    let notes = await Note.find(filter).sort({ createdAt: 1 }).select("_id title content").lean();
    if (noteIds.length !== notes.length) {
      // A note may have been removed while the focus session was open.
      // Keep the chat useful by falling back to the notebook's current notes.
      notes = await Note.find({ user: req.user._id, notebook: notebook._id })
        .sort({ createdAt: 1 })
        .select("_id title content")
        .lean();
    }
    const context = notes
      .map((note) => ({
        noteId: String(note._id),
        notebook: notebook.name,
        title: note.title,
        content: focusNoteText(note.content).slice(0, 4000),
      }))
      .filter((note) => note.content)
      .slice(0, 6);
    const response = await answer({ message, history, context, externalContext: { sources: [], unavailable: false }, studentName: req.user.firstName });
    return res.json({ response });
  } catch (error) {
    console.error("Focus Finnie request failed:", error.message);
    return res.status(error.statusCode || 502).json({ error: "Finnie could not respond right now. Please try again." });
  }
}

async function deleteConversation(req, res) {
  if (!mongoose.isValidObjectId(req.params.conversationId)) return res.status(400).json({ error: "Conversation ID is invalid." });
  const result = await Conversation.deleteOne({ _id: req.params.conversationId, user: req.user._id });
  if (!result.deletedCount) return res.status(404).json({ error: "Conversation not found." });
  return res.status(204).end();
}

async function renameConversation(req, res) {
  if (!mongoose.isValidObjectId(req.params.conversationId)) return res.status(400).json({ error: "Conversation ID is invalid." });
  const title = readConversationTitle(req.body?.title);
  if (!title) return res.status(400).json({ error: "Chat name must be between 1 and 120 characters." });

  const conversation = await Conversation.findOneAndUpdate(
    { _id: req.params.conversationId, user: req.user._id },
    { $set: { title } },
    { new: true, runValidators: true }
  ).select("_id title updatedAt");
  if (!conversation) return res.status(404).json({ error: "Conversation not found." });

  return res.json({
    conversation: {
      id: String(conversation._id),
      title: conversation.title,
      updatedAt: conversation.updatedAt,
    },
  });
}

module.exports = {
  chat,
  focusChat,
  listConversations,
  createConversation,
  getConversation,
  sendConversationMessage,
  deleteConversation,
  renameConversation,
  makeConversationTitle,
  readConversationTitle,
};
