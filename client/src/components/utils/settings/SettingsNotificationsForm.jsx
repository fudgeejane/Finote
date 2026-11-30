export default function SettingsNotificationsForm({ preferences, savedPreferences, setPreferences, preferencesChanged, preferencesSaving, onSave, styles }) {
    const events = [
        ["examResult", "Exam results"],
        ["classReminder", "Class reminders"],
        ["eventReminder", "Event reminders"],
        ["accountSecurity", "Account and security updates"],
    ];

    return (
        <form onSubmit={onSave} className="space-y-6">
            <p className={`text-sm leading-6 ${styles.secondaryText}`}>
                Choose where Finote can notify you about learning and account activity.
            </p>
            <div>
                <div className={`hidden grid-cols-[minmax(0,1fr)_7rem_7rem] items-center border-b pb-2 text-xs font-medium ${styles.tertiaryText} md:grid`}>
                    <span>Notification</span><span className="text-center">In app</span><span className="text-center">Email</span>
                </div>
                {events.map(([key, label]) => (
                    <div id={`settings-notification-${key}`} tabIndex={-1} key={key} className={`grid grid-cols-2 gap-x-3 gap-y-3 border-b py-4 md:grid-cols-[minmax(0,1fr)_7rem_7rem] md:items-center ${styles.border}`}>
                        <h3 className="col-span-2 text-sm font-medium md:col-span-1">{label}</h3>
                        {["inApp", "email"].map((channel) => (
                            <label key={channel} className={`flex items-center justify-between gap-2 text-xs ${styles.secondaryText} md:justify-center`}>
                                <span className="md:sr-only">{channel === "inApp" ? "In app" : "Email"}</span>
                                <input
                                    type="checkbox"
                                    aria-label={`${label}: ${channel === "inApp" ? "in app" : "email"}`}
                                    checked={preferences[key][channel]}
                                    onChange={(event) => setPreferences((current) => ({ ...current, [key]: { ...current[key], [channel]: event.target.checked } }))}
                                    className="h-5 w-5 accent-blue-600"
                                />
                            </label>
                        ))}
                    </div>
                ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <p role="status" className={`text-sm ${styles.secondaryText}`}>{preferencesChanged ? "Unsaved changes" : "All changes saved"}</p>
                <div className="flex gap-2">
                    <button type="button" disabled={!preferencesChanged || preferencesSaving} onClick={() => setPreferences(savedPreferences || preferences)} className={`rounded-lg px-4 py-2 text-sm disabled:opacity-50 ${styles.buttonFrost}`}>
                        Discard
                    </button>
                    <button type="submit" disabled={!preferencesChanged || preferencesSaving} className={`rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-50 ${styles.buttonBlue}`}>
                        {preferencesSaving ? "Saving…" : "Save preferences"}
                    </button>
                </div>
            </div>
        </form>
    );
}
