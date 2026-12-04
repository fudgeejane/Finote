import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import Styling from "../../theme/Styling";
import LoginActivityPage from "../../../pages/app/LoginActivityPage";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function getPasswordStrength(password) {
  if (!password) return 0;
  return [
    password.length >= 8,
    password.length >= 12,
    /[a-z]/.test(password) && /[A-Z]/.test(password),
    /\d|\W/.test(password),
  ].filter(Boolean).length;
}

function PasswordField({
  id,
  label,
  value,
  onChange,
  autoComplete,
  visible,
  onToggle,
  required = false,
}) {
  const styles = Styling();
  return (
    <div className={`grid min-w-0 gap-1.5 text-[13px] font-semibold ${styles.primaryText}`}>
      <label htmlFor={id}>{label}</label>
      <div className="relative min-w-0">
        <input
          id={id}
          type={visible ? "text" : "password"}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          required={required}
          minLength={autoComplete === "new-password" ? 8 : undefined}
          maxLength={autoComplete === "new-password" ? 72 : undefined}
          className={`block w-full rounded-lg px-4 py-2 pr-12 text-sm ${styles.input}`}
        />
        <button
          className={`absolute top-1/2 right-2 inline-flex -translate-y-1/2 cursor-pointer items-center justify-center border-0 bg-transparent p-[5px] ${styles.secondaryText} ${styles.studyFocusRing}`}
          type="button"
          onClick={onToggle}
          aria-label={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`}
          aria-pressed={visible}
        >
          {visible ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </div>
    </div>
  );
}

export default function SettingsAccountPanel({
  email,
  currentUserId,
  isAdmin,
  emailChangeBusy,
  emailChangeError,
  emailChangeForm,
  loginSessions,
  logoutDevice,
  onRequestEmailChange,
  onOpenLogoutAll,
  setEmailChangeForm,
  sessionActionBusy,
  sessionsError,
  passwords,
  setPasswords,
  passwordError,
  passwordBusy,
  accountMessage,
  onChangePassword,
  onForgotPassword,
}) {
  const styles = Styling();
  const fieldClass = `grid min-w-0 gap-1.5 text-[13px] font-semibold ${styles.primaryText}`;
  const buttonClass = `inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-[10px] px-3.5 py-2 text-sm font-semibold leading-[1.2] transition-colors disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none ${styles.studyFocusRing}`;
  const linkButtonClass = `inline-flex cursor-pointer items-center gap-1.5 border-0 bg-transparent px-0 py-[5px] text-sm font-semibold hover:underline hover:underline-offset-[3px] ${styles.studyFocusRing} ${styles.blueText}`;
  const errorClass = `m-0 text-[13px] ${styles.profileErrorText}`;
  const sectionHeadingClass = "mb-[17px]";
  const sectionTitleClass = `m-0 text-base font-semibold ${styles.primaryText}`;
  const sectionDescriptionClass = `mt-[5px] mb-0 text-[13px] leading-[1.55] ${styles.secondaryText}`;
  const [visiblePasswords, setVisiblePasswords] = useState({});
  const strength = getPasswordStrength(passwords.next);
  const matches = passwords.next === passwords.confirm;
  const canChangePassword =
    Boolean(passwords.current) &&
    strength >= 3 &&
    matches &&
    !passwordBusy;
  const newEmail = emailChangeForm.newEmail.trim();
  const canRequestEmailChange =
    emailPattern.test(newEmail) &&
    newEmail.toLowerCase() !== email.trim().toLowerCase() &&
    Boolean(emailChangeForm.currentPassword) &&
    !emailChangeBusy;
  const togglePassword = (key) =>
    setVisiblePasswords((current) => ({ ...current, [key]: !current[key] }));
  const updatePassword = (key) => (event) =>
    setPasswords((current) => ({ ...current, [key]: event.target.value }));
  const activeSessions = loginSessions.filter(({ status }) => status === "Active");

  return (
    <div className="grid gap-6">
      <section className={`min-w-0 space-y-6 rounded-xl border p-6 max-[520px]:p-4 ${styles.border}`} aria-labelledby="change-password-heading">
        <div className={sectionHeadingClass}>
          <h3 className={sectionTitleClass} id="change-password-heading">Change password</h3>
          <p className={sectionDescriptionClass}>Use a strong password you don’t use anywhere else.</p>
        </div>
        <form className={`space-y-2`} onSubmit={onChangePassword}>
          <div className="grid min-w-0 grid-cols-3 gap-2 max-[1024px]:grid-cols-1">
            {[
              ["current", "Current password", "current-password"],
              ["next", "New password", "new-password"],
              ["confirm", "Confirm new password", "new-password"],
            ].map(([key, label, autoComplete]) => (
              <PasswordField
                key={key}
                id={`settings-password-${key}`}
                label={label}
                value={passwords[key]}
                onChange={updatePassword(key)}
                autoComplete={autoComplete}
                visible={Boolean(visiblePasswords[key])}
                onToggle={() => togglePassword(key)}
                required
              />
            ))}
          </div>
          <div className={`flex flex-wrap  items-center justify-between gap-2.5 text-xs ${styles.secondaryText}`} aria-live="polite">
            <div className={`flex items-center gap-2`}>
              <span>
              Password strength:
            </span>
            <div className="flex  w-[110px] gap-1" aria-hidden="true">
              {[1, 2, 3, 4].map((segment) => (
                <span
                  className={`h-[5px] flex-1 rounded-full ${
                    strength >= segment
                      ? strength <= 2
                        ? styles.redBg2
                        : strength === 3
                          ? styles.yellowBg2
                          : styles.greenBg2
                        : styles.grayBg
                  }`}
                  key={segment}
                />
              ))}
            </div>
            </div>
            {passwords.confirm && !matches && (
            <p className={errorClass} role="alert">Passwords don’t match.</p>
          )}
          </div>
          
          <div className={`mt-6 pt-6 flex items-center justify-between gap-2 border-t ${styles.border}`}>
            
            <button className={linkButtonClass} type="button" onClick={onForgotPassword}>
              Forgot password?
            </button>
            <button className={`text-sm font-semibold rounded-lg px-4 py-2 ${styles.buttonPrimary}`} type="submit" disabled={!canChangePassword}>
              {passwordBusy ? "Changing Password…" : "Change Password"}
            </button>
          </div>
        </form>
        {passwordError && <p className={`mt-2 ${errorClass}`} role="alert">{passwordError}</p>}
      </section>

      <section className={`min-w-0 space-y-6 rounded-xl border p-6 max-[520px]:p-4 ${styles.border}`} aria-labelledby="change-email-heading">
        <div className={sectionHeadingClass}>
          <h3 className={sectionTitleClass} id="change-email-heading">Change email</h3>
          <p className={sectionDescriptionClass}>Verify your new address before it replaces your current email.</p>
        </div>
        <form  onSubmit={onRequestEmailChange}>
          <div className="grid min-w-0 grid-cols-3 gap-2 max-[1024px]:grid-cols-1">
            <div className={fieldClass}>
              <label htmlFor="settings-current-email">Current email</label>
              <input                 
                className={`text-sm rounded-lg px-4 py-2 ${styles.input}`}
                id="settings-current-email" t
                ype="email"
                value={email}
                readOnly disabled 
              />
            </div>
            <div className={fieldClass}>
              <label htmlFor="settings-new-email">New email</label>
              <input
                className={`text-sm rounded-lg px-4 py-2 ${styles.input}`}
                id="settings-new-email"
                type="email"
                autoComplete="email"
                required
                value={emailChangeForm.newEmail}
                onChange={(event) =>
                  setEmailChangeForm((current) => ({
                    ...current,
                    newEmail: event.target.value,
                  }))
                }
              />
            </div>
            <div className={fieldClass}>
              <label htmlFor="settings-email-current-password">Current password</label>
              <input
                className={`text-sm rounded-lg px-4 py-2 ${styles.input}`}
                id="settings-email-current-password"
                type="password"
                autoComplete="current-password"
                required
                value={emailChangeForm.currentPassword}
                onChange={(event) =>
                  setEmailChangeForm((current) => ({
                    ...current,
                    currentPassword: event.target.value,
                  }))
                }
              />
            </div>
          </div>
          {emailChangeError && <p className={errorClass} role="alert">{emailChangeError}</p>}
          <div className={`mt-6 pt-6 flex items-center justify-end gap-2 border-t ${styles.border}`}>
            <button className={`${buttonClass} ${styles.buttonPrimary}`} type="submit" disabled={!canRequestEmailChange}>
              {emailChangeBusy ? "Sending Verification…" : "Send Verification Email"}
            </button>
          </div>
        </form>
      </section>

      <div className={`min-w-0 space-y-2 rounded-xl border p-6 max-[520px]:p-4 ${styles.border}`}>
        <div className="flex items-start justify-between gap-[15px] max-[1024px]:flex-col">
          <div className={sectionHeadingClass}>
            <h3 className={sectionTitleClass} id="login-activity-heading">Login activity</h3>
            <p className={sectionDescriptionClass}>Review and manage devices signed in to your account.</p>
          </div>
          <button
            className={`text-sm rounded-lg px-4 py-2 ${styles.buttonDanger}`}
            type="button"
            onClick={onOpenLogoutAll}
            disabled={!activeSessions.length || Boolean(sessionActionBusy)}
          >
            Log out all devices
          </button>
        </div>
        {sessionsError && <p className={errorClass} role="alert">{sessionsError}</p>}
        <div className={``}>
         
          <LoginActivityPage
            embedded
            isAdmin={isAdmin}
            currentUserId={currentUserId}
            logoutDevice={logoutDevice}
            sessionActionBusy={sessionActionBusy}
          />
        </div>
      </div>
      {accountMessage && <p className={`mt-3 text-[13px] ${styles.secondaryText}`} role="status">{accountMessage}</p>}
    </div>
  );
}
