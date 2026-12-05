
const path = require("path");

require("dotenv").config({ path: path.join(__dirname, ".env") });

const AuthRoutes = require("./routes/AuthRoutes")
const UserRoutes = require("./routes/UserRoutes");
const NotebookRoutes = require("./routes/NotebookRoutes");
const NoteRoutes = require("./routes/NoteRoutes");
const StudyMaterialRoutes = require("./routes/StudyMaterialRoutes");
const RecallRushRoutes = require("./routes/RecallRushRoutes");
const ScheduleRoutes = require("./routes/ScheduleRoutes");
const UpcomingEventRoutes = require("./routes/UpcomingEventRoutes");
const LearningActivityRoutes = require("./routes/LearningActivityRoutes");
const FinnieRoutes = require("./routes/FinnieRoutes");
const NotificationRoutes = require("./routes/NotificationRoutes");
const SearchRoutes = require("./routes/SearchRoutes");
const FeedbackRoutes = require("./routes/FeedbackRoutes");
const LoginHistoryRoutes = require("./routes/LoginHistoryRoutes");
const {
  startScheduleReminderWorker,
  processDueReminders,
} = require("./services/ScheduleReminderService");
const {
  startNotificationEmailWorker,
  processPendingNotificationEmails,
} = require("./services/NotificationService");

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const cookieParser = require("cookie-parser");
const mongoose = require("mongoose");
const app = express();

if (process.env.TRUST_PROXY_HOPS !== undefined) {
  const trustedProxyHops = Number(process.env.TRUST_PROXY_HOPS);
  if (!Number.isSafeInteger(trustedProxyHops) || trustedProxyHops < 0 || trustedProxyHops > 10) {
    throw new Error("TRUST_PROXY_HOPS must be a whole number from 0 to 10.");
  }
  app.set("trust proxy", trustedProxyHops);
}

app.use(helmet());

app.use(
  cors({
    origin: (process.env.CLIENT_URL?.trim() || "http://localhost:5173").replace(/\/+$/, ""),
    credentials: true,
  })
);

app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

let vercelDatabaseConnection;

async function connectVercelDatabase() {
  if (mongoose.connection.readyState === 1) return;

  if (!process.env.MONGODB_URI?.trim()) {
    throw new Error("MONGODB_URI is not configured.");
  }

  if (!vercelDatabaseConnection) {
    vercelDatabaseConnection = mongoose.connect(process.env.MONGODB_URI, {
      serverSelectionTimeoutMS: 5000,
    });
  }

  const pendingConnection = vercelDatabaseConnection;
  try {
    await pendingConnection;
  } finally {
    if (vercelDatabaseConnection === pendingConnection) {
      vercelDatabaseConnection = undefined;
    }
  }
}

if (process.env.VERCEL === "1") {
  app.use("/api", async (req, res, next) => {
    const requestPath = req.originalUrl.split("?")[0].replace(/\/+$/, "");
    if (requestPath === "/api/contact") {
      return next();
    }

    try {
      await connectVercelDatabase();
      return next();
    } catch (error) {
      console.error("MongoDB connection unavailable:", error.message);
      return res.status(503).json({
        error: "Database is temporarily unavailable. Please try again.",
      });
    }
  });
}

app.get("/api/health", (req, res) => {
  const databaseConnected = mongoose.connection.readyState === 1;
  res.status(databaseConnected ? 200 : 503).json({
    status: databaseConnected ? "ok" : "unavailable",
    database: databaseConnected ? "connected" : "disconnected",
    aiGeneration: process.env.GROQ_API_KEY?.trim()
      ? "configured"
      : "not configured",
  });
});

app.use("/api", (req, res, next) => {
  const requestPath = req.originalUrl.split("?")[0].replace(/\/+$/, "");
  if (
    requestPath === "/api/auth/refresh" ||
    requestPath === "/api/contact" ||
    mongoose.connection.readyState === 1
  ) {
    return next();
  }
  return res.status(503).json({ error: "Database is temporarily unavailable. Please try again." });
});

app.get("/api/internal/cron", async (req, res) => {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    return res.status(500).json({ error: "Cron is not configured." });
  }
  if (req.get("authorization") !== `Bearer ${cronSecret}`) {
    return res.sendStatus(401);
  }

  try {
    await Promise.all([
      processDueReminders(),
      processPendingNotificationEmails(),
    ]);
    return res.status(200).json({ status: "ok" });
  } catch (error) {
    console.error("Scheduled worker run failed:", error.message);
    return res.status(500).json({ error: "Scheduled worker run failed." });
  }
});

const port = process.env.PORT || 5000;

const DATABASE_RETRY_DELAY_MS = 5000;
let reconnectTimer;
let connectionAttemptInProgress = false;
let backgroundWorkersStarted = false;

function scheduleDatabaseReconnect() {
  if (reconnectTimer || mongoose.connection.readyState === 1) return;
  reconnectTimer = setTimeout(() => {
    reconnectTimer = undefined;
    void connectToDatabase();
  }, DATABASE_RETRY_DELAY_MS);
}

async function connectToDatabase() {
  if (connectionAttemptInProgress || mongoose.connection.readyState === 1) return;
  connectionAttemptInProgress = true;
  try {
    await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    console.log("MongoDB connected");
    if (!backgroundWorkersStarted) {
      startScheduleReminderWorker();
      startNotificationEmailWorker();
      backgroundWorkersStarted = true;
    }
  } catch (error) {
    console.error("MongoDB connection unavailable; retrying shortly:", error.message);
    scheduleDatabaseReconnect();
  } finally {
    connectionAttemptInProgress = false;
  }
}

if (process.env.VERCEL !== "1") {
  mongoose.connection.on("disconnected", () => {
    console.error("MongoDB disconnected; API requests will be unavailable until it reconnects.");
    scheduleDatabaseReconnect();
  });
}

function startServer() {
  const requiredEnvironmentVariables = [
    "MONGODB_URI",
    "CODE_PEPPER",
    "JWT_ACCESS_SECRET",
    "EMAIL_USER",
    "EMAIL_PASS",
  ];
  const missingEnvironmentVariables = requiredEnvironmentVariables.filter(
    (name) => !process.env[name]?.trim()
  );

  if (missingEnvironmentVariables.length > 0) {
    throw new Error(
      `Missing required server/.env values: ${missingEnvironmentVariables.join(", ")}`
    );
  }

  app.listen(port, () => {
    console.log(`API running at http://localhost:${port}`);
  });
  void connectToDatabase();
}

app.use("/api/auth", AuthRoutes);
app.use("/api/users", UserRoutes);
app.use("/api/notebooks", NotebookRoutes);
app.use("/api/notes", NoteRoutes);
app.use("/api/study-materials", StudyMaterialRoutes);
app.use("/api/recall-rush", RecallRushRoutes);
app.use("/api/learning-activity", LearningActivityRoutes);
app.use("/api/schedules", ScheduleRoutes);
app.use("/api/events", UpcomingEventRoutes);
app.use("/api/finnie", FinnieRoutes);
app.use("/api/notifications", NotificationRoutes);
app.use("/api/search", SearchRoutes);
app.use("/api/feedback", FeedbackRoutes);
app.use("/api/contact", require("./routes/ContactRoutes"));
app.use("/api/login-history", LoginHistoryRoutes);

app.use((error, req, res, next) => {
  if (error.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Request body must be valid JSON." });
  }

  return next(error);
});

if (require.main === module && process.env.VERCEL !== "1") {
  try {
    startServer();
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
}

module.exports = app;
