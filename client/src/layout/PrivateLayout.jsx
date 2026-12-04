import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Link,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  BarChart3,
  Bell,
  BookOpen,
  Bot,
  BrainCircuit,
  Calendar,
  ChevronDown,
  ClipboardCheck,
  LayoutDashboard,
  LogOut,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Puzzle,
  Search,
  ShieldCheck,
  Settings,
  Sun,
  Timer,
  X,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Styling from "../components/theme/Styling";
import { useAuth } from "../auth/AuthContext";
import { useDarkMode } from "../components/theme/DarkModeContext";
import Logo from "../../../public/Finote.png";
import { useFocusSessionMode } from "../features/focus-session/hooks/useFocusSession";

const navigation = [
  {
    label: "Workspace",
    items: [
      { label: "Dashboard", to: "/dashboard", icon: LayoutDashboard },
      { label: "Schedule", to: "/schedule", icon: Calendar },
      { label: "Progress", to: "/progress", icon: BarChart3 },
      { label: "Finnie", to: "/finnie", icon: Bot },
    ],
  },
  {
    label: "Study Tools",
    items: [
      { label: "Focus Session", to: "/focus-session", icon: Timer },
      { label: "Flashcards", to: "/flashcards", icon: BookOpen },
      { label: "Mock Exams", to: "/mock-exams", icon: ClipboardCheck },
      { label: "Recall Rush", to: "/recall-rush", icon: BrainCircuit },
      { label: "Matching Type", to: "/matching-type", icon: Puzzle },
    ],
  },
];

