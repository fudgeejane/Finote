const express = require("express");
const RequireAuth = require("../middlewares/RequireAuth");
const { record, recordPomodoro, summary } = require("../controllers/LearningActivityController");
const router = express.Router();
router.use(RequireAuth);
router.get("/", summary);
router.post("/", record);
router.post("/pomodoro-completed", recordPomodoro);
module.exports = router;
