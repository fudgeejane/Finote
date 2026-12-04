const mongoose = require("mongoose");
const LoginHistory = require("../models/LoginHistory");
const Session = require("../models/Session");

let legacySessionBackfill;
const LOGIN_HISTORY_RETENTION_MS = 365 * 24 * 60 * 60 * 1000;

const allowedQueryKeys = new Set([
  "page",
  "limit",
  "sort",
  "search",
  "from",
  "to",
  "browser",
  "operatingSystem",
  "device",
  "country",
  "city",
  "status",
]);
const allowedStatuses = new Set(["Active", "Logged Out"]);
const allowedDevices = new Set(["Desktop", "Mobile", "Tablet"]);

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function readQueryString(query, key, maxLength = 120) {
  const value = query[key];
  if (value === undefined) return "";
  if (typeof value !== "string" || value.length > maxLength) {
    throw new Error(`Invalid ${key} filter.`);
  }
  return value.trim();
}

function parseDate(value, endOfDay = false) {
  if (!value) return null;
  if (typeof value !== "string" || value.length > 40) {
    throw new Error("Invalid date filter.");
  }
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const date = dateOnly
    ? new Date(`${value}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}Z`)
    : new Date(value);
  if (Number.isNaN(date.getTime())) throw new Error("Invalid date filter.");
  return date;
}

function getPaginationValue(value, fallback, maximum) {
  if (value === undefined) return fallback;
  if (typeof value !== "string" || !/^\d+$/.test(value)) {
    throw new Error("Invalid pagination.");
  }
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < 1 || number > maximum) {
    throw new Error("Invalid pagination.");
  }
  return number;
}

function addContainsFilter(filter, field, value) {
  if (value) filter[field] = new RegExp(escapeRegex(value), "i");
}

async function backfillLegacySessions() {
  const cursor = Session.find({})
    .populate("user", "email firstName middleName lastName loginHistoryClearedAt")
    .lean()
    .cursor({ batchSize: 200 });
  let batch = [];

  async function saveBatch(sessions) {
    if (!sessions.length) return;
    const sessionIds = sessions.map((session) => session.sessionId);
    const existingIds = new Set(
      await LoginHistory.distinct("sessionId", { sessionId: { $in: sessionIds } })
    );
    const now = new Date();
    const operations = sessions
      .filter((session) => {
        if (!session.user || existingIds.has(session.sessionId)) return false;
        const clearedAt = session.user.loginHistoryClearedAt;
        return !clearedAt || (session.createdAt && session.createdAt > clearedAt);
      })
      .map((session) => {
        const loginDate = session.createdAt || now;
        const sessionExpiresAt = session.sessionExpiresAt || session.expiresAt;
        const expired = sessionExpiresAt <= now;
        const logoutDate = session.revokedAt || (expired ? sessionExpiresAt : null);
        const user = session.user;
        return {
          updateOne: {
            filter: { sessionId: session.sessionId },
            update: {
              $setOnInsert: {
                userId: user._id,
                sessionId: session.sessionId,
                fullName: [user.firstName, user.middleName, user.lastName]
                  .filter(Boolean)
                  .join(" "),
                email: user.email,
                ipAddress: session.ipAddress || "",
                browser: session.browser || "Unknown browser",
                browserVersion: session.browserVersion || "",
                operatingSystem: session.os || "Unknown platform",
                operatingSystemVersion: session.osVersion || "",
                device: session.deviceType || "Desktop",
                userAgent: session.userAgent || "",
                location: session.location || {},
                loginDate,
                sessionExpiresAt,
                logoutDate,
                status: logoutDate ? "Logged Out" : "Active",
                retentionExpiresAt: new Date(loginDate.getTime() + LOGIN_HISTORY_RETENTION_MS),
              },
            },
            upsert: true,
          },
        };
      });
    if (operations.length) await LoginHistory.bulkWrite(operations, { ordered: false });
  }

  for await (const session of cursor) {
    batch.push(session);
    if (batch.length === 200) {
      await saveBatch(batch);
      batch = [];
    }
  }
  await saveBatch(batch);
}

function ensureLegacySessionsBackfilled() {
  if (!legacySessionBackfill) {
    legacySessionBackfill = backfillLegacySessions().catch((error) => {
      legacySessionBackfill = null;
      throw error;
    });
  }
  return legacySessionBackfill;
}

