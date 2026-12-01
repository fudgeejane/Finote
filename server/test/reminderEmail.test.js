const assert = require("node:assert/strict");
const { test } = require("node:test");
const React = require("react");
const { render } = require("@react-email/render");
const ClassReminderEmail = require("../emails/ClassReminderEmail");
const EventReminderEmail = require("../emails/EventReminderEmail");
const transporter = require("../config/email");
const {
  formatClassReminderDetails,
  formatEventReminderDetails,
  sendNotificationEmail,
} = require("../services/EmailService");

test("class reminder includes the course, schedule details, notes, and escaped text", async () => {
  const html = await render(
    React.createElement(ClassReminderEmail, {
      courseName: "Biology <101>",
      courseCode: "",
      classDate: "Monday, June 1, 2026",
      startTime: "2:00 PM",
      endTime: "3:00 PM",
      reminderLead: "1 hour",
      instructor: "Dr. Lee & Co.",
      room: "Room 204",
      classType: "Lecture",
      notes: "Bring <ID> & lab notes.",
    }),
  );

  assert.match(html, /Upcoming Class!/);
  assert.match(html, /Subject: Biology &lt;101&gt;/);
  assert.doesNotMatch(html, /Subject: :/);
  assert.match(html, /Additional notes/);
  assert.match(html, /Bring &lt;ID&gt; &amp; lab notes\./);
  assert.match(html, /Dr. Lee &amp; Co\./);
  assert.match(html, /Thank you for using Finote/);
});

test("event reminder handles all-day ranges, natural lead wording, and optional fields", async () => {
  const data = formatEventReminderDetails({
    title: "Conference <Q&A>",
    description: "Bring <ID> & badge.",
    location: "Hall & Room",
    startsAt: "2026-12-03T16:00:00.000Z",
    endsAt: "2026-12-05T16:00:00.000Z",
    allDay: true,
    timezone: "Asia/Manila",
    reminderAmount: 1,
    reminderUnit: "days",
  });
  const html = await render(React.createElement(EventReminderEmail, data));

  assert.equal(data.reminderLead, "tomorrow");
  assert.match(data.eventWhen, /Friday, December 4, 2026 – Saturday, December 5, 2026 \(all day\)/);
  assert.match(html, /Upcoming Event!/);
  assert.match(html, /Conference &lt;Q&amp;A&gt;/);
  assert.match(html, /tomorrow/);
  assert.match(html, /Friday, December 4, 2026 – Saturday, December 5, 2026 \(all day\)/);
  assert.match(html, /Additional information/);
  assert.match(html, /Bring &lt;ID&gt; &amp; badge\./);

  const withoutOptionalFields = await render(React.createElement(EventReminderEmail, {
    title: "Quiet event",
    reminderLead: "in 2 hours",
    eventWhen: "Friday, December 11, 2026 from 9:00 AM to 10:00 AM",
  }));
  assert.doesNotMatch(withoutOptionalFields, /Location/);
  assert.doesNotMatch(withoutOptionalFields, /Additional information/);
});

test("notification dispatch selects reminder templates and keeps timezone-aware details", async () => {
  const messages = [];
  const originalSendMail = transporter.sendMail;
  transporter.sendMail = async (message) => {
    messages.push(message);
  };

  try {
    await sendNotificationEmail("student@example.test", {
      _id: "class-notification",
      type: "class-reminder",
      title: "generic title should not be used",
      message: "generic message should not be used",
      href: "/schedule",
      reminderData: {
        subject: "Physics",
        code: "PHY101",
        occurrence: "2026-11-30T06:00:00.000Z",
        startTime: "14:00",
        endTime: "15:00",
        reminderMinutes: 60,
        timezone: "Asia/Manila",
        notes: "Bring calculator",
      },
    });
    await sendNotificationEmail("student@example.test", {
      _id: "event-notification",
      type: "event-reminder",
      title: "generic title should not be used",
      message: "generic message should not be used",
      href: "/schedule",
      reminderData: {
        title: "Planning meeting",
        startsAt: "2026-12-03T06:00:00.000Z",
        endsAt: "2026-12-03T07:00:00.000Z",
        allDay: false,
        timezone: "Asia/Manila",
        reminderAmount: 2,
        reminderUnit: "hours",
      },
    });
  } finally {
    transporter.sendMail = originalSendMail;
  }

  assert.equal(messages.length, 2);
  assert.equal(messages[0].subject, "Upcoming Class: PHY101: Physics");
  assert.match(messages[0].html, /Upcoming Class!/);
  assert.match(messages[0].text, /Bring calculator/);
  assert.equal(messages[1].subject, "Upcoming Event: Planning meeting");
  assert.match(messages[1].html, /Upcoming Event!/);
  assert.match(messages[1].html, /Thursday, December 3, 2026 from 2:00 PM to 3:00 PM/);
});

test("reminder formatters preserve multi-day timed events without collapsing the end", () => {
  const details = formatEventReminderDetails({
    title: "Workshop",
    startsAt: "2026-12-03T06:00:00.000Z",
    endsAt: "2026-12-05T08:00:00.000Z",
    timezone: "Asia/Manila",
    reminderAmount: 90,
    reminderUnit: "minutes",
  });
  assert.equal(details.reminderLead, "in 90 minutes");
  assert.match(details.eventWhen, /Thursday, December 3, 2026 at 2:00 PM to Saturday, December 5, 2026 at 4:00 PM/);

  const classDetails = formatClassReminderDetails({
    subject: "Physics",
    startTime: "14:00",
    endTime: "15:00",
    reminderMinutes: 15,
    timezone: "Asia/Manila",
  }, "2026-11-30T06:00:00.000Z");
  assert.equal(classDetails.startTime, "2:00 PM");
  assert.equal(classDetails.endTime, "3:00 PM");
  assert.equal(classDetails.reminderLead, "15 minutes");
});
