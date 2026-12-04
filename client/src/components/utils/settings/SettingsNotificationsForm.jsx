import Styling from "../../theme/Styling";

const notifications = [
  {
    key: "classReminder",
    title: "Class reminders",
    description: "Get a heads-up before a scheduled class.",
  },
  {
    key: "eventReminder",
    title: "Event reminders",
    description: "Stay on top of upcoming events and deadlines.",
  },
  {
    key: "announcement",
    title: "Announcements",
    description: "Hear about important Finote updates.",
  },
];

export default function SettingsNotificationsForm({
  preferences,
  isLoading,
  setPreferences,
  preferencesChanged,
  preferencesSaving,
  onSave,
  onDiscard,
}) {
  const theme = Styling();

  if (isLoading) {
    const bar = "animate-pulse rounded-md bg-gray-500/15";
    return (
      <div
        className="grid gap-4"
        role="status"
        aria-label="Loading notification preferences"
        aria-busy="true"
      >
        <span className="sr-only">Loading notification preferences...</span>
        <div className="space-y-3" aria-hidden="true">
          {[0, 1, 2].map((item) => (
            <div
              className={`grid grid-cols-[minmax(0,1fr)_86px_86px] items-center gap-2 border-b px-2.5 py-3 max-[760px]:grid-cols-[minmax(0,1fr)_58px_58px] ${theme.border}`}
              key={item}
            >
              <div className="space-y-2">
                <div className={`${bar} h-4 w-32`} />
                <div className={`${bar} h-3 w-56 max-w-full`} />
              </div>
              <div className={`${bar} h-6 w-[42px] justify-self-center rounded-full`} />
              <div className={`${bar} h-6 w-[42px] justify-self-center rounded-full`} />
            </div>
          ))}
        </div>
        <div className="flex justify-end gap-2">
          <div className={`${bar} h-10 w-24`} />
          <div className={`${bar} h-10 w-36`} />
        </div>
      </div>
    );
  }

  return (
    <form className="grid gap-4" onSubmit={onSave}>

      <table className="w-full table-fixed border-collapse">
        <thead className="max-[760px]:sr-only">
          <tr>
            <th className={`border-b px-2.5 py-3 text-left text-xs font-semibold ${theme.border} ${theme.secondaryText}`} scope="col">Notification</th>
            <th className={`w-[86px] border-b px-2.5 py-3 text-center text-xs font-semibold max-[760px]:w-[58px] ${theme.border} ${theme.secondaryText}`} scope="col">In app</th>
            <th className={`w-[86px] border-b px-2.5 py-3 text-center text-xs font-semibold max-[760px]:w-[58px] ${theme.border} ${theme.secondaryText}`} scope="col">Email</th>
          </tr>
        </thead>
        <tbody>
          {notifications.map(({ key, title, description }) => (
            <tr key={key}>
              <th className={`border-b px-2.5 py-3 text-left text-sm font-semibold ${theme.border} ${theme.primaryText}`} scope="row">
                <span>{title}</span>
                <small className={`mt-[3px] block text-xs font-normal ${theme.secondaryText}`}>{description}</small>
              </th>
              {["inApp", "email"].map((channel) => {
                const label = channel === "inApp" ? "In app" : "Email";
                const inputId = `settings-notification-${key}-${channel}`;
                const checked = Boolean(preferences?.[key]?.[channel]);
                return (
                  <td className={`border-b px-2.5 py-3 ${theme.border}`} key={channel}>
                    <label className="flex items-center justify-center max-[760px]:flex-col max-[760px]:gap-1" htmlFor={inputId}>
                      <span className={`hidden text-[10px] max-[760px]:block ${theme.secondaryText}`}>{label}</span>
                      <span className="relative inline-flex h-6 w-[42px] shrink-0">
                        <input
                          id={inputId}
                          type="checkbox"
                          className="peer absolute inset-0 z-[1] m-0 h-6 w-[42px] cursor-pointer opacity-0 focus-visible:outline-none"
                          checked={checked}
                          onChange={(event) =>
                            setPreferences((current) => ({
                              ...current,
                              [key]: {
                                ...current[key],
                                [channel]: event.target.checked,
                              },
                            }))
                          }
                          aria-label={`${title}: ${label}`}
                        />
                        <i
                          className={`absolute inset-0 rounded-full border transition-colors after:absolute after:top-[2px] after:left-[2px] after:size-[18px] after:rounded-full after:bg-gray-500 after:content-[''] after:transition peer-checked:after:translate-x-[18px] peer-checked:after:bg-white motion-reduce:transition-none ${theme.border} ${theme.grayBg} ${theme.studyPeerFocusRing} ${checked ? `${theme.sidebarAccentBg} ${theme.blueBorder}` : ""}`}
                          aria-hidden="true"
                        />
                      </span>
                    </label>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flex justify-end gap-2">
        <button
          type="button"
          className={`inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-[10px] px-3.5 py-2 text-sm font-semibold leading-[1.2] transition-colors disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none ${theme.studyFocusRing} ${theme.buttonFrost}`}
          onClick={onDiscard}
          disabled={!preferencesChanged || preferencesSaving}
        >
          Discard
        </button>
        <button
          type="submit"
          className={`inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-[10px] px-3.5 py-2 text-sm font-semibold leading-[1.2] transition-colors disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none ${theme.studyFocusRing} ${theme.buttonPrimary}`}
          disabled={!preferencesChanged || preferencesSaving}
        >
          {preferencesSaving ? "Saving…" : "Save preferences"}
        </button>
      </div>
    </form>
  );
}
