import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useAuth } from "../../auth/AuthContext";
import {
    countOccurrencesThisWeek,
    getNextClass,
    getTodayClasses,
    minute,
} from "../../components/utils/schedule/ScheduleUtils";

export const EMPTY_CLASS = {
    subject: "",
    code: "",
    instructor: "",
    startTime: "09:00",
    endTime: "10:00",
    room: "",
    building: "",
    type: "Lecture",
    section: "",
    notes: "",
    days: ["Mon"],
    reminderEnabled: false,
    reminder: 15,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
};

export function useSchedule() {
    const { apiRequest, user } = useAuth();
    const [classes, setClasses] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const [openActionId, setOpenActionId] = useState(null);
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [modal, setModal] = useState(null);
    const [view, setView] = useState("Week");
    const [expandedMonthDay, setExpandedMonthDay] = useState(null);
    const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
    const [now, setNow] = useState(() => new Date());
    const requestSequence = useRef(0);

    const load = useCallback(async (signal) => {
        const requestId = ++requestSequence.current;
        const startedAt = Date.now();
        setLoading(true);
        setError("");
        try {
            const result = await apiRequest("/schedules", { signal });
            if (signal?.aborted || requestId !== requestSequence.current) return;
            setClasses(result.schedules || []);
        } catch (requestError) {
            if (signal?.aborted || requestId !== requestSequence.current || requestError.name === "AbortError") return;
            setError(requestError.message || "Could not load schedules.");
        } finally {
            const remaining = Math.max(0, 2000 - (Date.now() - startedAt));
            if (remaining && !signal?.aborted) {
                await new Promise((resolve) => {
                    const finish = () => {
                        window.clearTimeout(timer);
                        signal?.removeEventListener("abort", finish);
                        resolve();
                    };
                    const timer = window.setTimeout(finish, remaining);
                    signal?.addEventListener("abort", finish, { once: true });
                });
            }
            if (!signal?.aborted && requestId === requestSequence.current) setLoading(false);
        }
    }, [apiRequest]);

    useEffect(() => {
        const controller = new AbortController();
        const timer = window.setTimeout(() => load(controller.signal), 0);
        return () => {
            window.clearTimeout(timer);
            controller.abort();
            requestSequence.current += 1;
        };
    }, [load, user?.id]);

    useEffect(() => {
        const timer = window.setInterval(() => setNow(new Date()), 30_000);
        return () => window.clearInterval(timer);
    }, []);

    const saveClass = async (item) => {
        if (!item.subject.trim() || !item.days.length || minute(item.endTime) <= minute(item.startTime)) {
            toast.error("Enter a subject, choose at least one day, and set a valid time range.");
            return;
        }
        setBusy(true);
        setError("");
        try {
            const isEdit = Boolean(item.id);
            const result = await apiRequest(
                isEdit ? `/schedules/${encodeURIComponent(item.id)}` : "/schedules",
                { method: isEdit ? "PUT" : "POST", body: JSON.stringify(item) },
            );
            setClasses((current) => isEdit
                ? current.map((row) => row.id === result.schedule.id ? result.schedule : row)
                : [...current, result.schedule]);
            setModal(null);
            toast.success(isEdit ? "Schedule updated." : "Schedule added.");
        } catch (requestError) {
            setError(requestError.message || "Could not save schedule.");
            toast.error(requestError.message || "Could not save schedule.");
        } finally {
            setBusy(false);
        }
    };

    const deleteClass = async (item) => {
        setBusy(true);
        setError("");
        try {
            await apiRequest(`/schedules/${encodeURIComponent(item.id)}`, { method: "DELETE" });
            setClasses((current) => current.filter((row) => row.id !== item.id));
            setModal(null);
            setDeleteTarget(null);
            toast.success("Schedule deleted.");
        } catch (requestError) {
            setError(requestError.message || "Could not delete schedule.");
            toast.error(requestError.message || "Could not delete schedule.");
        } finally {
            setBusy(false);
        }
    };

    return {
        busy,
        classes,
        deleteClass,
        deleteTarget,
        error,
        expandedMonthDay,
        load,
        loading,
        modal,
        month,
        now,
        openActionId,
        saveClass,
        setExpandedMonthDay,
        setDeleteTarget,
        setModal,
        setMonth,
        setOpenActionId,
        setView,
        todayClasses: useMemo(() => getTodayClasses(classes, now), [classes, now]),
        nextClass: useMemo(() => getNextClass(classes, now), [classes, now]),
        weekCount: useMemo(() => countOccurrencesThisWeek(classes), [classes]),
        view,
    };
}
