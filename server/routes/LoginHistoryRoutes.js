const express = require("express");
const RequireAuth = require("../middlewares/RequireAuth");
const RequireAdmin = require("../middlewares/RequireAdmin");
const { getLoginHistory } = require("../controllers/LoginHistoryController");

const router = express.Router();

router.get("/admin", RequireAuth, RequireAdmin, getLoginHistory);
router.get("/", RequireAuth, getLoginHistory);
router.get("/:userId", RequireAuth, getLoginHistory);

module.exports = router;
