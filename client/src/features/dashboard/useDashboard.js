import { useCallback, useEffect, useState } from "react";
import toast from "../../components/utils/shared/toast.js";
import { useAuth } from "../../auth/AuthContext";
import { sortNotebooksNewestFirst, waitForMinimumSkeleton } from "./dashboardHelpers";

function dateKeyInZone(zone) {
    const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: zone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).formatToParts(new Date()).reduce((values, part) => ({ ...values, [part.type]: part.value }), {});
    return `${parts.year}-${parts.month}-${parts.day}`;
}

export function useDashboard() {
    const [notebooks, setNotebooks] = useState([]);
    const [openMenuId, setOpenMenuId] = useState(null);
    const [modal, setModal] = useState(null);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [loadError, setLoadError] = useState("");
    const [reloadToken, setReloadToken] = useState(0);
    const [activity, setActivity] = useState(null);
    const [activityStatus, setActivityStatus] = useState("loading");
    const [activityError, setActivityError] = useState("");
    const [activityRevision, setActivityRevision] = useState(0);
    const { user, apiRequest } = useAuth();

    const visibleNotebooks = sortNotebooksNewestFirst(notebooks);
    const greetingName = user?.firstName || user?.email?.split("@")[0] || "there";
    const retryActivity = useCallback(() => setActivityRevision((revision) => revision + 1), []);

    useEffect(() => {
        let active = true;
        const loadNotebooks = async () => {
            const startedAt = Date.now();
            setLoading(true);
            setError("");
            setLoadError("");
            try {
                const response = await apiRequest("/notebooks");
                if (active) setNotebooks(response.notebooks);
            } catch (requestError) {
                if (active) {
                    setError(requestError.message);
                    setLoadError(requestError.message);
                }
            } finally {
                await waitForMinimumSkeleton(startedAt);
                if (active) setLoading(false);
            }
        };
        loadNotebooks();
        return () => { active = false; };
    }, [apiRequest, reloadToken, user?.id]);

    useEffect(() => {
        let active = true;
        const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
        const today = dateKeyInZone(timezone);
        const params = new URLSearchParams({
            notebookId: "all",
            year: today.slice(0, 4),
            range: "30d",
            tool: "all",
            historyLimit: "1",
            timezone,
        });
        const loadActivity = async () => {
            const startedAt = Date.now();
            let resultStatus = "success";
            setActivityStatus("loading");
            setActivityError("");
            try {
                const response = await apiRequest(`/learning-activity/progress?${params}`);
                if (!response || !Number.isInteger(response.currentStreak) ||
                    !Number.isInteger(response.longestStreak) ||
                    !Number.isInteger(response.studySecondsToday) ||
                    !Number.isInteger(response.studySecondsThisWeek)) {
                    throw new Error("The study summary response was incomplete.");
                }
                if (active) {
                    setActivity({
                        streak: response.currentStreak,
                        longestStreak: response.longestStreak,
                        studySecondsToday: response.studySecondsToday,
                        studySecondsThisWeek: response.studySecondsThisWeek,
                        todayActivityCount: response.heatmapDays?.find((day) => day.date === today)?.count || 0,
                    });
                }
            } catch (requestError) {
                resultStatus = "error";
                if (active) {
                    setActivity(null);
                    setActivityError(requestError.message || "Could not load your study summary.");
                }
            } finally {
                await waitForMinimumSkeleton(startedAt);
                if (active) setActivityStatus(resultStatus);
            }
        };
        loadActivity();
        return () => { active = false; };
    }, [apiRequest, activityRevision, user?.id]);

    const createNotebook = async (title) => {
        setBusy(true);
        setError("");
        try {
            const response = await apiRequest("/notebooks", {
                method: "POST",
                body: JSON.stringify({ name: title }),
            });
            setNotebooks((items) => [response.notebook, ...items]);
            setModal(null);
            toast.success("Subject created.");
        } catch (requestError) {
            toast.error(requestError.message || "Could not create subject.");
        } finally {
            setBusy(false);
        }
    };

    const editNotebook = async (title) => {
        setBusy(true);
        setError("");
        try {
            const response = await apiRequest(`/notebooks/${modal.notebook.id}`, {
                method: "PATCH",
                body: JSON.stringify({ name: title }),
            });
            setNotebooks((items) =>
                items.map((item) => item.id === response.notebook.id ? response.notebook : item)
            );
            setModal(null);
            setOpenMenuId(null);
            toast.success("Subject updated.");
        } catch (requestError) {
            toast.error(requestError.message || "Could not update subject.");
        } finally {
            setBusy(false);
        }
    };

    const deleteNotebook = async () => {
        setBusy(true);
        setError("");
        try {
            await apiRequest(`/notebooks/${modal.notebook.id}`, { method: "DELETE" });
            setNotebooks((items) => items.filter((item) => item.id !== modal.notebook.id));
            setModal(null);
            setOpenMenuId(null);
            toast.success("Subject deleted.");
        } catch (requestError) {
            toast.error(requestError.message || "Could not delete subject.");
        } finally {
            setBusy(false);
        }
    };

    return {
        activity,
        activityError,
        activityLoading: activityStatus === "loading",
        busy,
        createNotebook,
        deleteNotebook,
        editNotebook,
        error,
        greetingName,
        loadError,
        loading,
        modal,
        openMenuId,
        retryActivity,
        setError,
        setModal,
        setOpenMenuId,
        setReloadToken,
        visibleNotebooks,
    };
}
