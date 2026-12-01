const express = require("express");
const RequireAuth = require("../middlewares/RequireAuth");
const { chat, focusChat, listConversations, createConversation, getConversation, sendConversationMessage, deleteConversation, renameConversation } = require("../controllers/FinnieController");

const router = express.Router();
router.use(RequireAuth);
router.post("/chat", chat);
router.post("/focus-chat", focusChat);
router.get("/conversations", listConversations);
router.post("/conversations", createConversation);
router.get("/conversations/:conversationId", getConversation);
router.post("/conversations/:conversationId/messages", sendConversationMessage);
router.patch("/conversations/:conversationId", renameConversation);
router.delete("/conversations/:conversationId", deleteConversation);

module.exports = router;
