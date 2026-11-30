import { useState } from "react";
import Styling from "../../components/theme/Styling";
import ScheduleModal, { ScheduleDeleteModal } from "../../components/utils/schedule/ScheduleModal";
import ScheduleContainer from "../../components/utils/schedule/ScheduleContainer";
import { UpcomingEventDeleteModal, UpcomingEventModal, UpcomingEvents } from "../../components/utils/schedule/UpcomingEvents";
import { EMPTY_CLASS, useSchedule } from "../../features/schedule/useSchedule";

export default function SchedulePage() {
    const styles = Styling();
    const logic = useSchedule();
    const [eventDeleteTarget, setEventDeleteTarget] = useState(null);
    const {
        busy, classes, deleteClass, deleteEvent, deleteTarget, error, eventBusy, eventModal, events, load, loading,
        modal, now, saveClass, saveEvent, setDeleteTarget, setEventModal, setModal,
    } = logic;

    const coursePalettes = [
        ["purpleBg2", "purpleBorder", "purpleBg2hover"],
        ["redBg2", "redBorder", "redBg2Hover"],
        ["greenBg2", "greenBorder", "greenBg2Hover"],
        ["cyanBg2", "cyanBorder", "cyanBg2Hover"],
        ["pinkBg2", "pinkBorder", "pinkBg2Hover"],
        ["tealBg2", "tealBorder", "tealBg2Hover"],
        ["indigoBg2", "indigoBorder", "indigoBg2Hover"],
        ["limeBg2", "limeBorder", "limeBg2Hover"],
    ];
    const subjectColor = (item) => {
        const key = `${item.code || ""}:${item.subject || ""}`.toLowerCase();
        const hash = [...key].reduce((value, char) => (value * 31 + char.charCodeAt(0)) >>> 0, 0);
        const [background, border, hover] = coursePalettes[hash % coursePalettes.length];
        return `${styles[background]} ${styles[border]} ${styles[hover]}`;
    };
    const openEdit = (item) => setModal({ mode: "form", initial: item });
    const confirmEventDelete = async (item) => {
        if (await deleteEvent(item)) {
            setEventDeleteTarget(null);
            setEventModal(null);
        }
    };

    return (
        <div className="space-y-6">

                <header className="flex flex-col justify-between gap-1.5 sm:flex-row sm:items-end">
                    <div>
                        <h1 className={styles.pageHeaderText}>My Schedule</h1>
                        <p className={styles.pageSubheadText}>
                            Manage recurring classes and one-time events.
                        </p>
                    </div>
                </header>
            {error && (
                <div role="alert" className="flex items-center justify-between rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">
                    <span>{error}</span>
                    <button type="button" onClick={() => load()} className="font-semibold underline">Retry</button>
                </div>
            )}
            <div className="grid items-start gap-2.5 xl:grid-cols-[minmax(0,1fr)_minmax(16rem,0.32fr)]">
                <UpcomingEvents
                    className="order-2 xl:order-2"
                    events={events}
                    now={now}
                    styles={styles}
                    busy={eventBusy}
                    loading={loading}
                    onAdd={() => setEventModal({})}
                    onEdit={(event) => setEventModal(event)}
                />
                <ScheduleContainer
                    className="order-1 xl:order-1"
                    classes={classes}
                    events={events}
                    loading={loading}
                    styles={styles}
                    onAdd={() => setModal({ mode: "form", initial: { ...EMPTY_CLASS } })}
                    now={now}
                    onEdit={openEdit}
                    onEventEdit={(event) => setEventModal(event)}
                    subjectColor={subjectColor}
                />
            </div>
            {modal && (
                <ScheduleModal
                    initial={modal.initial || {}}
                    mode={modal.mode}
                    classes={classes}
                    styles={styles}
                    busy={busy}
                    onClose={() => setModal(null)}
                    onSave={saveClass}
                    onDelete={setDeleteTarget}
                />
            )}
            {deleteTarget && (
                <ScheduleDeleteModal
                    item={deleteTarget}
                    styles={styles}
                    busy={busy}
                    onClose={() => setDeleteTarget(null)}
                    onConfirm={deleteClass}
                />
            )}
            {eventModal && (
                <UpcomingEventModal
                    initial={eventModal}
                    classes={classes}
                    styles={styles}
                    busy={eventBusy}
                    onClose={() => setEventModal(null)}
                    onSave={saveEvent}
                    onDelete={setEventDeleteTarget}
                />
            )}
            {eventDeleteTarget && (
                <UpcomingEventDeleteModal
                    item={eventDeleteTarget}
                    styles={styles}
                    busy={eventBusy}
                    onClose={() => setEventDeleteTarget(null)}
                    onConfirm={confirmEventDelete}
                />
            )}
        </div>
    );
}
