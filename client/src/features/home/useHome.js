import { useEffect, useState } from "react";
import { useAuth } from "../../auth/AuthContext";
import fetchLearningActivitySummary from "../../utils/learningActivitySummary";
import { sortNotebooks } from "./homeHelpers";

const MIN_NOTEBOOK_LOADING_MS = 2000;

export function useHome() {
    const [notebooks, setNotebooks] = useState([]);
    const [sortBy, setSortBy] = useState("recent");
    const [openMenuId, setOpenMenuId] = useState(null);
    const [modal, setModal] = useState(null);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [loadError, setLoadError] = useState("");
    const [reloadToken, setReloadToken] = useState(0);
    const [activity, setActivity] = useState(null);
    const [activityLoading, setActivityLoading] = useState(true);
    const [activityError, setActivityError] = useState("");
    const [activityRetry, setActivityRetry] = useState(0);
    const { user, apiRequest } = useAuth();

    const visibleNotebooks = sortNotebooks(notebooks, sortBy);
    const greetingName = user?.firstName || user?.email?.split("@")[0] || "there";

    useEffect(() => {
        let active = true;
        fetchLearningActivitySummary(apiRequest)
            .then((result) => {
                if (active) {
                    setActivity(result);
                    setActivityError("");
                }
            })
            .catch((requestError) => {
                if (active) setActivityError(requestError.message || "Could not load learning activity.");
            })
            .finally(() => {
                if (active) setActivityLoading(false);
            });
        return () => { active = false; };
    }, [apiRequest, activityRetry, user?.id]);

    useEffect(() => {
        let active = true;
        const loadNotebooks = async () => {
            const loadingStartedAt = Date.now();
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
                const remainingLoadingMs = MIN_NOTEBOOK_LOADING_MS - (Date.now() - loadingStartedAt);
                if (remainingLoadingMs > 0) {
                    await new Promise((resolve) => window.setTimeout(resolve, remainingLoadingMs));
                }
                if (active) setLoading(false);
            }
        };
        loadNotebooks();
        return () => { active = false; };
    }, [apiRequest, reloadToken, user?.id]);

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
        } catch (requestError) {
            setError(requestError.message);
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
        } catch (requestError) {
            setError(requestError.message);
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
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setBusy(false);
        }
    };

    return {
        activity,
        activityError,
        activityLoading,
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
        setActivityError,
        setActivityLoading,
        setActivityRetry,
        setError,
        setModal,
        setOpenMenuId,
        setReloadToken,
        setSortBy,
        sortBy,
        visibleNotebooks,
    };
}
