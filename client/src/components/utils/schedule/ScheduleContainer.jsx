import { useState } from "react";
import { CalendarPlus, ChevronLeft, ChevronRight } from "lucide-react";
import { DAYS, timeLabel } from "./ScheduleUtils";

function dateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function addDays(date, amount) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + amount);
}

function dateRangeLabel(event) {
  const start = event.startDate || event.date;
  const end = event.endDate || event.date;
  const format = (value) => new Date(`${value}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  return start === end ? format(start) : `${format(start)} – ${format(end)}`;
}

function eventScheduleLabel(event, currentDate) {
  if (event.allDay) return "All day";
  const startDate = event.startDate || event.date;
  const endDate = event.endDate || event.date;
  if (startDate !== endDate) {
    if (currentDate === startDate) return `Starts ${timeLabel(event.startTime)}`;
    if (currentDate === endDate) return `Ends ${timeLabel(event.endTime)}`;
    return "Continues";
  }
  return `${timeLabel(event.startTime)} – ${timeLabel(event.endTime)}`;
}

function classReminderLabel(item) {
  if (!item.reminderEnabled) return "Reminder: Off";
  const minutes = Number(item.reminder) || 15;
  const lead = minutes === 60 ? "1 hour before" : `${minutes} minutes before`;
  return `Reminder: ${lead}`;
}

function eventReminderLabel(event) {
  if (!event.reminders?.length) return "Reminder: Off";
  const offsets = event.reminders.map(({ amount, unit }) => {
    const singular = unit.slice(0, -1);
    return `${amount} ${amount === 1 ? singular : unit} before`;
  });
  return `Reminder: ${offsets.join(", ")}`;
}

export default function ScheduleContainer({
  classes,
  events,
  loading,
  styles,
  onAdd,
  now,
  onEdit,
  onEventEdit,
  subjectColor,
  className = "",
}) {
  const [weekOffset, setWeekOffset] = useState(0);
  const monday = addDays(now, -((now.getDay() + 6) % 7) + weekOffset * 7);
  const sunday = addDays(monday, 6);
  const todayKey = dateKey(now);
  const rangeLabel = `${monday.toLocaleDateString(undefined, { month: "short", day: "numeric" })} – ${sunday.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}`;
  const classesFor = (dayKey) => classes
    .filter((item) => item.days?.includes(dayKey))
    .sort((first, second) => first.startTime.localeCompare(second.startTime));
  const eventsFor = (date) => {
    const currentDate = dateKey(date);
    return events
      .filter((event) => (event.startDate || event.date) <= currentDate && currentDate <= (event.endDate || event.date))
      .sort((first, second) => new Date(first.startsAt) - new Date(second.startsAt));
  };

  return (
    <section className={`${className} overflow-hidden rounded-lg border shadow-sm ${styles.border} ${styles.secondaryBg}`} aria-labelledby="weekly-schedule-title">
      <header className={`flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3  ${styles.border}`}>
        <div>
          <h2 id="weekly-schedule-title" className="text-lg font-semibold">Weekly Schedule</h2>
          <p className={`mt-0.5 text-xs ${styles.secondaryText}`} aria-live="polite">{rangeLabel}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setWeekOffset((offset) => offset - 1)}
            className={`inline-flex h-9 w-9 items-center justify-center rounded-lg text-sm ${styles.buttonFrost}`}
            aria-label="Previous week"
            title="Previous week"
          >
            <ChevronLeft size={18} aria-hidden="true" />
          </button>
         
          <button
            type="button"
            onClick={() => setWeekOffset((offset) => offset + 1)}
            className={`inline-flex h-9 w-9 items-center justify-center rounded-lg text-sm ${styles.buttonFrost}`}
            aria-label="Next week"
            title="Next week"
          >
            <ChevronRight size={18} aria-hidden="true" />
          </button>
          <button type="button" onClick={onAdd} className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold ${styles.buttonPrimary}`}>
            <CalendarPlus size={16} aria-hidden="true" /> Add Schedule
          </button>
        </div>
      </header>
      {loading ? (
        <div role="status" aria-label="Loading weekly schedule" aria-busy="true">
          <span className="sr-only">Loading weekly schedule…</span>
          <div aria-hidden="true" className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-7">
            {DAYS.map((day, index) => (
              <section
                key={day.key}
                className={`min-h-36 border-b p-2 2xl:min-h-[400px] 2xl:border-b-0 2xl:border-r ${styles.border} ${
                  index === DAYS.length - 1 ? "2xl:border-r-0" : ""
                }`}
              >
                <div className="mb-3 rounded-lg px-2 py-2">
                  <div className="motion-safe:animate-pulse h-4 w-16 rounded bg-current/10" />
                  <div className="motion-safe:animate-pulse mt-2 h-3 w-12 rounded bg-current/10" />
                </div>
                <div className="space-y-2">
                  {[0, 1].map((item) => (
                    <div key={item} className={`rounded-lg border border-l-4 p-2.5 ${styles.border}`}>
                      <div className="motion-safe:animate-pulse h-3 w-3/4 rounded bg-current/10" />
                      <div className="motion-safe:animate-pulse mt-2 h-3 w-1/2 rounded bg-current/10" />
                      <div className="motion-safe:animate-pulse mt-2 h-3 w-2/3 rounded bg-current/10" />
                      <div className="motion-safe:animate-pulse mt-2 h-2.5 w-1/3 rounded bg-current/10" />
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-7">
          {DAYS.map((day, index) => {
            const date = addDays(monday, index);
            const key = dateKey(date);
            const dayClasses = classesFor(day.key);
            const dayEvents = eventsFor(date);
            const isToday = key === todayKey;
            return (
              <section
                key={day.key}
                className={`min-h-36 border-b p-2 2xl:min-h-[400px] 2xl:border-b-0 2xl:border-r ${styles.border} ${
                  index === DAYS.length - 1 ? "2xl:border-r-0" : ""
                } ${isToday ? styles.secondaryBgActive : ""}`}
                aria-label={`${day.label}, ${date.toLocaleDateString(undefined, { month: "long", day: "numeric" })}`}
              >
                <h3 className={`mb-3 flex flex-col rounded-lg px-2 py-2 text-sm font-bold ${isToday ? styles.blueText : ""}`}>
                  <span>{day.label}</span>
                  <time dateTime={key} className={`text-[11px] font-medium ${styles.secondaryText}`}>
                    {date.toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                  </time>
                </h3>
                <div className="space-y-2">
                  {dayEvents.map((event) => (
                    <button
                      key={event.id}
                      type="button"
                      onClick={() => onEventEdit(event)}
                      className={`w-full cursor-pointer rounded-lg border border-l-4 p-2.5 text-left ${styles.yellowBorder} ${styles.yellowBg2} ${styles.yellowBg2hover} focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500`}
                      aria-label={`${event.title}, ${eventScheduleLabel(event, key)}. Edit event.`}
                    >
                      <span className={`block text-[10px] font-bold uppercase tracking-wide ${styles.orangeText}`}>Event · {dateRangeLabel(event)}</span>
                      <span className="mt-0.5 block text-sm font-semibold">{event.title}</span>
                      <span className="mt-1 block text-xs font-medium">{eventScheduleLabel(event, key)}</span>
                      {event.location && <span className="mt-1 block truncate text-xs">Location: {event.location}</span>}
                      <span className="mt-1 block text-[11px] opacity-90">{eventReminderLabel(event)}</span>
                    </button>
                  ))}
                  {dayClasses.map((item) => (
                    <article
                      key={item.id}
                      className={`rounded-lg border border-l-4 p-2.5 shadow-sm transition-colors cursor-pointer ${subjectColor(item)}`}
                    >
                      <button
                        type="button"
                        onClick={() => onEdit(item)}
                        className="w-full cursor-pointer text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500"
                      >
                        <span className="block text-sm font-semibold">{item.subject}</span>
                        <span className="mt-1 block text-xs font-medium opacity-90">
                          {timeLabel(item.startTime)} – {timeLabel(item.endTime)}
                        </span>
                        <span className="mt-1 block truncate text-xs opacity-90">Room: {item.room || "Not set"}</span>
                        <span className="mt-1 block text-[11px] opacity-90">{classReminderLabel(item)}</span>
                      </button>
                     </article>
                  ))}
                  {dayClasses.length === 0 && dayEvents.length === 0 && (
                    <p className={`pt-3 text-center text-xs ${styles.tertiaryText}`}>No classes or events</p>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </section>
  );
}
