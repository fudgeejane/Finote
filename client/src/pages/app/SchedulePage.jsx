import Styling from "../../components/theme/Styling";
import ScheduleModal, { ScheduleDeleteModal } from "../../components/utils/schedule/ScheduleModal";
import ScheduleContainer from "../../components/utils/schedule/ScheduleContainer";
import ScheduleActionMenu from "../../components/utils/schedule/ScheduleActionMenu";
import { EMPTY_CLASS, useSchedule } from "../../features/schedule/useSchedule";

export default function SchedulePage() {
    const styles = Styling();
    const logic = useSchedule();
    const {
        busy, classes, deleteClass, deleteTarget, error, expandedMonthDay, load, loading,
        modal, month, now, openActionId, saveClass, setDeleteTarget, setExpandedMonthDay,
        setModal, setMonth, setOpenActionId, setView, todayClasses, nextClass, weekCount, view,
    } = logic;

    const subjectPalette = [
        `${styles.blueBg2} ${styles.blueBorder}`,
        `${styles.purpleBg2} ${styles.purpleBorder}`,
        `${styles.greenBg2} ${styles.greenBorder}`,
        `${styles.yellowBg2} ${styles.yellowBorder}`,
        `${styles.redBg2} ${styles.redBorder}`,
    ];
    const subjectColor = (item) => {
        const value = `${item.code || ""}:${item.subject || ""}`.toLowerCase();
        const hash = [...value].reduce((total, char) => total + char.charCodeAt(0), 0);
        return subjectPalette[hash % subjectPalette.length];
    };
    const openEdit = (item) => setModal({ mode: "form", initial: item });
    const actionButtons = (item, actionScope = item.id) => (
        <ScheduleActionMenu
            item={item}
            actionScope={actionScope}
            open={openActionId === actionScope}
            disabled={busy}
            styles={styles}
            onToggle={() => setOpenActionId((current) => current === actionScope ? null : actionScope)}
            onEdit={openEdit}
            onDelete={setDeleteTarget}
            onClose={() => setOpenActionId(null)}
        />
    );

    return (
        <div className="space-y-4">
            <header>
                <div className="mt-2 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                    <div>
                        <h1 className="font-serif text-2xl font-semibold sm:text-3xl md:text-4xl">My Schedule</h1>
                        <p className={`mt-2 max-w-2xl text-base ${styles.secondaryText}`}>
                            Click a class to update it, or use Add Schedule to create a new one.
                        </p>
                    </div>
                </div>
            </header>
            {error && (
                <div role="alert" className="flex items-center justify-between rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">
                    <span>{error}</span>
                    <button type="button" onClick={() => load()} className="font-semibold underline">Retry</button>
                </div>
            )}
            <ScheduleContainer
                classes={classes}
                loading={loading}
                styles={styles}
                view={view}
                onViewChange={setView}
                onAdd={() => setModal({ mode: "form", initial: { ...EMPTY_CLASS } })}
                month={month}
                setMonth={setMonth}
                now={now}
                expandedMonthDay={expandedMonthDay}
                setExpandedMonthDay={setExpandedMonthDay}
                onEdit={openEdit}
                actionButtons={actionButtons}
                subjectColor={subjectColor}
                todayClasses={todayClasses}
                nextClass={nextClass}
                weekCount={weekCount}
            />
            {modal && (
                <ScheduleModal
                    initial={modal.initial || {}}
                    mode={modal.mode}
                    classes={classes}
                    styles={styles}
                    busy={busy}
                    onClose={() => setModal(null)}
                    onSave={saveClass}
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
        </div>
    );
}
