import { useCallback, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useAuth } from "../../auth/AuthContext";
import { minute } from "../../components/utils/schedule/ScheduleUtils";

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
    const [events, setEvents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const [eventBusy, setEventBusy] = useState(false);
    const [eventModal, setEventModal] = useState(null);
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [modal, setModal] = useState(null);
    const [now, setNow] = useState(() => new Date());
    const requestSequence = useRef(0);

    const load = useCallback(async (signal) => {
        const requestId = ++requestSequence.current;
        const startedAt = Date.now();
        setLoading(true);
        setError("");
        try {
            const [result, eventResult] = await Promise.all([
                apiRequest("/schedules", { signal }),
                apiRequest("/events", { signal }),
            ]);
            if (signal?.aborted || requestId !== requestSequence.current) return;
            setClasses(result.schedules || []);
            setEvents(eventResult.events || []);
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

    const saveEvent = async (item) => {
        setEventBusy(true);
        setError("");
        try {
            const isEdit = Boolean(item.id);
            const { id, ...body } = item;
            const result = await apiRequest(
                isEdit ? `/events/${encodeURIComponent(id)}` : "/events",
                { method: isEdit ? "PUT" : "POST", body: JSON.stringify(body) },
            );
            setEvents((current) => isEdit
                ? current.map((event) => event.id === result.event.id ? result.event : event)
                : [...current, result.event]);
            setEventModal(null);
            toast.success(isEdit ? "Event updated." : "Event added.");
            return true;
        } catch (requestError) {
            setError(requestError.message || "Could not save event.");
            toast.error(requestError.message || "Could not save event.");
            return false;
        } finally {
            setEventBusy(false);
        }
    };

    const deleteEvent = async (item) => {
        setEventBusy(true);
        setError("");
        try {
            await apiRequest(`/events/${encodeURIComponent(item.id)}`, { method: "DELETE" });
            setEvents((current) => current.filter((event) => event.id !== item.id));
            toast.success("Event deleted.");
            return true;
        } catch (requestError) {
            setError(requestError.message || "Could not delete event.");
            toast.error(requestError.message || "Could not delete event.");
            return false;
        } finally {
            setEventBusy(false);
        }
    };

    return {
        busy,
        classes,
        deleteClass,
        deleteTarget,
        error,
        eventBusy,
        eventModal,
        events,
        load,
        loading,
        modal,
        now,
        saveClass,
        saveEvent,
        deleteEvent,
        setDeleteTarget,
        setEventModal,
        setModal,
    };
}
