const React = require("react");
const { Html, Head, Preview, Body, Container, Heading, Text, Section } = require("@react-email/components");

function NotificationEmail({ title, message }) {
  return React.createElement(Html, null,
    React.createElement(Head),
    React.createElement(Preview, null, message),
    React.createElement(Body, { style: { backgroundColor: "#f8fafc", fontFamily: "Arial, sans-serif", color: "#1e293b" } },
      React.createElement(Container, { style: { maxWidth: "560px", margin: "32px auto", padding: "28px", backgroundColor: "#ffffff", borderRadius: "12px" } },
        React.createElement(Text, { style: { color: "#2563eb", fontWeight: 700 } }, "Finote"),
        React.createElement(Heading, { as: "h1", style: { fontSize: "22px" } }, title),
        React.createElement(Text, null, message),
        React.createElement(Section, { style: { marginTop: "28px" } },
          React.createElement(Text, { style: { color: "#64748b", fontSize: "12px", lineHeight: "19px", margin: 0 } }, "Thank you for using Finote."),
        ),
      ),
    ),
  );
}
module.exports = NotificationEmail;
