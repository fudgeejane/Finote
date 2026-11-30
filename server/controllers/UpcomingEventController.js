const mongoose = require("mongoose");
const EventReminder = require("../models/EventReminder");
const Notification = require("../models/Notification");
const UpcomingEvent = require("../models/UpcomingEvent");
const { localDateTimeToUtc } = require("../utils/ZonedDateTime");

const REMINDER_UNITS = ["minutes", "hours", "days", "weeks"];
const MINUTES_PER_UNIT = { minutes: 1, hours: 60, days: 1440, weeks: 10080 };
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

function validate(body) {
  const {
    title,
    description = "",
    location = "",
    startDate = body.date,
    endDate = body.date || startDate,
    timezone,
    reminders = [],
  } = body;
  const allDay = body.allDay === true;
  if (body.allDay !== undefined && typeof body.allDay !== "boolean") {
    throw Object.assign(new Error("All-day must be true or false."), { statusCode: 400 });
  }
  const startTime = allDay ? "00:00" : body.startTime;
  const endTime = allDay ? "00:00" : body.endTime;
  if (typeof title !== "string" || !title.trim() || title.trim().length > 160) {
    throw Object.assign(new Error("Enter an event title (up to 160 characters)."), { statusCode: 400 });
  }
  if (typeof description !== "string" || description.length > 2000) {
    throw Object.assign(new Error("Description must be 2000 characters or fewer."), { statusCode: 400 });
  }
  if (typeof location !== "string" || location.length > 160) {
    throw Object.assign(new Error("Location must be 160 characters or fewer."), { statusCode: 400 });
  }
  if (
    typeof startDate !== "string" || !DATE_PATTERN.test(startDate) ||
    typeof endDate !== "string" || !DATE_PATTERN.test(endDate) ||
    !TIME_PATTERN.test(startTime || "") || !TIME_PATTERN.test(endTime || "") ||
    endDate < startDate || (!allDay && endDate === startDate && endTime <= startTime)
  ) {
    throw Object.assign(new Error("Enter a valid event date range and start/end time."), { statusCode: 400 });
  }
  for (const date of [startDate, endDate]) {
    const [year, month, day] = date.split("-").map(Number);
    const calendarDate = new Date(Date.UTC(year, month - 1, day));
    if (
      calendarDate.getUTCFullYear() !== year ||
      calendarDate.getUTCMonth() !== month - 1 ||
      calendarDate.getUTCDate() !== day
    ) {
      throw Object.assign(new Error("Event date is invalid."), { statusCode: 400 });
    }
  }
  if (typeof timezone !== "string" || !timezone.trim()) {
    throw Object.assign(new Error("Timezone is required."), { statusCode: 400 });
  }
  try {
    new Intl.DateTimeFormat("en", { timeZone: timezone });
  } catch {
    throw Object.assign(new Error("Timezone is invalid."), { statusCode: 400 });
  }
  if (!Array.isArray(reminders) || reminders.length > 10) {
    throw Object.assign(new Error("Choose up to 10 event reminders."), { statusCode: 400 });
  }
  const normalizedReminders = reminders.map((reminder) => {
    if (
      !reminder || !Number.isInteger(reminder.amount) || reminder.amount < 1 ||
      reminder.amount > 365 || !REMINDER_UNITS.includes(reminder.unit)
    ) {
      throw Object.assign(new Error("Reminder offsets must be 1–365 minutes, hours, days, or weeks."), { statusCode: 400 });
    }
    return { amount: reminder.amount, unit: reminder.unit };
  });
  const offsets = normalizedReminders.map(({ amount, unit }) => amount * MINUTES_PER_UNIT[unit]);
  if (new Set(offsets).size !== offsets.length) {
    throw Object.assign(new Error("Reminder offsets must be unique."), { statusCode: 400 });
  }
  const startsAt = localDateTimeToUtc(startDate, startTime, timezone);
  const endDateExclusive = allDay ? addCalendarDays(endDate, 1) : endDate;
  const endsAt = localDateTimeToUtc(endDateExclusive, endTime, timezone);
  if (endsAt <= startsAt) {
    throw Object.assign(new Error("Event end must be after its start."), { statusCode: 400 });
  }
  return {
    title: title.trim(),
    description: description.trim(),
    location: location.trim(),
    startsAt,
    endsAt,
    allDay,
    timezone: timezone.trim(),
    reminders: normalizedReminders,
  };
}

