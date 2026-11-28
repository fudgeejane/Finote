const feedbackTypes = [
    ["suggestion", "Suggestion"],
    ["feature-request", "Feature Request"],
    ["bug-report", "Bug Report"],
    ["general-feedback", "General Feedback"],
];

export default function SettingsFeedbackForm({ form, setForm, isSubmitting, notice, onSubmit, styles }) {
    const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));
    const fieldClass = `mt-1.5 w-full rounded-lg border px-3 py-2.5 text-sm ${styles.input} ${styles.border}`;

    return (
        <form onSubmit={onSubmit} className="max-w-3xl space-y-6">
            <p className={`text-sm leading-6 ${styles.secondaryText}`}>
                Share an idea, report a problem, or tell us how Finote is working for you.
            </p>

            <div className="grid gap-5 md:grid-cols-2">
                <label htmlFor="settings-feedback-type" className={`text-sm font-medium ${styles.primaryText}`}>
                    Feedback type <span aria-hidden="true">*</span>
                    <select id="settings-feedback-type" required value={form.type} disabled={isSubmitting} onChange={(event) => update("type", event.target.value)} className={fieldClass}>
                        {feedbackTypes.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                </label>

                <label htmlFor="settings-feedback-subject" className={`text-sm font-medium ${styles.primaryText}`}>
                    Subject <span aria-hidden="true">*</span>
                    <input id="settings-feedback-subject" required minLength={3} maxLength={120} value={form.subject} disabled={isSubmitting} onChange={(event) => update("subject", event.target.value)} aria-describedby="settings-feedback-subject-count" className={fieldClass} />
                    <span id="settings-feedback-subject-count" className={`mt-1 block text-right text-xs ${styles.tertiaryText}`}>{form.subject.length} / 120</span>
                </label>

                <label htmlFor="settings-feedback-message" className={`text-sm font-medium md:col-span-2 ${styles.primaryText}`}>
                    Message <span aria-hidden="true">*</span>
                    <textarea id="settings-feedback-message" required minLength={10} maxLength={2000} rows={7} value={form.message} disabled={isSubmitting} onChange={(event) => update("message", event.target.value)} aria-describedby="settings-feedback-message-help settings-feedback-message-count" className={`${fieldClass} min-h-40 resize-y leading-6`} />
                    <span id="settings-feedback-message-help" className={`mt-1 block text-xs font-normal ${styles.secondaryText}`}>Please include enough detail for us to understand your feedback.</span>
                    <span id="settings-feedback-message-count" className={`mt-1 block text-right text-xs font-normal ${styles.tertiaryText}`}>{form.message.length} / 2,000</span>
                </label>
            </div>

            <div className={`flex flex-col-reverse gap-3 border-t pt-5 sm:flex-row sm:items-center sm:justify-between ${styles.border}`}>
                {notice ? <p role={notice.type === "error" ? "alert" : "status"} aria-live={notice.type === "error" ? "assertive" : "polite"} className={`text-sm ${notice.type === "error" ? "text-red-500" : styles.secondaryText}`}>{notice.message}</p> : <span />}
                <button type="submit" disabled={isSubmitting} className={`rounded-lg px-5 py-2.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 disabled:cursor-not-allowed disabled:opacity-50 ${styles.buttonBlue}`}>
                    {isSubmitting ? "Submitting…" : "Submit feedback"}
                </button>
            </div>
        </form>
    );
}
