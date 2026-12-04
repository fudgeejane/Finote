import Styling from "../theme/Styling";

export default function ContactSection({ headingLevel = "h2" }) {
  const styles = Styling();
  const Heading = headingLevel;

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

        <form className={`w-full space-y-4 rounded-2xl border p-5 shadow-sm sm:p-8 ${styles.finniePanelBg} ${styles.finnieBorder}`}>
          <div>
            <label htmlFor="subject" className="mb-1.5 block text-sm font-medium">
              Subject
            </label>
            <input
              id="subject"
              type="text"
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
              type="text"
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
              type="email"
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
              rows={5}
              placeholder="Write your message here..."
              className={`w-full rounded-md border px-4 py-2.5 ${styles.input}`}
            />
          </div>

          <button
            type="submit"
            className={`w-full rounded-lg px-5 py-3 text-sm font-medium text-white transition ${styles.buttonBlue}`}
          >
            Send
          </button>
        </form>
      </div>
    </section>
  );
}
