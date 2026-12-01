const React = require("react");
const {
  Body,
  Column,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Preview,
  Row,
  Section,
  Text,
} = require("@react-email/components");

const h = React.createElement;

function detail(label, value) {
  if (!value) return null;

  return h(
    React.Fragment,
    null,
    h(
      Row,
      { style: styles.detailRow },
      h(Column, { style: styles.detailLabel }, label),
      h(Column, { style: styles.detailValue }, value),
    ),
    h(Hr, { style: styles.rowDivider }),
  );
}

function EventReminderEmail({
  title,
  reminderLead,
  eventWhen,
  eventDate,
  eventTime,
  location,
  description,
}) {
  const summary = `${title} will be happening ${reminderLead}.`;

  return h(
    Html,
    null,
    h(Head),
    h(Preview, null, `Upcoming Event! ${title}. ${summary} ${eventWhen || ""}`),
    h(
      Body,
      { style: styles.body },
      h(
        Container,
        { style: styles.container },
        h(Hr, { style: styles.accent }),
        h(Heading, { as: "h1", style: styles.heading }, "You have an Upcoming Event!"),
        h(Text, { style: styles.summary }, summary),
        h(Hr, { style: styles.mainDivider }),
        detail("Event", title),
        detail("Date", eventDate || eventWhen),
        detail("Time", eventTime),
        detail("Location", location),
        detail("Additional information", description),
        h(
          Section,
          { style: styles.footer },
          h(
            Text,
            { style: styles.footerText },
            "Thank you for using ",
            h("span", { style: styles.brand }, "Finote"),
            ". Have a nice day ahead!",
          ),
        ),
      ),
    ),
  );
}

const styles = {
  body: {
    backgroundColor: "#ffffff",
    color: "#0b1f3a",
    fontFamily: "Arial, Helvetica, sans-serif",
    margin: 0,
    padding: "28px 30px",
  },
  container: { margin: "0 auto", maxWidth: "520px", width: "100%" },
  accent: {
    border: 0,
    borderTop: "4px solid #3b82f6",
    margin: "0 0 24px",
    width: "32px",
  },
  heading: {
    color: "#071b36",
    fontSize: "28px",
    lineHeight: "34px",
    margin: "0 0 10px",
  },
  summary: {
    color: "#334e68",
    fontSize: "15px",
    lineHeight: "22px",
    margin: "0 0 24px",
  },
  mainDivider: { borderColor: "#d9e2ec", margin: "0 0 0" },
  rowDivider: { borderColor: "#d9e2ec", margin: 0 },
  detailRow: { width: "100%" },
  detailLabel: {
    color: "#627d98",
    fontSize: "14px",
    lineHeight: "20px",
    padding: "10px 0",
    verticalAlign: "top",
    width: "128px",
  },
  detailValue: {
    color: "#071b36",
    fontSize: "14px",
    fontWeight: 700,
    lineHeight: "20px",
    padding: "10px 0",
    verticalAlign: "top",
  },
  footer: { marginTop: "22px" },
  footerText: {
    color: "#627d98",
    fontSize: "14px",
    lineHeight: "20px",
    margin: 0,
  },
  brand: { color: "#2563eb", fontWeight: 700 },
};

module.exports = EventReminderEmail;
