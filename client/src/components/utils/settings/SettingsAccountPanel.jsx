import { Trash2 } from "lucide-react";

export default function SettingsAccountPanel({
    passwords,
    setPasswords,
    passwordError,
    passwordBusy,
    accountMessage,
    onChangePassword,
    onForgotPassword,
    onDeleteAccount,
    styles,
}) {
    return (
        <div className="max-w-4xl space-y-8">
            <section aria-labelledby="change-password-heading">
                <h3 id="change-password-heading" className="font-semibold">Change password</h3>
                <p className={`mt-1 text-sm ${styles.secondaryText}`}>Enter your current password and choose a new one.</p>
                <form onSubmit={onChangePassword} className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {[
                        { key: "current", label: "Current password", autocomplete: "current-password" },
                        { key: "next", label: "New password", autocomplete: "new-password" },
                        { key: "confirm", label: "Confirm new password", autocomplete: "new-password" },
                    ].map(({ key, label, autocomplete }) => (
                        <label key={key} className={`text-sm font-medium ${styles.primaryText}`}>
                            {label}
                            <input
                                id={key === "current" ? "settings-current-password" : undefined}
                                type="password"
                                autoComplete={autocomplete}
                                value={passwords[key]}
                                onChange={(event) => setPasswords({ ...passwords, [key]: event.target.value })}
                                required
                                minLength={key === "current" ? undefined : 8}
                                className={`mt-2 w-full rounded-lg border px-3 py-2.5 text-sm ${styles.input} ${styles.border}`}
                            />
                        </label>
                    ))}
                    {passwordError && <p role="alert" className="text-sm text-red-500 md:col-span-2 xl:col-span-3">{passwordError}</p>}
                    <div className="flex flex-wrap items-center gap-3 md:col-span-2 xl:col-span-3">
                        <button type="submit" disabled={passwordBusy} className={`rounded-lg px-4 py-2.5 text-sm font-semibold disabled:opacity-50 ${styles.buttonBlue}`}>
                            {passwordBusy ? "Changing…" : "Change password"}
                        </button>
                        <button type="button" onClick={onForgotPassword} className={`text-sm font-medium underline underline-offset-4 ${styles.blueText}`}>
                            Forgot password?
                        </button>
                    </div>
                </form>
            </section>

            <section className={`border-t pt-6 ${styles.border}`} aria-labelledby="delete-account-heading">
                <h3 id="delete-account-heading" className="font-semibold">Delete account</h3>
                <p className={`mt-1 max-w-xl text-sm leading-6 ${styles.secondaryText}`}>
                    Account deletion is permanent and removes your notes, notebooks, study materials, schedules, progress, and associated data.
                </p>
                <button id="settings-delete-account" type="button" onClick={onDeleteAccount} className={`mt-3 inline-flex items-center gap-2 py-1 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500 ${styles.redText}`}>
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    Delete account
                </button>
            </section>

            {accountMessage && <p role="status" className={`text-sm ${styles.secondaryText}`}>{accountMessage}</p>}
        </div>
    );
}