function SidebarSections({ styles, mobileDrawerOpen, onNavigate, isAdmin }) {
  const sections = isAdmin
    ? [
        ...navigation,
        {
          label: "Administration",
          items: [
            { label: "Login Activity", to: "/admin/login-activity", icon: ShieldCheck },
          ],
        },
      ]
    : navigation;
  return (
    <nav aria-label="Main navigation" className="modal-scroll min-h-0 flex-1 space-y-3 overflow-y-auto lg:space-y-6">
      {sections.map((section) => (
        <section
          key={section.label}
          aria-labelledby={`sidebar-${section.label.toLowerCase().replace(" ", "-")}`}
        >
          <h2
            id={`sidebar-${section.label.toLowerCase().replace(" ", "-")}`}
            className={`${mobileDrawerOpen ? "" : "sr-only md:not-sr-only"} mb-2 px-3 text-[11px] font-semibold uppercase tracking-[0.12em] ${styles.sidebarMutedText}`}
          >
            {section.label}
          </h2>
          <div className="space-y-1 mt-2">
            {section.items.map(({ label, to, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                title={label}
                onClick={onNavigate}
                className={({ isActive }) =>
                  `flex min-h-11 items-center justify-start gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 ${
                    isActive
                      ? `${styles.secondaryBgActive}  `
                      : `${styles.sidebarText} ${styles.secondaryBgHover} ${styles.sidebarTextHover}`
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className={`${mobileDrawerOpen ? "" : "sr-only md:not-sr-only"} md:truncate`}>{label}</span>
              </NavLink>
            ))}
          </div>
        </section>
      ))}
    </nav>
  );
}


const searchGroups = [
  { key: "notes", label: "Notes", href: (item) => `/notes?notebookId=${encodeURIComponent(item.notebookId)}&noteId=${encodeURIComponent(item.id)}` },
  { key: "flashcards", label: "Flashcards", href: (item) => `/flashcards/${encodeURIComponent(item.id)}` },
  { key: "mockExams", label: "Mock exams", href: (item) => `/mock-exams/${encodeURIComponent(item.id)}` },
  { key: "schedules", label: "Schedules", href: () => "/schedule" },
];

function formatNotificationTime(value, now = Date.now()) {
  const date = new Date(value);
  const elapsed = Math.max(0, now - date.getTime());
  const minute = 60_000;
  const hour = 60 * minute;
  const day = 24 * hour;
  if (elapsed < minute) return "Just now";
  if (elapsed < hour) {
    const minutes = Math.floor(elapsed / minute);
    return `${minutes} ${minutes === 1 ? "minute" : "minutes"} ago`;
  }
  if (elapsed < day) {
    const hours = Math.floor(elapsed / hour);
    return `${hours} ${hours === 1 ? "hour" : "hours"} ago`;
  }
  if (elapsed < 2 * day) return "Yesterday";
  if (elapsed <= 7 * day) {
    const days = Math.floor(elapsed / day);
    return `${days} days ago`;
  }
  return `${date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} at ${date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`;
}

export default function PrivateLayout() {
  const styles = Styling();
  const location = useLocation();
  const navigate = useNavigate();
  const { user, signOut, apiRequest } = useAuth();
  const { darkMode, toggleDarkMode } = useDarkMode();
  const { active: focusSessionActive } = useFocusSessionMode();
  const reduceMotion = useReducedMotion();
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [isMobileViewport, setIsMobileViewport] = useState(
    () => window.matchMedia("(max-width: 767px)").matches
  );
  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    () => window.localStorage.getItem("finote-sidebar-collapsed") === "true"
  );
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationClock, setNotificationClock] = useState(() => Date.now());
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState({});
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [activeSearchIndex, setActiveSearchIndex] = useState(0);
  const [searchAttempt, setSearchAttempt] = useState(0);
  const [notificationsPosition, setNotificationsPosition] = useState(null);
  const [profileMenuPosition, setProfileMenuPosition] = useState(null);
  const searchInputRef = useRef(null);
  const searchTriggerRef = useRef(null);
  const mobileSidebarTriggerRef = useRef(null);
  const desktopSidebarTriggerRef = useRef(null);
  const sidebarCloseRef = useRef(null);
  const sidebarRef = useRef(null);
  const mainRef = useRef(null);
  const previousPathRef = useRef(location.pathname);
  const profileMenuRef = useRef(null);
  const profileMenuTriggerRef = useRef(null);
  const profileMenuPanelRef = useRef(null);
  const notificationsRef = useRef(null);
  const notificationsTriggerRef = useRef(null);
  const notificationsPanelRef = useRef(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNotificationClock(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    window.localStorage.setItem("finote-sidebar-collapsed", String(sidebarCollapsed));
  }, [sidebarCollapsed]);

  useEffect(() => {
    const viewport = window.matchMedia("(max-width: 767px)");
    const updateViewport = (event) => setIsMobileViewport(event.matches);
    viewport.addEventListener("change", updateViewport);
    return () => viewport.removeEventListener("change", updateViewport);
  }, []);

  const loadNotifications = useCallback(async () => {
    setNotificationsLoading(true);
    try {
      const result = await apiRequest("/notifications");
      setNotifications(result.notifications || []);
      setUnreadCount(result.unreadCount || 0);
    } catch { /* Keep the last loaded notifications visible when offline. */ }
    finally { setNotificationsLoading(false); }
  }, [apiRequest]);

  useEffect(() => {
    const initialLoad = window.setTimeout(loadNotifications, 0);
    const timer = window.setInterval(loadNotifications, 60_000);
    return () => {
      window.clearTimeout(initialLoad);
      window.clearInterval(timer);
    };
  }, [loadNotifications]);

  const markNotificationRead = async (notification) => {
    if (!notification.readAt) {
      setNotifications((current) => current.map((item) => item._id === notification._id ? { ...item, readAt: new Date().toISOString() } : item));
      setUnreadCount((count) => Math.max(0, count - 1));
      try { const result = await apiRequest(`/notifications/${notification._id}/read`, { method: "PATCH", body: "{}" }); setUnreadCount(result.unreadCount); }
      catch { loadNotifications(); }
    }
    setNotificationsOpen(false);
    navigate(notification.href);
  };

  useEffect(() => {
    const pathChanged = previousPathRef.current !== location.pathname;
    previousPathRef.current = location.pathname;
    if (!pathChanged) return undefined;
    const timeout = window.setTimeout(() => {
      setNotificationsOpen(false);
      setProfileMenuOpen(false);
      setSearchOpen(false);
      if (mobileSidebarOpen) {
        setMobileSidebarOpen(false);
        mainRef.current?.focus();
      }
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [location.pathname, mobileSidebarOpen]);

  useEffect(() => {
    if (!mobileSidebarOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    sidebarCloseRef.current?.focus();
    const closeOnKeyDown = (event) => {
      if (event.key === "Escape") {
        setMobileSidebarOpen(false);
        mobileSidebarTriggerRef.current?.focus();
      } else if (event.key === "Tab") {
        const focusableElements = sidebarRef.current?.querySelectorAll(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (!focusableElements?.length) return;
        const firstElement = focusableElements[0];
        const lastElement = focusableElements[focusableElements.length - 1];
        if (event.shiftKey && document.activeElement === firstElement) {
          event.preventDefault();
          lastElement.focus();
        } else if (!event.shiftKey && document.activeElement === lastElement) {
          event.preventDefault();
          firstElement.focus();
        }
      }
    };
    const closeOnDesktop = (event) => {
      if (event.matches) setMobileSidebarOpen(false);
    };
    const desktopBreakpoint = window.matchMedia("(min-width: 768px)");
    desktopBreakpoint.addEventListener("change", closeOnDesktop);
    document.addEventListener("keydown", closeOnKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      desktopBreakpoint.removeEventListener("change", closeOnDesktop);
      document.removeEventListener("keydown", closeOnKeyDown);
    };
  }, [mobileSidebarOpen]);

  useEffect(() => {
    const closeMenusOnOutsideClick = (event) => {
      if (
        !profileMenuRef.current?.contains(event.target) &&
        !profileMenuPanelRef.current?.contains(event.target)
      ) {
        setProfileMenuOpen(false);
      }
      if (
        !notificationsRef.current?.contains(event.target) &&
        !notificationsPanelRef.current?.contains(event.target)
      ) {
        setNotificationsOpen(false);
      }
    };
    document.addEventListener("mousedown", closeMenusOnOutsideClick);
    return () => document.removeEventListener("mousedown", closeMenusOnOutsideClick);
  }, []);

  useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key === "Escape") {
        if (searchOpen) {
          setSearchOpen(false);
          searchTriggerRef.current?.focus();
        }
        setProfileMenuOpen(false);
        setNotificationsOpen(false);
      }
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [searchOpen]);

  useEffect(() => {
    if (searchOpen) searchInputRef.current?.focus();
  }, [searchOpen]);

  useEffect(() => {
    const openSearchShortcut = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchQuery("");
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", openSearchShortcut);
    return () => window.removeEventListener("keydown", openSearchShortcut);
  }, []);

  const flatSearchResults = searchGroups.flatMap((group) => (searchResults[group.key] || []).map((item) => ({ ...item, group })));

  useEffect(() => {
    const query = searchQuery.trim();
    if (!searchOpen || query.length < 2) {
      const reset = window.setTimeout(() => {
        setSearchResults({});
        setSearchError("");
        setActiveSearchIndex(0);
        setSearchLoading(false);
      }, 0);
      return () => window.clearTimeout(reset);
    }
    const controller = new AbortController();
    const initialize = window.setTimeout(() => {
      setSearchResults({});
      setSearchError("");
      setActiveSearchIndex(0);
      setSearchLoading(true);
    }, 0);
    const timer = window.setTimeout(async () => {
      try {
        const response = await apiRequest(`/search?q=${encodeURIComponent(query)}`, { signal: controller.signal });
        if (!controller.signal.aborted) setSearchResults(response.results || {});
      } catch (error) {
        if (!controller.signal.aborted && error.name !== "AbortError") setSearchError(error.message || "Search is temporarily unavailable.");
      } finally {
        if (!controller.signal.aborted) setSearchLoading(false);
      }
    }, 250);
    return () => { window.clearTimeout(initialize); window.clearTimeout(timer); controller.abort(); };
  }, [apiRequest, searchAttempt, searchOpen, searchQuery]);

  const openSearchResult = (item) => {
    setSearchOpen(false);
    navigate(item.group.href(item));
  };

  const updateNotificationsPosition = useCallback(() => {
    const trigger = notificationsTriggerRef.current;
    if (!trigger) return;

    const rect = trigger.getBoundingClientRect();
    if (window.matchMedia("(min-width: 768px)").matches) {
      setNotificationsPosition({
        left: rect.right + 8,
        bottom: Math.max(16, window.innerHeight - rect.bottom),
        width: 320,
      });
    } else {
      setNotificationsPosition({
        left: 16,
        right: 16,
        bottom: Math.max(16, window.innerHeight - rect.top + 8),
      });
    }
  }, []);

  const updateProfileMenuPosition = useCallback(() => {
    const trigger = profileMenuTriggerRef.current;
    if (!trigger) return;

    const rect = trigger.getBoundingClientRect();
    if (window.matchMedia("(min-width: 768px)").matches) {
      setProfileMenuPosition({
        left: rect.right + 8,
        bottom: Math.max(16, window.innerHeight - rect.bottom),
        width: 256,
      });
    } else {
      setProfileMenuPosition({
        left: 16,
        right: 16,
        bottom: Math.max(16, window.innerHeight - rect.top + 8),
      });
    }
  }, []);

  useEffect(() => {
    if (!profileMenuOpen) return undefined;

    updateProfileMenuPosition();
    window.addEventListener("resize", updateProfileMenuPosition);
    window.addEventListener("scroll", updateProfileMenuPosition, true);
    return () => {
      window.removeEventListener("resize", updateProfileMenuPosition);
      window.removeEventListener("scroll", updateProfileMenuPosition, true);
    };
  }, [profileMenuOpen, updateProfileMenuPosition]);

  useEffect(() => {
    if (!notificationsOpen) {
      return undefined;
    }

    updateNotificationsPosition();
    window.addEventListener("resize", updateNotificationsPosition);
    window.addEventListener("scroll", updateNotificationsPosition, true);
    return () => {
      window.removeEventListener("resize", updateNotificationsPosition);
      window.removeEventListener("scroll", updateNotificationsPosition, true);
    };
  }, [notificationsOpen, updateNotificationsPosition]);
  const displayName =
    [user?.firstName, user?.lastName].filter(Boolean).join(" ") ||
    user?.email ||
    "Account";

  // FIX 1: added `self-start` (and `md:self-start` for the mobile-open state)
  // so the flex container doesn't stretch the sidebar to the full page height.
  // That lets `sticky top-0 h-dvh` actually stay pinned while scrolling.
  const sidebarInactive = focusSessionActive || (isMobileViewport ? !mobileSidebarOpen : sidebarCollapsed);
  const sidebarClassName = focusSessionActive
    ? "hidden"
    : mobileSidebarOpen
    ? "fixed inset-y-0 left-0 z-50 flex h-dvh w-[min(14rem,calc(100vw-3rem))] translate-x-0 p-4 shadow-2xl md:sticky md:self-start md:inset-auto md:top-0 md:z-30 md:translate-x-0 md:w-56 md:shadow-none lg:w-64"
    : `fixed inset-y-0 left-0 z-50 flex h-dvh w-[min(14rem,calc(100vw-3rem))] -translate-x-full p-4 shadow-2xl md:sticky md:self-start md:inset-auto md:top-0 md:z-30 md:translate-x-0 md:shadow-none ${
      sidebarCollapsed
        ? "pointer-events-none md:w-0 md:border-0 md:p-0 md:opacity-0 md:pointer-events-none"
        : "pointer-events-none md:pointer-events-auto md:w-56 md:p-4 md:opacity-100 lg:w-64"
    }`;

  return (
    // FIX 2: `overflow-x-hidden` -> `overflow-x-clip`.
    // `overflow-x-hidden` turns this div into a scroll container, which breaks
    // `position: sticky` relative to the viewport. `clip` clips overflow
    // without creating a scroll container.
    <div className={`flex min-h-dvh overflow-x-clip ${styles.primaryBg} ${styles.primaryText} ${styles.themeTransition}`}>
      {!focusSessionActive && <AnimatePresence>
        {mobileSidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.16, ease: "easeOut" }}
            className="fixed inset-0 z-40 bg-black/30 backdrop-blur-[2px] md:hidden"
            role="presentation"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) {
                setMobileSidebarOpen(false);
                mobileSidebarTriggerRef.current?.focus();
              }
            }}
          />
        )}
      </AnimatePresence>}
      <aside
        ref={sidebarRef}
        id="app-sidebar"
        role={mobileSidebarOpen ? "dialog" : undefined}
        aria-label="Main navigation"
        aria-modal={mobileSidebarOpen || undefined}
        aria-hidden={sidebarInactive}
        inert={sidebarInactive}
        style={{ backgroundColor: darkMode ? "#121212" : "#ffffff" }}
        className={`flex min-w-0 shrink-0 flex-col overflow-visible border-r ${styles.headerBg} ${styles.border} transition-[width,padding,transform,opacity] duration-200 ease-out motion-reduce:transition-none ${sidebarClassName}`}
      >
        <div className="mb-6 flex shrink-0 items-center justify-between gap-2">
          <Link to="/dashboard" aria-label="Finote dashboard" className="flex h-10 min-w-0 items-center justify-start gap-2">
            <img src={Logo} alt="" className="h-8 w-8 shrink-0 object-contain" />
            <span className={`${mobileSidebarOpen ? "" : "hidden md:inline"} truncate text-lg font-medium italic text-blue-500`}>Finote</span>
          </Link>

          <button
            ref={sidebarCloseRef}
            type="button"
            onClick={() => {
              if (mobileSidebarOpen) {
                setMobileSidebarOpen(false);
                mobileSidebarTriggerRef.current?.focus();
              } else {
                setSidebarCollapsed(true);
                window.setTimeout(() => desktopSidebarTriggerRef.current?.focus(), 0);
              }
            }}
            aria-label={mobileSidebarOpen ? "Close sidebar" : "Collapse sidebar"}
            title={mobileSidebarOpen ? "Close sidebar" : "Collapse sidebar"}
            aria-controls="app-sidebar"
            aria-expanded="true"
            className={`flex h-9 w-9 shrink-0 items-center  justify-center rounded-lg border ${styles.border} ${styles.secondaryBg} ${styles.secondaryBgHover} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 ${mobileSidebarOpen ? "md:hidden" : "hidden md:flex"}`}
          >
            {mobileSidebarOpen
              ? <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
              : <PanelLeftClose className="h-4 w-4" aria-hidden="true" />}
          </button>
        </div>

        <button
          ref={searchTriggerRef}
          type="button"
          onClick={() => {
            setSearchQuery("");
            setSearchOpen(true);
          }}
          aria-label="Search workspace"
          title="Search workspace"
          className={`mb-6 flex min-h-11 w-full shrink-0 items-center justify-start gap-2 rounded-lg border px-3 text-sm ${styles.border} ${styles.secondaryBg} ${styles.sidebarMutedText} ${styles.sidebarTextHover} ${styles.themeTransition}`}
        >
          <Search className="h-4 w-4 shrink-0" />
          <span className={`${mobileSidebarOpen ? "" : "sr-only md:not-sr-only"} min-w-0 flex-1 truncate text-left text-xs`}>
            Search
          </span>
          <kbd className={`rounded border px-1.5 py-0.5 text-[9px]  ${styles.border} ${styles.sidebarMutedText}`}>
            Ctrl K
          </kbd>
        </button>

        <div className="flex min-h-0 flex-1 flex-col">
          <SidebarSections
            styles={styles}
            mobileDrawerOpen={mobileSidebarOpen}
            isAdmin={user?.role === "admin"}
            onNavigate={() => {
              if (mobileSidebarOpen) {
                setMobileSidebarOpen(false);
                window.setTimeout(() => mainRef.current?.focus(), 0);
              }
            }}
          />
          <div className={`mt-auto space-y-2 border-t pt-3 ${styles.border}`}>
            <div ref={notificationsRef} className="relative">
              <button
                ref={notificationsTriggerRef}
                type="button"
                onClick={() => {
                  setNotificationsOpen((open) => { if (!open) loadNotifications(); return !open; });
                  setProfileMenuOpen(false);
                }}
                aria-label="Notifications"
                title={unreadCount ? `${unreadCount} unread notifications` : "Notifications"}
                aria-expanded={notificationsOpen}
                aria-controls="notifications-panel"
                className={`relative flex min-h-11 w-full items-center justify-start gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 ${styles.sidebarText} ${styles.secondaryBgHover}`}
              >
                <Bell className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className={`${mobileSidebarOpen ? "" : "sr-only md:not-sr-only"}`}>Notifications</span>
                {unreadCount > 0 && <span aria-hidden="true" className="absolute -right-1 -top-1 flex min-h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[9px] font-bold text-white">{unreadCount > 99 ? "99+" : unreadCount}</span>}
              </button>
              {notificationsOpen && createPortal(
                <div
                  ref={notificationsPanelRef}
                  id="notifications-panel"
                  role="dialog"
                  aria-label="Notifications"
                  style={{
                    zIndex: 10000,
                    ...notificationsPosition,
                  }}
                  className={`fixed flex min-h-[min(16rem,calc(100dvh-3rem))] max-h-[min(24rem,calc(100dvh-3rem))] flex-col overflow-hidden rounded-lg border shadow-xl ${styles.border} ${styles.secondaryBg}`}
                >
                  <div className={`flex shrink-0 items-center justify-between border-b px-4 py-3 ${styles.border}`}>
                    <p className="font-semibold">Notifications</p>
                    {unreadCount > 0 && <button type="button" className={`text-xs ${styles.blueText}`} onClick={async () => { try { const result = await apiRequest("/notifications/all/read", { method: "PATCH", body: "{}" }); setNotifications((items) => items.map((item) => ({ ...item, readAt: item.readAt || new Date().toISOString() }))); setUnreadCount(result.unreadCount); } catch { loadNotifications(); } }}>Mark all read</button>}
                  </div>
                  <div className="notification-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain" aria-live="polite">
                    {notificationsLoading && notifications.length === 0 ? <p className={`p-5 text-center text-sm ${styles.sidebarMutedText}`}>Loading notifications…</p> : notifications.length === 0 ? <p className={`p-5 text-center text-sm ${styles.sidebarMutedText}`}>You’re all caught up.</p> : notifications.map((item) => <button key={item._id} type="button" onClick={() => markNotificationRead(item)} className={`block w-full border-b px-4 py-3 text-left last:border-0 ${styles.border} ${styles.secondaryBgHover} ${!item.readAt ? "bg-blue-500/5" : ""}`}>
                      <span className="flex items-start gap-2"><span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${item.readAt ? "bg-transparent" : "bg-blue-500"}`} aria-hidden="true" /><span className="min-w-0"><span className="block text-sm font-semibold">{item.title}</span><span className={`mt-0.5 block text-xs ${styles.sidebarMutedText}`}>{item.message}</span><time className={`mt-1 block text-[10px] ${styles.sidebarMutedText}`} dateTime={item.createdAt || item.occurredAt}>{formatNotificationTime(item.createdAt || item.occurredAt, notificationClock)}</time></span></span>
                    </button>)}
                  </div>
                </div>,
                document.body
              )}
            </div>

            <div ref={profileMenuRef} className="relative">
              <button
                ref={profileMenuTriggerRef}
                type="button"
                onClick={() => {
                  setProfileMenuOpen((open) => !open);
                  updateProfileMenuPosition();
                  setNotificationsOpen(false);
                }}
                aria-label={`Profile menu for ${displayName}`}
                aria-expanded={profileMenuOpen}
                aria-controls="profile-menu"
                title="Profile"
                className={`flex min-h-11 w-full items-center justify-start gap-2 rounded-lg px-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 ${styles.secondaryBgHover} ${styles.secondaryBg}`}
              >
                <span className="relative block h-8 w-8 shrink-0">
                  {user?.profilePictureUrl ? (
                    <img
                      src={user.profilePictureUrl}
                      alt=""
                      className="h-full w-full rounded-full object-cover"
                    />
                  ) : (
                    <span className={`flex h-full w-full items-center justify-center rounded-full text-[10px] font-semibold text-white ${styles.sidebarAccentBg}`}>
                      {(user?.firstName?.[0] || user?.email?.[0] || "U").toUpperCase()}
                      {(user?.lastName?.[0] || "").toUpperCase()}
                    </span>
                  )}
                  <span className={`absolute -bottom-0.5 -right-0.5 grid h-3.5 w-3.5 place-items-center rounded-full border shadow-sm ${styles.border} ${styles.sidebarBg}`}>
                    <ChevronDown className={`h-2.5 w-2.5 transition-transform ${styles.sidebarMutedText} ${profileMenuOpen ? "rotate-180" : ""}`} />
                  </span>
                </span>
                <span className={`${mobileSidebarOpen ? "" : "hidden md:block"} min-w-0 flex-1 text-left`}>
                  <span className="block truncate text-xs font-semibold">{displayName}</span>
                  <span className={`block truncate text-[10px] ${styles.sidebarMutedText}`}>{user?.email}</span>
                </span>
              </button>

              {profileMenuOpen && createPortal(
                <div
                  ref={profileMenuPanelRef}
                  id="profile-menu"
                  style={{
                    zIndex: 10000,
                    ...profileMenuPosition,
                  }}
                  className={`fixed max-h-[calc(100dvh-2rem)] w-64 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-xl border shadow-xl ${styles.border} ${styles.secondaryBg} ${styles.sidebarText} ${styles.themeTransition}`}
                >
                  <div className="flex min-w-0 items-center gap-3 px-4 pt-4">
                    
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{displayName}</span>
                      <span className={`block truncate text-xs ${styles.sidebarMutedText}`}>{user?.email}</span>
                    </span>
                  </div>

                  <div className={`mt-3 border-t ${styles.border}`} />
                 
                  <nav aria-label="Profile options">
                    <NavLink
                      to="/settings"
                      onClick={() => setProfileMenuOpen(false)}
                      className={({ isActive }) =>
                        `flex w-full items-center gap-2 px-4 py-2.5 text-xs font-medium transition-colors ${
                          isActive
                            ? `${styles.secondaryBgActive}`
                            : `${styles.sidebarText} ${styles.secondaryBgHover}`
                        }`
                      }
                    >
                      <Settings className="h-4 w-4 shrink-0" aria-hidden="true" />
                      Settings
                    </NavLink>
                  </nav>

                  <div className={`flex min-h-11 items-center justify-between gap-3 border-t px-4 py-1.5 ${styles.border}`}>
                    <span className="text-xs font-medium">Appearance</span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={darkMode}
                      aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
                      title={darkMode ? "Switch to light mode" : "Switch to dark mode"}
                      onClick={toggleDarkMode}
                      className={`group relative inline-flex h-7 w-14 shrink-0 cursor-pointer items-center rounded-full border p-0.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 ${styles.primaryBg} ${styles.border}`}
                    >
                      <span className="absolute inset-0 flex items-center justify-between px-1.5" aria-hidden="true">
                        <Sun
                          size={12}
                          className={`transition-opacity ${darkMode ? "opacity-50" : "opacity-0"}`}
                        />
                        <Moon
                          size={12}
                          className={`transition-opacity ${darkMode ? "opacity-0" : "opacity-50"}`}
                        />
                      </span>
                      <span
                        className={`relative z-10 flex h-5 w-5 items-center justify-center rounded-full border shadow-sm transition-transform duration-200 ${styles.secondaryBg} ${styles.border} ${darkMode ? "translate-x-[30px]" : "translate-x-0"}`}
                        aria-hidden="true"
                      >
                        {darkMode ? (
                          <Moon size={12} className="text-blue-500" />
                        ) : (
                          <Sun size={12} className="text-amber-500" />
                        )}
                      </span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={async () => {
                      await signOut();
                      navigate("/", { replace: true });
                    }}
                    className={`mt-1 border-t ${styles.border} flex py-2.5 w-full items-center gap-2 rounded-b-lg 
                      px-4 text-xs font-semibold transition-colors ${styles.primaryText} 
                      ${styles.secondaryBgHover} cursor-pointer
                      `}
                  >
                    <LogOut className="h-4 w-4" />
                    Log out
                  </button>
                </div>,
                document.body
              )}
            </div>
          </div>
        </div>
      </aside>

      {!focusSessionActive && searchOpen && (
        <div
          className="search-overlay"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setSearchOpen(false);
              searchTriggerRef.current?.focus();
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="workspace-search-title"
            className={`w-full max-w-xl overflow-hidden rounded-2xl border shadow-2xl ${styles.border} ${styles.secondaryBg}`}
          >
            <h2 id="workspace-search-title" className="sr-only">
              Search workspace
            </h2>
            <div
              className={`flex items-center gap-3 border-b px-4 ${styles.border}`}
            >
              <Search className={`h-5 w-5 shrink-0 ${styles.tertiaryText}`} />
              <input
                ref={searchInputRef}
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search notes, study materials, classes..."
                aria-label="Search notes, flashcards, mock exams, and schedules"
                role="combobox"
                aria-autocomplete="list"
                aria-expanded={searchQuery.trim().length >= 2}
                aria-controls="workspace-search-results"
                aria-activedescendant={flatSearchResults.length ? `workspace-search-option-${activeSearchIndex}` : undefined}
                onKeyDown={(event) => {
                  if (event.key === "ArrowDown" && flatSearchResults.length) { event.preventDefault(); setActiveSearchIndex((index) => (index + 1) % flatSearchResults.length); }
                  if (event.key === "ArrowUp" && flatSearchResults.length) { event.preventDefault(); setActiveSearchIndex((index) => (index - 1 + flatSearchResults.length) % flatSearchResults.length); }
                  if (event.key === "Enter" && flatSearchResults.length) { event.preventDefault(); openSearchResult(flatSearchResults[activeSearchIndex]); }
                }}
                className={`min-w-0 flex-1 bg-transparent py-4 text-sm outline-none ${styles.primaryText}`}
              />
              <button
                type="button"
                onClick={() => {
                  setSearchOpen(false);
                  searchTriggerRef.current?.focus();
                }}
                aria-label="Close search"
                className={`rounded-md p-1.5 ${styles.secondaryBg} ${styles.secondaryBgHover}`}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div id="workspace-search-results" role="listbox" aria-label="Search results" aria-busy={searchLoading} className="max-h-[min(55vh,28rem)] overflow-y-auto p-2">
              {!searchQuery.trim() || searchQuery.trim().length < 2 ? <p className={`px-3 py-8 text-center text-sm ${styles.secondaryText}`}>Type at least 2 characters to search your study content.</p>
                    : searchLoading ? <p role="status" className={`px-3 py-8 text-center text-sm ${styles.secondaryText}`}>Searching your content...</p>
                  : searchError ? <div className="px-3 py-6 text-center"><p role="alert" className="text-sm text-red-600">{searchError}</p><button type="button" onClick={() => setSearchAttempt((attempt) => attempt + 1)} className={`mt-2 text-sm underline ${styles.blueText}`}>Try again</button></div>
                    : flatSearchResults.length ? searchGroups.map((group) => {
                      const items = searchResults[group.key] || [];
                      if (!items.length) return null;
                      return <div key={group.key} role="group" aria-label={group.label} className="py-1"><h3 role="presentation" className={`px-3 py-1.5 text-xs font-semibold uppercase tracking-wide ${styles.tertiaryText}`}>{group.label}</h3>{items.map((item) => {
                        const index = flatSearchResults.findIndex((row) => row.group.key === group.key && row.id === item.id);
                        return <button id={`workspace-search-option-${index}`} key={`${group.key}-${item.id}`} type="button" role="option" aria-selected={activeSearchIndex === index} onMouseEnter={() => setActiveSearchIndex(index)} onClick={() => openSearchResult({ ...item, group })} className={`flex w-full flex-col rounded-lg px-3 py-2.5 text-left ${styles.secondaryBgHover} ${activeSearchIndex === index ? "bg-blue-500/10" : ""}`}><span className={`text-sm font-medium ${styles.primaryText}`}>{item.title}</span><span className={`mt-0.5 line-clamp-2 text-xs ${styles.tertiaryText}`}>{item.context}</span></button>;
                      })}</div>;
                    }) : <p role="status" className={`px-3 py-8 text-center text-sm ${styles.secondaryText}`}>No study content found.</p>}
            </div>
          </section>
        </div>
      )}
      <main
        ref={mainRef}
        tabIndex={-1}
        className={`min-h-dvh min-w-0 flex-1 ${styles.themeTransition}`}>
        {!focusSessionActive && <div className={`sticky top-0 z-30 -mb-2 flex h-14 items-center px-4 ${sidebarCollapsed ? "md:flex" : "md:hidden"}`}>
          <button
            ref={mobileSidebarTriggerRef}
            type="button"
            onClick={() => {
              setProfileMenuOpen(false);
              setNotificationsOpen(false);
              setMobileSidebarOpen(true);
            }}
            aria-label="Open sidebar"
            aria-expanded={mobileSidebarOpen}
            aria-controls={mobileSidebarOpen ? "app-sidebar" : undefined}
            className={`flex h-9 w-9 items-center justify-center rounded-lg border ${styles.buttonFrost} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 md:hidden`}
          >
            <PanelLeftOpen className="h-5 w-5" aria-hidden="true" />
          </button>
          {sidebarCollapsed && (
            <button
              ref={desktopSidebarTriggerRef}
              type="button"
              onClick={() => {
                setSidebarCollapsed(false);
                window.setTimeout(() => sidebarCloseRef.current?.focus(), 0);
              }}
              aria-label="Open sidebar"
              title="Open sidebar"
              aria-controls="app-sidebar"
              aria-expanded="false"
              className={`hidden h-9 w-9 items-center justify-center border rounded-lg transition-colors md:flex ${styles.buttonFrost}  focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500`}
            >
              <PanelLeftOpen className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
        </div>}
        <div
          style={{
            "--workspace-page-height": "calc(100dvh - 5rem)",
            "--workspace-page-height-md": sidebarCollapsed
              ? "calc(100dvh - 5rem)"
              : "calc(100dvh - 2rem)",
          }}
          className={`mx-auto min-h-0 w-full ${focusSessionActive ? "p-0" : "p-4"}`}
        >
          <Outlet />
        </div>
      </main>
    </div>
  );
}
