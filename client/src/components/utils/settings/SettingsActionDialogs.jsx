export default function SettingsActionDialogs({
    deleteDialogOpen,
    deletePassword,
    deleteConfirmation,
    deletingAccount,
    setDeletePassword,
    setDeleteConfirmation,
    setDeleteDialogOpen,
    onDeleteAccount,
    forgotOpen,
    forgotStage,
    forgotCode,
    forgotPassword,
    forgotBusy,
    accountMessage,
    email,
    setForgotOpen,
    setForgotStage,
    setForgotCode,
    setForgotPassword,
    onSubmitForgotPassword,
    styles,
}) {
    return (
        <>
            {deleteDialogOpen && (
                <div className="modal-overlay" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setDeleteDialogOpen(false)}>
                    <section role="dialog" aria-modal="true" aria-labelledby="delete-account-dialog-title" className={`w-full max-w-md rounded-2xl border p-5 sm:p-6 ${styles.border} ${styles.secondaryBg} ${styles.shadow}`}>
                        <h2 id="delete-account-dialog-title" className="text-lg font-semibold">Delete account?</h2>
                        <p className={`mt-2 text-sm leading-6 ${styles.secondaryText}`}>This permanently deletes your account and its data. Enter your current password and type DELETE to confirm.</p>
                        <label className={`mt-4 block text-sm font-medium ${styles.primaryText}`}>
                            Current password
                            <input type="password" autoComplete="current-password" value={deletePassword} onChange={(event) => setDeletePassword(event.target.value)} className={`mt-1.5 w-full rounded-lg border px-3 py-2.5 ${styles.input} ${styles.border}`} />
                        </label>
                        <label className={`mt-3 block text-sm font-medium ${styles.primaryText}`}>
                            Type DELETE to confirm
                            <input value={deleteConfirmation} onChange={(event) => setDeleteConfirmation(event.target.value)} className={`mt-1.5 w-full rounded-lg border px-3 py-2.5 ${styles.input} ${styles.border}`} />
                        </label>
                        <div className="mt-6 flex justify-end gap-2">
                            <button type="button" onClick={() => { setDeleteDialogOpen(false); setDeletePassword(""); setDeleteConfirmation(""); }} className={`rounded-lg px-4 py-2 text-sm ${styles.buttonFrost}`}>Cancel</button>
                            <button type="button" onClick={onDeleteAccount} disabled={deleteConfirmation !== "DELETE" || !deletePassword || deletingAccount} className={`rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-50 ${styles.buttonRed}`}>
                                {deletingAccount ? "Deleting…" : "Delete account"}
                            </button>
                        </div>
                    </section>
                </div>
            )}

            {forgotOpen && (
                <div className="modal-overlay" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setForgotOpen(false)}>
                    <section role="dialog" aria-modal="true" aria-labelledby="forgot-password-title" className={`w-full max-w-md rounded-2xl border p-5 sm:p-6 ${styles.border} ${styles.secondaryBg} ${styles.shadow}`}>
                        <h2 id="forgot-password-title" className="text-lg font-semibold">{forgotStage === "request" ? "Reset your password" : "Enter your reset code"}</h2>
                        <p className={`mt-2 text-sm ${styles.secondaryText}`}>
                            {forgotStage === "request" ? `We’ll send a reset code to ${email}.` : "Enter the six-digit code from your email and choose a new password."}
                        </p>
                        <form onSubmit={onSubmitForgotPassword} className="mt-5 space-y-4">
                            {forgotStage === "reset" && (
                                <>
                                    <label className={`block text-sm font-medium ${styles.primaryText}`}>
                                        Six-digit code
                                        <input inputMode="numeric" autoComplete="one-time-code" maxLength={6} required value={forgotCode} onChange={(event) => setForgotCode(event.target.value.replace(/\D/g, "").slice(0, 6))} className={`mt-1.5 w-full rounded-lg border px-3 py-2.5 ${styles.input} ${styles.border}`} />
                                    </label>
                                    <label className={`block text-sm font-medium ${styles.primaryText}`}>
                                        New password
                                        <input type="password" autoComplete="new-password" minLength={8} maxLength={72} required value={forgotPassword} onChange={(event) => setForgotPassword(event.target.value)} className={`mt-1.5 w-full rounded-lg border px-3 py-2.5 ${styles.input} ${styles.border}`} />
                                    </label>
                                </>
                            )}
                            {accountMessage && <p role="status" className={`text-sm ${styles.secondaryText}`}>{accountMessage}</p>}
                            <div className="flex justify-end gap-2">
                                <button type="button" onClick={() => { setForgotOpen(false); setForgotStage("request"); }} className={`rounded-lg px-4 py-2 text-sm ${styles.buttonFrost}`}>Cancel</button>
                                <button type="submit" disabled={forgotBusy || (forgotStage === "reset" && (forgotCode.length !== 6 || forgotPassword.length < 8))} className={`rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-50 ${styles.buttonBlue}`}>
                                    {forgotBusy ? "Please wait…" : forgotStage === "request" ? "Send reset code" : "Reset password"}
                                </button>
                            </div>
                        </form>
                    </section>
                </div>
            )}
        </>
    );
}