async function getLoginHistory(req, res) {
  try {
    const userId = req.params.userId;
    const isAdmin = req.user.role === "admin";
    if (userId && !mongoose.isValidObjectId(userId)) {
      return res.status(400).json({ error: "Invalid user ID." });
    }
    if (userId && !isAdmin && String(req.user._id) !== userId) {
      return res.status(403).json({ error: "You cannot view another user's login history." });
    }
    if (Object.keys(req.query).some((key) => !allowedQueryKeys.has(key))) {
      return res.status(400).json({ error: "Unsupported login history filter." });
    }

    const page = getPaginationValue(req.query.page, 1, 100000);
    const limit = getPaginationValue(req.query.limit, 25, 100);
    const sort = req.query.sort === undefined ? "desc" : req.query.sort;
    if (sort !== "asc" && sort !== "desc") {
      return res.status(400).json({ error: "Sort must be asc or desc." });
    }

    const search = readQueryString(req.query, "search");
    const browser = readQueryString(req.query, "browser", 80);
    const operatingSystem = readQueryString(req.query, "operatingSystem", 80);
    const device = readQueryString(req.query, "device", 20);
    const country = readQueryString(req.query, "country", 120);
    const city = readQueryString(req.query, "city", 120);
    const status = readQueryString(req.query, "status", 20);
    if (device && !allowedDevices.has(device)) {
      return res.status(400).json({ error: "Invalid device filter." });
    }
    if (status && !allowedStatuses.has(status)) {
      return res.status(400).json({ error: "Invalid status filter." });
    }

    const from = parseDate(readQueryString(req.query, "from", 40));
    const to = parseDate(readQueryString(req.query, "to", 40), true);
    if (from && to && from > to) {
      return res.status(400).json({ error: "The start date must be before the end date." });
    }

    await ensureLegacySessionsBackfilled();

    const filter = { userId: userId || req.user._id };
    if (isAdmin && !userId) delete filter.userId;
    if (search) {
      const searchPattern = new RegExp(escapeRegex(search), "i");
      filter.$or = [{ fullName: searchPattern }, { email: searchPattern }];
    }
    if (from || to) {
      filter.loginDate = {};
      if (from) filter.loginDate.$gte = from;
      if (to) filter.loginDate.$lte = to;
    }
    if (status) filter.status = status;
    addContainsFilter(filter, "browser", browser);
    addContainsFilter(filter, "operatingSystem", operatingSystem);
    addContainsFilter(filter, "device", device);
    addContainsFilter(filter, "location.country", country);
    addContainsFilter(filter, "location.city", city);

    const [history, total] = await Promise.all([
      LoginHistory.find(filter)
        .sort({ loginDate: sort === "asc" ? 1 : -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      LoginHistory.countDocuments(filter),
    ]);
    const sessions = await Session.find({
      sessionId: { $in: history.map((record) => record.sessionId) },
    })
        .select("sessionId revokedAt lastUsedAt")
        .lean();
    const sessionById = new Map(sessions.map((session) => [session.sessionId, session]));
    history.forEach((record) => {
      const session = sessionById.get(record.sessionId);
      record.lastActiveAt =
        session?.lastUsedAt || record.logoutDate || record.loginDate;
      record.isCurrentDevice = record.sessionId === req.sessionId;
    });

    const activeHistory = history.filter((record) => record.status === "Active");
    if (activeHistory.length) {
      const now = new Date();
      const ended = activeHistory.filter((record) => {
        const revokedAt = sessionById.get(record.sessionId)?.revokedAt;
        return revokedAt || record.sessionExpiresAt <= now;
      });
      if (ended.length) {
        const updates = ended.map((record) => {
          record.logoutDate =
            sessionById.get(record.sessionId)?.revokedAt || record.sessionExpiresAt;
          record.status = "Logged Out";
          return {
            updateOne: {
              filter: { _id: record._id, status: "Active", logoutDate: null },
              update: {
                $set: { logoutDate: record.logoutDate, status: "Logged Out" },
              },
            },
          };
        });
        await LoginHistory.bulkWrite(updates);
      }
    }

    return res.status(200).json({
      history,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    if (error instanceof Error && /^(Invalid|Unsupported|The start date)/.test(error.message)) {
      return res.status(400).json({ error: error.message });
    }
    console.error("Login history could not be loaded:", error.message);
    return res.status(500).json({ error: "Could not load login history." });
  }
}

module.exports = { getLoginHistory };
