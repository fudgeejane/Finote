import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import Styling from "../../components/theme/Styling";
import { authRequest } from "../../auth/AuthContext";
import useSeo from "../../hooks/useSeo";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function formatWait(seconds) {
  if (seconds >= 60) {
    const minutes = Math.ceil(seconds / 60);
    return `${minutes} ${minutes === 1 ? "minute" : "minutes"}`;
  }
  return `${seconds} ${seconds === 1 ? "second" : "seconds"}`;
}

export default function ForgotPasswordPage() {
  const styles = Styling();
  const location = useLocation();
  useSeo({
    title: "Reset your password | Finote",
    description: "Reset the password for your Finote account.",
    noIndex: true,
    canonicalPath: "/forgot-password",
  });
  const [stage, setStage] = useState("request");
  const [email, setEmail] = useState(() =>
    typeof location.state?.email === "string" ? location.state.email : ""
  );
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const isCoolingDown = cooldownSeconds > 0;

  useEffect(() => {
    if (!isCoolingDown) return undefined;
    const timer = window.setInterval(() => {
      setCooldownSeconds((remaining) => Math.max(0, remaining - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isCoolingDown]);

  const normalizedEmail = email.trim().toLowerCase();
  const emailIsValid = emailPattern.test(normalizedEmail);
  const passwordMatches = newPassword === confirmPassword;
  const canSubmit = {
    request: emailIsValid,
    verify: /^\d{6}$/.test(code),
    reset:
      newPassword.length >= 8 &&
      newPassword.length <= 72 &&
      passwordMatches,
  }[stage];

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");

    try {
      if (stage === "request") {
        const result = await authRequest("/forgot-password", {
          method: "POST",
          body: JSON.stringify({ email: normalizedEmail }),
        });
        setNotice(result.message || "If an account exists, a reset code has been sent.");
        setStage("verify");
      } else if (stage === "verify") {
        await authRequest("/verify-reset-code", {
          method: "POST",
          body: JSON.stringify({ email: normalizedEmail, code }),
        });
        setNotice("Code verified. Choose a new password.");
        setStage("reset");
      } else if (stage === "reset") {
        const result = await authRequest("/reset-password", {
          method: "POST",
          body: JSON.stringify({
            email: normalizedEmail,
            code,
            newPassword,
          }),
        });
        setNotice(result.message || "Your password has been reset.");
        setStage("complete");
      }
    } catch (requestError) {
      setError(requestError.message || "Could not complete password reset.");
      if (requestError.status === 429) {
        setCooldownSeconds(Math.max(1, Number(requestError.retryAfterSeconds) || 60));
      }
    } finally {
      setBusy(false);
    }
  }

  async function resendCode() {
    if (busy || cooldownSeconds > 0) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await authRequest("/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email: normalizedEmail }),
      });
      setCode("");
      setNotice(result.message || "If an account exists, a new reset code has been sent.");
    } catch (requestError) {
      setError(requestError.message || "Could not send a new reset code.");
      if (requestError.status === 429) {
        setCooldownSeconds(Math.max(1, Number(requestError.retryAfterSeconds) || 60));
      }
    } finally {
      setBusy(false);
    }
  }

  const title =
    stage === "request"
      ? "Reset your password"
      : stage === "verify"
        ? "Enter your reset code"
        : stage === "reset"
          ? "Choose a new password"
          : "Password reset complete";

  return (
    <main className={`flex min-h-[calc(100dvh-4rem)] items-center justify-center px-4 py-12 ${styles.primaryText}`}>
      <section
        className={`w-full max-w-md rounded-2xl border p-6 shadow-sm sm:p-8 ${styles.secondaryBg} ${styles.border}`}
        aria-labelledby="forgot-password-title"
      >
        <h1 id="forgot-password-title" className="text-2xl font-semibold">
          {title}
        </h1>
        <p className={`mt-2 text-sm leading-6 ${styles.secondaryText}`}>
          {stage === "request" &&
            "Enter the email address on your account and we’ll send you a password reset code."}
          {stage === "verify" &&
            `Enter the six-digit code sent to ${normalizedEmail}. The code expires after 15 minutes.`}
          {stage === "reset" && "Your new password must be at least 8 characters."}
          {stage === "complete" && "You can now sign in with your new password."}
        </p>

        {stage !== "complete" && (
          <form className="mt-6 space-y-5" onSubmit={submit}>
            {stage === "request" && (
              <label className="block text-sm font-medium" htmlFor="reset-email">
                Email address
                <input
                  id="reset-email"
                  className={`mt-1.5 w-full rounded-lg border px-4 py-3 ${styles.input} ${styles.border}`}
                  type="email"
                  autoComplete="email"
                  required
                  maxLength={254}
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                />
              </label>
            )}

            {stage === "verify" && (
              <label className="block text-sm font-medium" htmlFor="reset-code">
                Six-digit reset code
                <input
                  id="reset-code"
                  className={`mt-1.5 w-full rounded-lg border px-4 py-3 text-center text-xl font-semibold tracking-[0.35em] tabular-nums ${styles.input} ${styles.border}`}
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  required
                  value={code}
                  onChange={(event) =>
                    setCode(event.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                />
              </label>
            )}

            {stage === "reset" && (
              <>
                <label className="block text-sm font-medium" htmlFor="new-password">
                  New password
                  <div className="relative mt-1.5">
                    <input
                      id="new-password"
                      className={`w-full rounded-lg border px-4 py-3 pr-12 ${styles.input} ${styles.border}`}
                      type={showNewPassword ? "text" : "password"}
                      autoComplete="new-password"
                      minLength={8}
                      maxLength={72}
                      required
                      value={newPassword}
                      onChange={(event) => setNewPassword(event.target.value)}
                    />
                    <button
                      className={`absolute inset-y-0 right-0 flex items-center px-3 ${styles.secondaryText}`}
                      type="button"
                      onClick={() => setShowNewPassword((visible) => !visible)}
                      aria-label={`${showNewPassword ? "Hide" : "Show"} new password`}
                      aria-pressed={showNewPassword}
                    >
                      {showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </label>
                <label className="block text-sm font-medium" htmlFor="confirm-new-password">
                  Confirm new password
                  <div className="relative mt-1.5">
                    <input
                      id="confirm-new-password"
                      className={`w-full rounded-lg border px-4 py-3 pr-12 ${styles.input} ${styles.border}`}
                      type={showConfirmPassword ? "text" : "password"}
                      autoComplete="new-password"
                      minLength={8}
                      maxLength={72}
                      required
                      value={confirmPassword}
                      onChange={(event) => setConfirmPassword(event.target.value)}
                      aria-invalid={Boolean(confirmPassword) && !passwordMatches}
                      aria-describedby={
                        confirmPassword && !passwordMatches
                          ? "confirm-password-error"
                          : undefined
                      }
                    />
                    <button
                      className={`absolute inset-y-0 right-0 flex items-center px-3 ${styles.secondaryText}`}
                      type="button"
                      onClick={() =>
                        setShowConfirmPassword((visible) => !visible)
                      }
                      aria-label={`${showConfirmPassword ? "Hide" : "Show"} confirmation password`}
                      aria-pressed={showConfirmPassword}
                    >
                      {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                  {confirmPassword && !passwordMatches && (
                    <span id="confirm-password-error" className="mt-1 block text-xs text-red-600">
                      Passwords do not match.
                    </span>
                  )}
                </label>
              </>
            )}

            {error && (
              <p className="text-sm text-red-600" role="alert">
                {error}
              </p>
            )}
            {notice && (
              <p className={`text-sm ${styles.secondaryText}`} role="status">
                {notice}
              </p>
            )}

            <button
              className={`w-full rounded-lg px-4 py-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60 ${styles.buttonBlue}`}
              type="submit"
              disabled={busy || cooldownSeconds > 0 || !canSubmit}
            >
              {busy
                ? "Please wait…"
                : cooldownSeconds > 0
                  ? `Try again in ${formatWait(cooldownSeconds)}`
                  : stage === "request"
                    ? "Send reset code"
                    : stage === "verify"
                      ? "Verify code"
                      : "Reset password"}
            </button>
          </form>
        )}

        {stage === "verify" && (
          <button
            className={`mt-4 text-sm font-medium hover:underline disabled:cursor-not-allowed disabled:opacity-60 ${styles.blueText}`}
            type="button"
            disabled={busy || cooldownSeconds > 0}
            onClick={resendCode}
          >
            {cooldownSeconds > 0
              ? `Send another code in ${formatWait(cooldownSeconds)}`
              : "Send another code"}
          </button>
        )}

        <div className="mt-6 flex items-center justify-between gap-4 text-sm">
          {stage === "verify" || stage === "reset" ? (
            <button
              className={`font-medium hover:underline ${styles.blueText}`}
              type="button"
              onClick={() => {
                setError("");
                setNotice("");
                setCode("");
                setStage("request");
              }}
            >
              Use a different email
            </button>
          ) : <span />}
          <Link className={`font-medium hover:underline ${styles.blueText}`} to="/?auth=signin">
            Back to sign in
          </Link>
        </div>
      </section>
    </main>
  );
}