function addCalendarDays(date, amount) {
  const value = new Date(`${date}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + amount);
  return `${value.getUTCFullYear()}-${String(value.getUTCMonth() + 1).padStart(2, "0")}-${String(value.getUTCDate()).padStart(2, "0")}`;
}

function localDate(value, timezone) {
  const dateParts = new Intl.DateTimeFormat("en", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(value);
  const dateValues = Object.fromEntries(dateParts.map(({ type, value }) => [type, value]));
  return `${dateValues.year}-${dateValues.month}-${dateValues.day}`;
}

function eventInput(event) {
  const startDate = localDate(event.startsAt, event.timezone);
  const endDate = localDate(
    event.allDay ? new Date(event.endsAt.getTime() - 1) : event.endsAt,
    event.timezone,
  );
  const time = (value) => new Intl.DateTimeFormat("en-GB", {
    timeZone: event.timezone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(value);
  return {
    id: String(event._id),
    title: event.title,
    description: event.description,
    location: event.location || "",
    date: startDate,
    startDate,
    endDate,
    allDay: event.allDay === true,
    startTime: time(event.startsAt),
    endTime: time(event.endsAt),
    startsAt: event.startsAt,
    endsAt: event.endsAt,
    timezone: event.timezone,
    reminders: event.reminders,
    createdAt: event.createdAt,
    updatedAt: event.updatedAt,
  };
}

function handle(res, error, action) {
  if (error.statusCode === 400 || error.name === "ValidationError") return res.status(400).json({ error: error.message });
  console.error(`${action} event failed:`, error.message);
  return res.status(500).json({ error: `Could not ${action} event.` });
}

async function cancelPendingReminders(eventId) {
  await Promise.all([
    EventReminder.deleteMany({ event: eventId, status: { $ne: "sent" } }),
    Notification.updateMany(
      { dedupeKey: { $regex: `^event:${eventId}:` }, "email.status": "pending" },
      { $set: { "email.status": "disabled" } },
    ),
  ]);
}

async function list(req, res) {
  try {
    const events = await UpcomingEvent.find({ user: req.user._id }).sort({ startsAt: 1 }).lean();
    return res.json({ events: events.map(eventInput) });
  } catch (error) { return handle(res, error, "load"); }
}

async function create(req, res) {
  try {
    const data = validate(req.body || {});
    const event = await UpcomingEvent.create({ ...data, user: req.user._id });
    return res.status(201).json({ event: eventInput(event) });
  } catch (error) { return handle(res, error, "create"); }
}

async function update(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: "Event ID is invalid." });
  try {
    const event = await UpcomingEvent.findOne({ _id: req.params.id, user: req.user._id });
    if (!event) return res.status(404).json({ error: "Event not found." });
    const data = validate(req.body || {});
    Object.assign(event, data);
    event.reminderRevision = (event.reminderRevision || 0) + 1;
    await event.save();
    await cancelPendingReminders(event._id);
    return res.json({ event: eventInput(event) });
  } catch (error) { return handle(res, error, "update"); }
}

async function remove(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: "Event ID is invalid." });
  try {
    const event = await UpcomingEvent.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!event) return res.status(404).json({ error: "Event not found." });
    await cancelPendingReminders(event._id);
    return res.json({ message: "Event deleted." });
  } catch (error) { return handle(res, error, "delete"); }
}

module.exports = { list, create, update, remove, validate };
