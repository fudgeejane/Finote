import { useState } from "react";
import Styling from "../theme/Styling";

const API_BASE = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");

export default function ContactSection({ headingLevel = "h2" }) {
  const styles = Styling();
  const Heading = headingLevel;
  const [form, setForm] = useState({ subject: "", name: "", email: "", message: "" });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ message: "", isError: false });

  const updateField = (event) => {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  };

  const submitContactForm = async (event) => {
    event.preventDefault();
    if (isSubmitting) return;

    setIsSubmitting(true);
    setFeedback({ message: "", isError: false });
    try {
      const response = await fetch(`${API_BASE}/api/contact`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(form),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload.error || "Could not send your message. Please try again.");
      }

      setForm({ subject: "", name: "", email: "", message: "" });
      setFeedback({ message: payload.message || "Message sent. Thank you for contacting Finote.", isError: false });
    } catch (error) {
      setFeedback({
        message: error.message || "Could not send your message. Please try again.",
        isError: true,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section
      className={`scroll-mt-16 flex min-h-dvh items-center px-4 py-16 sm:px-6 sm:py-20 ${styles.primaryText}`}
      id="contact"
    >
      <div className="mx-auto grid w-full max-w-6xl items-center gap-10 md:grid-cols-[0.8fr_1.2fr] md:gap-16">
        <header className="max-w-xl">
          <p className={`mb-3 text-sm font-semibold uppercase tracking-[0.16em] ${styles.blueText}`}>
            Contact Us
          </p>
          <Heading className={`text-3xl font-medium leading-tight tracking-tight sm:text-4xl lg:text-5xl ${styles.primaryText}`}>
            We'd love to <span className="font-serif italic">hear from you</span>
          </Heading>
          <p className={`mt-4 max-w-md text-sm leading-6 sm:text-base sm:leading-7 ${styles.secondaryText}`}>
            Have a question, an idea, or ran into a problem? Send us a message and we'll
            get back to you as soon as we can.
          </p>
        </header>

        <form
          onSubmit={submitContactForm}
          className={`w-full space-y-4 rounded-2xl border p-5 shadow-sm sm:p-8 ${styles.finniePanelBg} ${styles.finnieBorder}`}
        >
          <div>
            <label htmlFor="subject" className="mb-1.5 block text-sm font-medium">
              Subject
            </label>
            <input
              id="subject"
              name="subject"
              type="text"
              required
              minLength={3}
              maxLength={120}
              value={form.subject}
              onChange={updateField}
              placeholder="What's this about?"
              className={`w-full rounded-md border px-4 py-2.5 ${styles.input}`}
            />
          </div>

          <div>
            <label htmlFor="name" className="mb-1.5 block text-sm font-medium">
              Your Name
            </label>
            <input
              id="name"
              name="name"
              type="text"
              required
              maxLength={100}
              value={form.name}
              onChange={updateField}
              placeholder="Juan Dela Cruz"
              className={`w-full rounded-md border px-4 py-2.5 ${styles.input}`}
            />
          </div>

          <div>
            <label htmlFor="email" className="mb-1.5 block text-sm font-medium">
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              maxLength={254}
              value={form.email}
              onChange={updateField}
              placeholder="you@example.com"
              className={`w-full rounded-md border px-4 py-2.5 ${styles.input}`}
            />
          </div>

          <div>
            <label htmlFor="message" className="mb-1.5 block text-sm font-medium">
              Message
            </label>
            <textarea
              id="message"
              name="message"
              rows={5}
              required
              minLength={10}
              maxLength={2000}
              value={form.message}
              onChange={updateField}
              placeholder="Write your message here..."
              className={`w-full rounded-md border px-4 py-2.5 ${styles.input}`}
            />
          </div>

          {feedback.message && (
            <p
              role={feedback.isError ? "alert" : "status"}
              className={feedback.isError ? "text-sm text-red-600" : "text-sm text-green-700"}
            >
              {feedback.message}
            </p>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className={`w-full rounded-lg px-5 py-3 text-sm font-medium text-white transition ${styles.buttonBlue}`}
          >
            {isSubmitting ? "Sending…" : "Send"}
          </button>
        </form>
      </div>
    </section>
  );
}
