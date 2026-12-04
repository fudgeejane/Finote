import { useEffect, useRef, useState } from "react";
import { canConfirmAccountDeletion } from "../../../features/settings/accountDeletion";
import Styling from "../../theme/Styling";

function handleDialogKeyDown(event, onClose) {
  if (event.key === "Escape") {
    event.preventDefault();
    onClose();
    return;
  }
  if (event.key !== "Tab") return;

  const focusable = event.currentTarget.querySelectorAll(
    'input:not([disabled]), button:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
  );
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last?.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first?.focus();
  }
}

function ResetCodeInput({ inputClassName, setForgotCode }) {
  const [digits, setDigits] = useState(Array(6).fill(""));
  const inputRefs = useRef([]);

  useEffect(() => {
    inputRefs.current[0]?.focus();
  }, []);

  const updateCode = (index, value) => {
    const enteredDigits = value.replace(/\D/g, "").slice(0, 6);
    const next = [...digits];

    if (!enteredDigits) {
      next[index] = "";
    } else {
      enteredDigits.split("").forEach((digit, offset) => {
        if (index + offset < next.length) {
          next[index + offset] = digit;
        }
      });
    }

    setDigits(next);
    setForgotCode(next.join(""));

    if (enteredDigits) {
      inputRefs.current[
        Math.min(index + enteredDigits.length, next.length - 1)
      ]?.focus();
    }
  };

  const pasteCode = (event, index) => {
    const pastedDigits = event.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, 6);
    if (!pastedDigits) return;

    event.preventDefault();
    updateCode(index, pastedDigits);
  };

  return (
    <fieldset
      className="grid min-w-0 gap-2 border-0 p-0"
      aria-label="Enter each digit of the reset code"
    >
      <div className="grid grid-cols-6 gap-2">
        {digits.map((digit, index) => (
          <input
            key={index}
            ref={(element) => {
              inputRefs.current[index] = element;
            }}
            id={`reset-code-digit-${index + 1}`}
            type="text"
            inputMode="numeric"
            autoComplete={index === 0 ? "one-time-code" : "off"}
            maxLength={1}
            pattern="[0-9]"
            required
            value={digit}
            onChange={(event) => updateCode(index, event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "ArrowLeft" && index > 0) {
                event.preventDefault();
                inputRefs.current[index - 1]?.focus();
              } else if (event.key === "ArrowRight" && index < digits.length - 1) {
                event.preventDefault();
                inputRefs.current[index + 1]?.focus();
              } else if (event.key === "Backspace" && !digit && index > 0) {
                event.preventDefault();
                updateCode(index - 1, "");
                inputRefs.current[index - 1]?.focus();
              }
            }}
            onPaste={(event) => pasteCode(event, index)}
            aria-label={`Digit ${index + 1} of 6`}
            className={`${inputClassName} text-center text-lg`}
          />
        ))}
      </div>
    </fieldset>
  );
}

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
  forgotEmail,
  forgotEmailError,
  forgotCode,
  forgotPassword,
  forgotPasswordConfirm,
  forgotBusy,
  accountMessage,
  email,
  setForgotOpen,
  setForgotStage,
  setForgotEmail,
  setForgotEmailError,
  setForgotCode,
  setForgotPassword,
  setForgotPasswordConfirm,
  onSubmitForgotPassword,
  emailChangeDialogOpen,
  emailChangeCode,
  emailChangeBusy,
  emailChangeError,
  setEmailChangeCode,
  setEmailChangeDialogOpen,
  onSubmitEmailChange,
  logoutAllDialogOpen,
  logoutAllBusy,
  setLogoutAllDialogOpen,
  onLogoutAllDevices,
}) {
  const styles = Styling();
  const s = {
    modalOverlay:
      "fixed inset-0 z-[10000] grid place-items-center overflow-y-auto bg-black/70 p-5 backdrop-blur-[5px] max-[760px]:items-end max-[760px]:p-2.5",
    modalOverlayStyle: styles.studyOverlayStyle,
    modal: `max-h-[min(90vh,760px)] w-full max-w-[460px] overflow-y-auto rounded-2xl border p-6 shadow-2xl max-[760px]:max-h-[92vh] max-[760px]:w-full max-[760px]:rounded-t-2xl max-[760px]:rounded-b-xl max-[760px]:p-5 ${styles.modalBg} ${styles.primaryText}`,
    modalTitle: `m-0 text-[19px] font-semibold ${styles.primaryText}`,
    modalCopy: `mt-[9px] mb-0 text-sm leading-[1.6] ${styles.secondaryText}`,
    modalField: `grid gap-1.5 text-[13px] font-semibold ${styles.primaryText}`,
    input: `block min-h-[42px] w-full min-w-0 rounded-[10px] border px-[11px] py-[9px] text-sm font-normal leading-[1.4] focus:outline-none disabled:cursor-not-allowed disabled:opacity-[0.62] ${styles.input} ${styles.profileFocus} ${styles.studyFocusRing}`,
    modalActions: "mt-1.5 flex justify-end gap-2",
    button:
      `inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-[10px] px-3.5 py-2 text-sm font-semibold leading-[1.2] transition-colors disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none ${styles.studyFocusRing}`,
    buttonGhost: styles.buttonFrost,
    buttonPrimary: styles.buttonPrimary,
    buttonDanger: styles.buttonDanger,
    modalForm: "mt-[18px] grid gap-3.5",
    error: `m-0 text-[13px] ${styles.profileErrorText}`,
    codeInput: "text-center text-lg tracking-[0.3em]",
  };
  const normalizedAccountEmail = (email || "").trim().toLowerCase();
  const normalizedForgotEmail = (forgotEmail || "").trim().toLowerCase();
  const forgotEmailMatches =
    Boolean(normalizedAccountEmail) &&
    normalizedForgotEmail === normalizedAccountEmail;

  const deleteTriggerFocusRef = useRef(null);
  const deletePasswordInputRef = useRef(null);
  const forgotTriggerFocusRef = useRef(null);
  const forgotEmailInputRef = useRef(null);
  const emailChangeTriggerFocusRef = useRef(null);
  const emailChangeCodeInputRef = useRef(null);
  const logoutAllTriggerFocusRef = useRef(null);
  const logoutAllCancelButtonRef = useRef(null);

  useEffect(() => {
    if (deleteDialogOpen) {
      deleteTriggerFocusRef.current = document.activeElement;
      deletePasswordInputRef.current?.focus();
      return;
    }

    deleteTriggerFocusRef.current?.focus?.();
    deleteTriggerFocusRef.current = null;
  }, [deleteDialogOpen]);

  useEffect(() => {
    if (forgotOpen) {
      forgotTriggerFocusRef.current = document.activeElement;
      return;
    }

    forgotTriggerFocusRef.current?.focus?.();
    forgotTriggerFocusRef.current = null;
  }, [forgotOpen]);

  useEffect(() => {
    if (forgotOpen && forgotStage === "request") {
      forgotEmailInputRef.current?.focus();
    }
  }, [forgotOpen, forgotStage]);

  useEffect(() => {
    if (emailChangeDialogOpen) {
      emailChangeTriggerFocusRef.current = document.activeElement;
      emailChangeCodeInputRef.current?.focus();
      return;
    }

    emailChangeTriggerFocusRef.current?.focus?.();
    emailChangeTriggerFocusRef.current = null;
  }, [emailChangeDialogOpen]);

  useEffect(() => {
    if (logoutAllDialogOpen) {
      logoutAllTriggerFocusRef.current = document.activeElement;
      logoutAllCancelButtonRef.current?.focus();
      return;
    }

    logoutAllTriggerFocusRef.current?.focus?.();
    logoutAllTriggerFocusRef.current = null;
  }, [logoutAllDialogOpen]);

  const closeForgotDialog = () => {
    setForgotOpen(false);
    setForgotStage("request");
    setForgotEmail("");
    setForgotEmailError("");
    setForgotCode("");
    setForgotPassword("");
    setForgotPasswordConfirm("");
  };

  return (
    <>
      {deleteDialogOpen && (
        <div
          className={s.modalOverlay}
          style={s.modalOverlayStyle}
          role="presentation"
          onMouseDown={(event) =>
            event.target === event.currentTarget && setDeleteDialogOpen(false)
          }
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-account-dialog-title"
            aria-describedby="delete-account-dialog-description"
            onKeyDown={(event) =>
              handleDialogKeyDown(event, () => {
                setDeleteDialogOpen(false);
                setDeletePassword("");
                setDeleteConfirmation("");
              })
            }
            className={s.modal}
          >
            <h2 className={s.modalTitle} id="delete-account-dialog-title">
              Delete account?
            </h2>
            <p
              id="delete-account-dialog-description"
              className={s.modalCopy}
            >
              Account deletion is permanent and removes your profile and
              associated data. This action cannot be undone. Enter your current
              password and type DELETE to confirm.
            </p>
            <label className={s.modalField} htmlFor="delete-account-password">
              Current password
              <input
                id="delete-account-password"
                ref={deletePasswordInputRef}
                type="password"
                autoComplete="current-password"
                value={deletePassword}
                onChange={(event) => setDeletePassword(event.target.value)}
                className={s.input}
              />
            </label>
            <label className={s.modalField} htmlFor="delete-account-confirmation">
              Type DELETE to confirm
              <input
                id="delete-account-confirmation"
                value={deleteConfirmation}
                onChange={(event) => setDeleteConfirmation(event.target.value)}
                className={s.input}
              />
            </label>
            <div className={s.modalActions}>
              <button
                type="button"
                onClick={() => {
                  setDeleteDialogOpen(false);
                  setDeletePassword("");
                  setDeleteConfirmation("");
                }}
                className={`${s.button} ${s.buttonGhost}`}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onDeleteAccount}
                disabled={!canConfirmAccountDeletion({
                  password: deletePassword,
                  confirmation: deleteConfirmation,
                  deleting: deletingAccount,
                })}
                className={`${s.button} ${s.buttonDanger}`}
              >
                {deletingAccount ? "Deleting…" : "Delete account"}
              </button>
            </div>
          </section>
        </div>
      )}

      {forgotOpen && (
        <div
          className={`modal-overlay`}
          style={s.modalOverlayStyle}
          role="presentation"
          onMouseDown={(event) =>
            event.target === event.currentTarget && closeForgotDialog()
          }
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="forgot-password-title"
            aria-describedby="forgot-password-description"
            onKeyDown={(event) =>
              handleDialogKeyDown(event, closeForgotDialog)
            }
            className={`rounded-xl w-md p-6 border ${styles.modalBg}`}
          >
            <h2 className={styles.modalHeaderText} id="forgot-password-title">
              {forgotStage === "request"
                ? "Reset your password"
                : forgotStage === "verify"
                  ? "Verify your reset code"
                  : "Choose a new password"}
            </h2>
            <p
              id="forgot-password-description"
              className={styles.modalContentText}
            >
              {forgotStage === "request"
                ? "Enter the email address associated with this account to receive a reset code."
                : forgotStage === "verify"
                  ? "Enter the six-digit code from your email. It expires after 15 minutes."
                  : "Your verified code is ready. Choose and confirm a new password."}
            </p>
            <form onSubmit={onSubmitForgotPassword} className={s.modalForm}>
              {forgotStage === "request" && (
                  <input
                    ref={forgotEmailInputRef}
                    id="settings-reset-email"
                    type="email"
                    autoComplete="off"
                    required
                    value={forgotEmail}
                    onChange={(event) => {
                      setForgotEmail(event.target.value);
                      setForgotEmailError("");
                    }}
                    aria-invalid={
                      Boolean(forgotEmailError) ||
                      Boolean(forgotEmail && !forgotEmailMatches)
                    }
                    aria-describedby={
                      forgotEmailError
                        ? "settings-reset-email-error"
                        : forgotEmail && !forgotEmailMatches
                          ? "settings-reset-email-mismatch"
                          : undefined
                    }
                    placeholder="Enter your email"
                    className={s.input}
                  />
              )}
              {forgotEmailError && (
                <p
                  id="settings-reset-email-error"
                  role="alert"
                  className={s.error}
                >
                  {forgotEmailError}
                </p>
              )}
              {forgotStage === "verify" && (
                <ResetCodeInput
                  inputClassName={s.input}
                  setForgotCode={setForgotCode}
                />
              )}
              {forgotStage === "reset" && (
                <>
                  <label className={s.modalField} htmlFor="reset-new-password">
                    New password
                    <input
                      type="password"
                      autoComplete="new-password"
                      minLength={8}
                      maxLength={72}
                      required
                      value={forgotPassword}
                      onChange={(event) =>
                        setForgotPassword(event.target.value)
                      }
                      id="reset-new-password"
                      className={s.input}
                    />
                  </label>
                  <label className={s.modalField} htmlFor="reset-confirm-password">
                    Confirm new password
                    <input
                      type="password"
                      autoComplete="new-password"
                      minLength={8}
                      maxLength={72}
                      required
                      value={forgotPasswordConfirm}
                      onChange={(event) =>
                        setForgotPasswordConfirm(event.target.value)
                      }
                      id="reset-confirm-password"
                      className={s.input}
                    />
                  </label>
                </>
              )}
              {accountMessage && (
                <p role="status" className={s.modalCopy}>
                  {accountMessage}
                </p>
              )}
              <div className={s.modalActions}>
                <button
                  type="button"
                  onClick={() => {
                    closeForgotDialog();
                  }}
                  className={`text-sm font-semibold rounded-lg px-4 py-2 ${styles.buttonFrost}`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    forgotBusy ||
                    (forgotStage === "request" && !forgotEmailMatches) ||
                    (forgotStage === "verify" && forgotCode.length !== 6) ||
                    (forgotStage === "reset" &&
                      (forgotPassword.length < 8 ||
                        forgotPassword !== forgotPasswordConfirm))
                  }
                  className={`text-sm font-semibold rounded-lg px-4 py-2 ${styles.buttonPrimary}`}
                >
                  {forgotBusy
                    ? "Sending…"
                    : forgotStage === "request"
                      ? "Send Reset Code"
                      : forgotStage === "verify"
                        ? "Verify code"
                        : "Reset password"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {emailChangeDialogOpen && (
        <div
          className={s.modalOverlay}
          style={s.modalOverlayStyle}
          role="presentation"
          onMouseDown={(event) =>
            event.target === event.currentTarget &&
            setEmailChangeDialogOpen(false)
          }
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="email-change-dialog-title"
            onKeyDown={(event) =>
              handleDialogKeyDown(event, () => setEmailChangeDialogOpen(false))
            }
            className={s.modal}
          >
            <h2 className={s.modalTitle} id="email-change-dialog-title">
              Verify your new email
            </h2>
            <p className={s.modalCopy}>
              Enter the six-digit verification code sent to your new address.
              Your email will not change until the code is verified.
            </p>
            <form onSubmit={onSubmitEmailChange} className={s.modalForm}>
              <label className={s.modalField} htmlFor="email-change-code">
                Verification code
                <input
                  id="email-change-code"
                  ref={emailChangeCodeInputRef}
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  required
                  value={emailChangeCode}
                  onChange={(event) =>
                    setEmailChangeCode(
                      event.target.value.replace(/\D/g, "").slice(0, 6),
                    )
                  }
                  className={`${s.input} ${s.codeInput}`}
                />
              </label>
              {emailChangeError && (
                <p role="alert" className={s.error}>
                  {emailChangeError}
                </p>
              )}
              <div className={s.modalActions}>
                <button
                  type="button"
                  onClick={() => setEmailChangeDialogOpen(false)}
                  className={`${s.button} ${s.buttonGhost}`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={emailChangeBusy || emailChangeCode.length !== 6}
                  className={`${s.button} ${s.buttonPrimary}`}
                >
                  {emailChangeBusy ? "Verifying…" : "Verify and change email"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {logoutAllDialogOpen && (
        <div
          className={`modal-overlay`}
          style={s.modalOverlayStyle}
          role="presentation"
          onMouseDown={(event) =>
            event.target === event.currentTarget &&
            !logoutAllBusy &&
            setLogoutAllDialogOpen(false)
          }
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="logout-all-dialog-title"
            aria-describedby="logout-all-dialog-description"
            onKeyDown={(event) =>
              handleDialogKeyDown(event, () => {
                if (!logoutAllBusy) setLogoutAllDialogOpen(false);
              })
            }
            className={`rounded-xl w-md p-6 border ${styles.modalBg}`}
          >
            <h2 className={styles.modalHeaderText} id="logout-all-dialog-title">
              Log out all devices?
            </h2>
            <p
              id="logout-all-dialog-description"
              className={styles.modalContentText}
            >
              Every active session, including this device, will be invalidated.
              You’ll need to sign in again. Your login activity history will
              also be deleted.
            </p>
            <div className="flex justify-end gap-2 mt-4">
              <button
                ref={logoutAllCancelButtonRef}
                type="button"
                onClick={() => setLogoutAllDialogOpen(false)}
                disabled={logoutAllBusy}
                className={`text-sm font-medium rounded-lg px-4 py-2 ${styles.buttonFrost}`}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onLogoutAllDevices}
                disabled={logoutAllBusy}
                className={`text-sm font-medium rounded-lg px-4 py-2 ${styles.buttonDanger}`}
              >
                {logoutAllBusy ? "Logging out…" : "Log out all devices"}
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
