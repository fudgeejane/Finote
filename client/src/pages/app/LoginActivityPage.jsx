import { useEffect, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Monitor,
  ChevronRight,
  ShieldCheck,
  Smartphone,
  Tablet,
} from "lucide-react";
import Styling from "../../components/theme/Styling";
import { useAuth } from "../../auth/AuthContext";

function formatDate(value) {
  if (!value) return "Unavailable";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Unavailable"
    : date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

function locationLabel(location = {}) {
  return [location.city, location.region, location.country].filter(Boolean).join(", ") || "Location unavailable";
}

function DeviceIcon({ device }) {
  const Icon = device === "Mobile" ? Smartphone : device === "Tablet" ? Tablet : Monitor;
  return <Icon className="mt-0.5 shrink-0" size={20} aria-hidden="true" />;
}

function LoginActivityCard({
  record,
  styles,
  isAdmin,
  canLogOut,
  logoutBusy,
  onLogout,
  onViewUserHistory,
}) {
  return (
    <li
      className={`grid grid-cols-[24px_minmax(0,1fr)_auto] items-start gap-3 rounded-xl border p-4 max-[1024px]:grid-cols-[22px_minmax(0,1fr)] max-[1024px]:gap-2.5 ${styles.finniePanelBg} ${styles.finnieBorder} ${record.isCurrentDevice ? styles.blueBorder : ""}`}
    >
      <DeviceIcon device={record.device} />
      <div className="min-w-0">
        <h3 className={`m-0 text-sm font-semibold ${styles.primaryText}`}>
          {[record.browser, record.browserVersion].filter(Boolean).join(" ") || "Unknown browser"}
          {" — "}
          {[record.operatingSystem, record.operatingSystemVersion].filter(Boolean).join(" ") || "Unknown platform"}
        </h3>
        {isAdmin && (
          <div className={`mt-1 text-xs ${styles.secondaryText}`}>
            <span className="font-medium">{record.fullName || "Name unavailable"}</span>
            {record.email ? ` · ${record.email}` : ""}
          </div>
        )}
        <dl className={`my-4 grid grid-cols-2 gap-x-[18px] gap-y-[9px] text-xs max-[560px]:grid-cols-1 ${styles.secondaryText}`}>
         
          <div>
            <dt>Signed in</dt>
            <dd className={`mt-0.5 ${styles.primaryText}`}>{formatDate(record.loginDate)}</dd>
          </div>
          <div>
            <dt>Last active</dt>
            <dd className={`mt-0.5 ${styles.primaryText}`}>{formatDate(record.lastActiveAt)}</dd>
          </div>
          <div>
            <dt>Location</dt>
            <dd className={`mt-0.5 ${styles.primaryText}`}>{locationLabel(record.location)}</dd>
          </div>
          {record.logoutDate && (
            <div>
              <dt>Logged out</dt>
              <dd className={`mt-0.5 ${styles.primaryText}`}>{formatDate(record.logoutDate)}</dd>
            </div>
          )}
        </dl>
        <div className="flex flex-wrap gap-1.5">
          <span className={`rounded-full px-2 py-[3px] text-[11px] font-semibold ${styles.grayBg} ${styles.grayText}`}>
            {record.device || "Device"}
          </span>
          {record.isCurrentDevice && (
            <span className={`rounded-full px-2 py-[3px] text-[11px] font-semibold ${styles.blueBg} ${styles.blueText}`}>
              This device
            </span>
          )}
          <span className={`rounded-full px-2 py-[3px] text-[11px] font-semibold ${record.status === "Active" ? `${styles.greenBg2} ${styles.greenText}` : `${styles.grayBg} ${styles.grayText}`}`}>
            {record.status}
          </span>
          {isAdmin && (
            <button
              type="button"
              onClick={() => onViewUserHistory(String(record.userId))}
              className={`rounded-full border-0 bg-transparent px-2 py-[3px] text-[11px] font-semibold ${styles.blueText} hover:underline`}
            >
              View user history
            </button>
          )}
        </div>
      </div>
      {canLogOut && (
        <button
          className={`${styles.secondaryText} inline-flex items-center gap-1 text-sm hover:text-blue-500 hover:underline cursor-pointer max-[1024px]:col-start-2 max-[1024px]:justify-self-start`}
          type="button"
          onClick={() => onLogout(record)}
          disabled={Boolean(logoutBusy)}
        >
          {logoutBusy ? "Logging out…" : "Log out"} <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </li>
  );
}

export default function LoginActivityPage({
  embedded = false,
  isAdmin = false,
  currentUserId = "",
  logoutDevice,
  sessionActionBusy = "",
}) {
  const styles = Styling();
  const { apiRequest } = useAuth();
  const [userId, setUserId] = useState("");
  const [refreshCount, setRefreshCount] = useState(0);
  const [history, setHistory] = useState([]);
  const [expandedEndpoint, setExpandedEndpoint] = useState("");
  const [loadedRequestKey, setLoadedRequestKey] = useState("");
  const [errorState, setErrorState] = useState({ requestKey: "", message: "" });

  const endpoint = userId
    ? `/login-history/${encodeURIComponent(userId)}`
    : isAdmin
      ? "/login-history/admin"
      : "/login-history";
  const requestKey = `${endpoint}?refresh=${refreshCount}`;
  const showAllHistory = expandedEndpoint === endpoint;
  const visibleHistory = showAllHistory ? history : history.slice(0, 3);
  const loading = loadedRequestKey !== requestKey;
  const error = errorState.requestKey === requestKey ? errorState.message : "";

  useEffect(() => {
    let active = true;
    async function loadAllHistory() {
      try {
        const allHistory = [];
        let page = 1;
        let totalPages = 1;
        while (active && page <= totalPages) {
          const query = new URLSearchParams({ page: String(page), limit: "100" });
          const result = await apiRequest(`${endpoint}?${query.toString()}`);
          if (!active) return;
          allHistory.push(...(result.history || []));
          totalPages = result.pagination?.totalPages ?? 0;
          page += 1;
        }
        if (active) {
          setHistory(allHistory);
        }
      } catch (requestError) {
        if (active) {
          setErrorState({
            requestKey,
            message: requestError.message || "Could not load login activity.",
          });
        }
      } finally {
        if (active) setLoadedRequestKey(requestKey);
      }
    }

    void loadAllHistory();
    return () => {
      active = false;
    };
  }, [apiRequest, endpoint, requestKey]);

  async function handleLogout(record) {
    await logoutDevice?.(record);
    setRefreshCount((current) => current + 1);
  }

  return (
    <div className={embedded ? "space-y-3" : "mx-auto w-full max-w-4xl space-y-5 p-4 sm:p-6 lg:p-8"}>
      {!embedded && (
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-6 w-6 text-blue-600" aria-hidden="true" />
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Login Activity Monitoring</h1>
            </div>
            <p className={`mt-2 text-sm ${styles.secondaryText}`}>
              Review sign-ins, sessions, devices, and approximate IP locations.
            </p>
          </div>
        </header>
      )}


      {error && (
        <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200" role="alert">
          <p>{error}</p>
          <button
            type="button"
            onClick={() => setRefreshCount((current) => current + 1)}
            className="mt-2 font-semibold underline"
          >
            Try again
          </button>
        </div>
      )}

      {loading ? (
        <p className={`py-4 text-sm ${styles.secondaryText}`} role="status">Loading login activity…</p>
      ) : history.length ? (
        <ul className="m-0 grid list-none gap-2.5 p-0">
          {visibleHistory.map((record) => {
            const isOwnSession = String(record.userId) === String(currentUserId);
            return (
              <LoginActivityCard
                key={record._id}
                record={record}
                styles={styles}
                isAdmin={isAdmin}
                canLogOut={Boolean(logoutDevice) && isOwnSession && record.status === "Active"}
                logoutBusy={sessionActionBusy === record.sessionId}
                onLogout={handleLogout}
                onViewUserHistory={setUserId}
              />
            );
          })}
        </ul>
      ) : (
        <p className={`py-4 text-sm ${styles.secondaryText}`}>
          {error ? "" : "No login activity is available yet."}
        </p>
      )}
      {!loading && history.length > 3 && (
        <div className="flex justify-end mt-4">
          <button
          type="button"
          className={`inline-flex items-center gap-1 text-sm hover:text-blue-500 hover:underline cursor-pointer`}
          aria-expanded={showAllHistory}
          onClick={() =>
            setExpandedEndpoint(showAllHistory ? "" : endpoint)
          }
        >
          {showAllHistory ? (
            <>
              Show less
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            </>
          ) : (
            <>
              View more
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            </>
          )}
        </button>
      </div>
      )}
    </div>
  );
}
