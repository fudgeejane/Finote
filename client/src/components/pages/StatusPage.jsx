import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Home,
  LockKeyhole,
  Search,
  ServerCrash,
} from "lucide-react";
import Styling from "../theme/Styling";

// Each state carries its own tone so the page reads at a glance.
// Class names are written out in full so Tailwind can detect them.
const states = {
  unauthorized: {
    code: "401",
    title: "Sign in required",
    description: "Sign in to your account to view this page.",
  },
  forbidden: {
    code: "403",
    title: "Access denied",
    description: "You don’t have permission to view this page. Ask a workspace admin for access.",
  },
  notFound: {
    code: "404",
    title: "Page not found",
    description: "This page doesn’t exist or may have been moved. Check the link and try again.",
  },
  error: {
    code: "500",
    title: "Something went wrong",
    description: "We couldn’t complete your request. Wait a moment, then try again.",
  },
  success: {
    code: "200",
    title: "All set",
    description: "Your request was completed successfully.",
  },
};

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-sky-500 focus-visible:ring-offset-transparent";

export default function StatusPage({ type = "error", title, description, action, onAction }) {
  const styles = Styling();
  const navigate = useNavigate();

  const state = states[type] || states.error;
  const { icon: Icon, tone } = state;

  const isUnauthorized = type === "unauthorized";
  const showBack = !onAction && (type === "forbidden" || type === "notFound" || type === "error");

  const primaryClass = `inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-medium transition-transform active:scale-[0.98] sm:w-auto ${styles.buttonBlue} ${focusRing}`;
  const secondaryClass = `inline-flex w-full items-center justify-center gap-2 rounded-xl border border-gray-500/30 px-5 py-3 text-sm font-medium transition-colors hover:bg-gray-500/10 sm:w-auto ${focusRing}`;

  return (
    <main
      className={`grid min-h-dvh place-items-center px-5 py-12 ${styles.primaryBg} ${styles.primaryText}`}
    >
      <section
        role={type === "error" ? "alert" : "status"}
        className="flex w-full max-w-md flex-col items-center text-center"
      >
        

        {/* Status code */}
       <h1 className={`text-[48px] sm:text-[64px] md:text-[80px] lg:text-[96px] ${styles.primaryText} font-mono font-semibold tracking-wider`}>
          {state.code}
       </h1>

        <h1 className="text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
          {title || state.title}
        </h1>

        <p className={`mt-3 max-w-sm text-pretty text-base leading-7 ${styles.secondaryText}`}>
          {description || state.description}
        </p>

        {/* Actions */}
        <div className="mt-9 flex w-full flex-col-reverse items-center justify-center gap-3 sm:w-auto sm:flex-row">
          {showBack && (
            <button type="button" onClick={() => navigate(-1)} className={secondaryClass}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Go back
            </button>
          )}

          {onAction ? (
            <button type="button" onClick={onAction} className={primaryClass}>
              {action || "Continue"}
            </button>
          ) : (
            <Link to={isUnauthorized ? "/?auth=signin" : "/dashboard"} className={primaryClass}>
              <Home className="h-4 w-4" aria-hidden="true" />
              {isUnauthorized ? "Go to sign in" : "Go to workspace"}
            </Link>
          )}
        </div>
      </section>
    </main>
  );
}