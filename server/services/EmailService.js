const React = require("react");
const transporter = require("../config/email");
const VerificationEmail = require("../emails/VerificationEmail");
const PasswordResetEmail = require("../emails/PasswordResetEmail");
const ClassReminderEmail = require("../emails/ClassReminderEmail");
const EventReminderEmail = require("../emails/EventReminderEmail");
const NotificationEmail = require("../emails/NotificationEmail");

function formatTime(date, timezone) {
  return new Date(date).toLocaleTimeString("en", {
    timeZone: timezone,
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatDate(date, timezone) {
  return new Intl.DateTimeFormat("en", {
    timeZone: timezone,
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date(date));
}

function formatClockValue(value) {
  const [hours, minutes] = String(value || "").split(":").map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return "";
  return new Date(Date.UTC(2000, 0, 1, hours, minutes)).toLocaleTimeString("en", {
    timeZone: "UTC",
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatEndTime(occurrence, endTime, timezone) {
  const [hours, minutes] = String(endTime).split(":").map(Number);
  const dateParts = new Intl.DateTimeFormat("en", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(occurrence));
  const localDate = Object.fromEntries(
    dateParts.map(({ type, value }) => [type, value]),
  );
  const year = Number(localDate.year);
  const month = Number(localDate.month);
  const day = Number(localDate.day);
  let end = new Date(Date.UTC(year, month - 1, day, hours, minutes));

  for (let attempt = 0; attempt < 3; attempt++) {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(end);
    const values = Object.fromEntries(
      parts.map(({ type, value }) => [type, value]),
    );
    const actual = Date.UTC(
      Number(values.year),
      Number(values.month) - 1,
      Number(values.day),
      Number(values.hour),
      Number(values.minute),
    );
    const desired = Date.UTC(year, month - 1, day, hours, minutes);
    end = new Date(end.getTime() + desired - actual);
  }

  return formatTime(end, timezone);
}

function reminderLead(amount) {
  return Number(amount) === 60 ? "1 hour" : `${amount} minutes`;
}

function formatClassReminderDetails(data) {
  const timezone = data.timezone || "UTC";
  const occurrence = data.occurrence ? new Date(data.occurrence) : null;
  const hasOccurrence = occurrence && !Number.isNaN(occurrence.getTime());
  const classDate = hasOccurrence ? formatDate(occurrence, timezone) : "";
  const startTime = hasOccurrence ? formatTime(occurrence, timezone) : formatClockValue(data.startTime);
  const endTime = hasOccurrence ? formatEndTime(occurrence, data.endTime, timezone) : formatClockValue(data.endTime);
  const room = data.room || "";
  const building = data.building || "";
  const title = data.courseName || data.subject || "Upcoming class";

  return {
    subject: title,
    courseName: title,
    courseCode: data.courseCode || data.code || "",
    classDate,
    startTime,
    endTime,
    reminderLead: data.reminderMinutes == null ? "" : reminderLead(data.reminderMinutes),
    instructor: data.instructor || "",
    room,
    building,
    classType: data.classType || data.type || "",
    section: data.section || "",
    days: data.days || [],
    timezone,
    notes: data.notes || "",
    occurrence: data.occurrence,
  };
}

function reminderLabel(amount, unit) {
  if (Number(amount) === 1 && unit === "days") return "tomorrow";
  if (Number(amount) === 1 && unit === "weeks") return "next week";
  const singular = Number(amount) === 1 ? unit.slice(0, -1) : unit;
  return `in ${amount} ${singular}`;
}

function formatEventReminderDetails(data) {
  const timezone = data.timezone || "UTC";
  const startsAt = new Date(data.startsAt);
  const endsAt = new Date(data.endsAt || data.startsAt);
  const startDate = formatDate(startsAt, timezone);
  const endDate = formatDate(
    data.allDay ? new Date(endsAt.getTime() - 24 * 60 * 60 * 1000) : endsAt,
    timezone,
  );
  const startTime = formatTime(startsAt, timezone);
  const endTime = formatTime(endsAt, timezone);
  let eventWhen;

  if (data.allDay) {
    eventWhen = startDate === endDate
      ? `${startDate} (all day)`
      : `${startDate} – ${endDate} (all day)`;
  } else if (startDate === endDate) {
    eventWhen = `${startDate} from ${startTime} to ${endTime}`;
  } else {
    eventWhen = `${startDate} at ${startTime} to ${endDate} at ${endTime}`;
  }

  return {
    title: data.title || "Upcoming event",
    reminderLead: data.reminderLead || reminderLabel(data.reminderAmount, data.reminderUnit),
    eventWhen,
    eventDate: data.allDay || startDate === endDate ? (startDate === endDate ? startDate : `${startDate} to ${endDate}`) : startDate,
    eventTime: data.allDay ? "All day" : `${startTime} to ${endTime}`,
    location: data.location || "",
    description: data.description || "",
  };
}

async function sendVerificationEmail(email, code) {
  const { render } = await import("@react-email/render");
  const html = await render(React.createElement(VerificationEmail, { code }));

  await transporter.sendMail({
    from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
    to: email,
    subject: "Your Finote verification code",
    html,
  });
}

async function sendPasswordResetEmail(email, code) {
  const { render } = await import("@react-email/render");
  const html = await render(React.createElement(PasswordResetEmail, { code }));

  await transporter.sendMail({
    from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
    to: email,
    subject: "Your Finote password reset code",
    html,
  });
}

async function sendClassReminder(email, schedule, occurrence) {
  const details = formatClassReminderDetails({
    subject: schedule.subject,
    code: schedule.code,
    occurrence,
    endTime: schedule.endTime,
    reminderMinutes: schedule.reminder,
    timezone: schedule.timezone,
    instructor: schedule.instructor,
    room: schedule.room,
    building: schedule.building,
    type: schedule.type,
    section: schedule.section,
    days: schedule.days,
    notes: schedule.notes,
  });
  const { render } = await import("@react-email/render");
  const html = await render(
    React.createElement(ClassReminderEmail, details),
  );
  await transporter.sendMail({
    from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
    to: email,
    subject: `Upcoming class: ${schedule.subject}`,
    text: [
      "Upcoming class",
      details.subject,
      `Date: ${details.classDate}`,
      `Time: ${details.startTime} to ${details.endTime}`,
      `Reminder: ${details.reminderLead} before class`,
      details.courseCode && `Course code: ${details.courseCode}`,
      details.instructor && `Instructor: ${details.instructor}`,
      details.room && `Room: ${details.room}`,
      details.building && `Building: ${details.building}`,
      details.classType && `Class type: ${details.classType}`,
      details.section && `Section: ${details.section}`,
      details.days?.length && `Days: ${details.days.join(", ")}`,
      details.timezone && `Timezone: ${details.timezone}`,
      details.notes && `Additional notes: ${details.notes}`,
      "",
      "Thank you for using Finote.",
    ].filter(Boolean).join("\n"),
    html,
  });
}

async function sendNotificationEmail(email, notification) {
  const { render } = await import("@react-email/render");
  const reminderData = notification.reminderData || {};
  const isClassReminder = notification.type === "class-reminder" && reminderData.occurrence;
  const isEventReminder = notification.type === "event-reminder" && reminderData.startsAt;
  const details = isClassReminder
    ? formatClassReminderDetails(reminderData)
    : isEventReminder
      ? formatEventReminderDetails(reminderData)
      : null;
  const subject = isClassReminder
    ? `Upcoming Class: ${details.courseCode ? `${details.courseCode}: ` : ""}${details.subject}`
    : isEventReminder
    ? `Upcoming Event: ${details.title}`
      : notification.title;
  const text = isClassReminder
    ? [
      subject,
      `Date: ${details.classDate}`,
      `Time: ${details.startTime} to ${details.endTime}`,
      `Reminder: ${details.reminderLead} before class`,
      details.courseCode && `Course code: ${details.courseCode}`,
      details.instructor && `Instructor: ${details.instructor}`,
      details.room && `Room: ${details.room}`,
      details.building && `Building: ${details.building}`,
      details.classType && `Class type: ${details.classType}`,
      details.section && `Section: ${details.section}`,
      details.days?.length && `Days: ${details.days.join(", ")}`,
      details.timezone && `Timezone: ${details.timezone}`,
      details.notes && `Additional notes: ${details.notes}`,
      "",
      "Thank you for using Finote.",
    ].filter(Boolean).join("\n")
    : isEventReminder
      ? [subject, `When: ${details.eventWhen}`, details.location && `Location: ${details.location}`, details.description && `Additional information: ${details.description}`, "", "Thank you for using Finote."].filter(Boolean).join("\n")
      : `${notification.title}\n\n${notification.message}\n\nThank you for using Finote.`;
  const html = isClassReminder
    ? await render(React.createElement(ClassReminderEmail, details))
    : isEventReminder
      ? await render(React.createElement(EventReminderEmail, details))
      : await render(React.createElement(NotificationEmail, notification));
  await transporter.sendMail({
    from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
    to: email,
    subject,
    messageId: `<finote-notification-${notification._id}@${process.env.EMAIL_DOMAIN || "finote.local"}>`,
    text,
    html,
  });
}

async function sendFeedbackEmail({ name, email, feedbackType, subject, message }) {
  const text = [
    `New feedback: ${feedbackType}`,
    "",
    "A message was submitted through the Help & Legal feedback form in Finote.",
    "",
    `Name: ${name}`,
    `Email: ${email}`,
    `Feedback type: ${feedbackType}`,
    `Subject: ${subject}`,
    "",
    "Message:",
    message,
    "",
    "This message was sent automatically by Finote.",
  ].join("\n");

  await transporter.sendMail({
    from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
    to: "francinejane.sd@gmail.com",
    replyTo: email,
    subject: `[Finote feedback: ${feedbackType}] ${subject}`,
    text,
  });
}

async function sendContactEmail({ name, email, subject, message }) {
  const recipient = process.env.CONTACT_EMAIL?.trim() || process.env.EMAIL_USER?.trim();
  if (!recipient) {
    throw new Error("CONTACT_EMAIL or EMAIL_USER must be configured to receive contact messages.");
  }

  await transporter.sendMail({
    from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
    to: recipient,
    replyTo: email,
    subject: `[Finote contact] ${subject}`,
    text: [
      "A message was submitted through the public contact form in Finote.",
      "",
      `Name: ${name}`,
      `Email: ${email}`,
      `Subject: ${subject}`,
      "",
      "Message:",
      message,
    ].join("\n"),
  });
}

module.exports = {
  sendVerificationEmail,
  sendPasswordResetEmail,
  sendClassReminder,
  formatClassReminderDetails,
  formatEventReminderDetails,
  sendNotificationEmail,
  sendFeedbackEmail,
  sendContactEmail,
};
