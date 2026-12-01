import { useState } from "react";
import { CalendarPlus } from "lucide-react";
import Styling from "../../theme/Styling";
import { DAYS, timeLabel } from "./ScheduleUtils";

/* ==========================================================================
   Constants
   ========================================================================== */

const TIMEZONES = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
const REMINDER_UNITS = ["minutes", "hours", "days", "weeks"];

const EMPTY_EVENT = {
  title: "",
  description: "",
  location: "",
  startDate: localDateString(new Date()),
  endDate: localDateString(new Date()),
  allDay: false,
  startTime: "09:00",
  endTime: "10:00",
  timezone: TIMEZONES,
  reminders: [],
};

/* ==========================================================================
   Date helpers
   ========================================================================== */

function localDateString(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addCalendarDays(date, amount) {
  const value = new Date(`${date}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + amount);

  const year = value.getUTCFullYear();
  const month = String(value.getUTCMonth() + 1).padStart(2, "0");
  const day = String(value.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function dateLabel(value) {
  return new Date(`${value}T12:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/* ==========================================================================
   Timezone helpers
   ========================================================================== */

function zonedParts(date, timezone) {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  const weekdayIndex = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(values.weekday);

  return {
    ...values,
    date: `${values.year}-${values.month}-${values.day}`,
    weekdayIndex: weekdayIndex === -1 ? 0 : (weekdayIndex + 6) % 7,
  };
}

function localDateTimeToUtc(date, time, timezone) {
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  const wanted = Date.UTC(year, month - 1, day, hour, minute);

  let timestamp = wanted;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const parts = zonedParts(new Date(timestamp), timezone);
    const represented = Date.UTC(
      Number(parts.year),
      Number(parts.month) - 1,
      Number(parts.day),
      Number(parts.hour),
      Number(parts.minute),
    );
    timestamp += wanted - represented;
  }
  return timestamp;
}

/* ==========================================================================
   Event helpers
   ========================================================================== */

function eventDateTime(event) {
  return new Date(event.startsAt);
}

function eventDateRange(event) {
  const start = dateLabel(event.startDate || event.date);
  const end = dateLabel(event.endDate || event.date);
  return start === end ? start : `${start} – ${end}`;
}

function eventRelativeDate(event, now) {
  const value = event.startDate || event.date;
  const eventDay = new Date(`${value}T00:00:00`);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const daysUntil = Math.round((eventDay - today) / 86_400_000);

  if (daysUntil === 0) return "Today";
  if (daysUntil === 1) return "Tomorrow";
  if (daysUntil > 1 && daysUntil < 7) return `in ${daysUntil} days`;
  if (daysUntil < 0 && daysUntil > -7) {
    const daysAgo = Math.abs(daysUntil);
    return `${daysAgo} ${daysAgo === 1 ? "day" : "days"} ago`;
  }
  if (daysUntil >= 7 && daysUntil < 14) return "next week";
  if (daysUntil <= -7 && daysUntil > -14) return "last week";
  return eventDay.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function eventTimeRange(event) {
  return event.allDay ? "All day" : `${timeLabel(event.startTime)} – ${timeLabel(event.endTime)}`;
}

function reminderSummary(reminders) {
  if (!reminders.length) return "Reminder: Off";

  const labels = reminders.map(({ amount, unit }) => {
    const singularUnit = unit.slice(0, -1);
    const plural = amount === 1 ? "" : "s";
    return `${amount} ${singularUnit}${plural} before`;
  });
  return `Reminder: ${labels.join(", ")}`;
}

function overlapsClass(event, classes) {
  const isIncomplete =
    !event.startDate ||
    !event.endDate ||
    (!event.allDay && (!event.startTime || !event.endTime));
  if (isIncomplete) return false;

  // Event window in UTC
  const eventStart = localDateTimeToUtc(
    event.startDate,
    event.allDay ? "00:00" : event.startTime,
    event.timezone,
  );
  const endDate = event.allDay ? addCalendarDays(event.endDate, 1) : event.endDate;
  const eventEnd = localDateTimeToUtc(
    endDate,
    event.allDay ? "00:00" : event.endTime,
    event.timezone,
  );

  // Check every day (±1) around the event against each recurring class
  return classes.some((item) => {
    const timezone = item.timezone || event.timezone;
    let date = addCalendarDays(zonedParts(new Date(eventStart), timezone).date, -1);
    const lastDate = addCalendarDays(zonedParts(new Date(eventEnd), timezone).date, 1);

    while (date <= lastDate) {
      const weekdayIndex = zonedParts(localDateTimeToUtc(date, "12:00", timezone), timezone).weekdayIndex;
      const weekday = DAYS[weekdayIndex].key;

      if (item.days?.includes(weekday)) {
        const classStart = localDateTimeToUtc(date, item.startTime, timezone);
        const classEnd = localDateTimeToUtc(date, item.endTime, timezone);
        if (eventStart < classEnd && eventEnd > classStart) return true;
      }
      date = addCalendarDays(date, 1);
    }
    return false;
  });
}

/* ==========================================================================
   Upcoming events list
   ========================================================================== */

export function UpcomingEvents({ events, now = new Date(), styles: providedStyles, busy, loading, onAdd, onEdit, className = "" }) {
  const localStyles = Styling();
  const styles = providedStyles || localStyles;
  const sortedEvents = events
    .filter((event) => new Date(event.endsAt) > now)
    .sort((a, b) => eventDateTime(a) - eventDateTime(b));

  return (
    
    <section
      className={`${className} overflow-hidden rounded-xl border ${styles.border} ${styles.secondaryBg}`}
      aria-labelledby="upcoming-events-title"
    >
      {/* Header */}
      <header className={`border-b p-4 ${styles.border}`}>
        <div className="flex items-center justify-between gap-3">
          <div>
              <h2
                id="upcoming-events-title"
                className="text-base font-semibold tracking-tight"
              >
                Upcoming Events
              </h2>
                <p className={` text-xs leading-relaxed ${styles.secondaryText}`}>
              Manage your upcoming events.
            </p>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={onAdd}
            className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-all ${styles.buttonPrimary}`}
          >
            <CalendarPlus size={14} aria-hidden="true" />
            Add event
          </button>
        </div>

     
      </header>

      {/* Event List */}
      <div className="p-3">
        {loading ? (
          <div role="status" aria-label="Loading upcoming events" aria-busy="true" className="py-2">
            <span className="sr-only">Loading upcoming events…</span>
            <div className="relative">
              <span aria-hidden="true" className={`absolute bottom-1 left-[10px] top-1 border-l ${styles.border}`} />
              <ul aria-hidden="true" className="space-y-0 pl-4">
                {[0, 1, 2].map((item) => (
                  <li key={item} className="relative pb-6 last:pb-0">
                    <span className={`absolute -left-[11px] top-1 h-2.5 w-2.5 rounded-full border-2 ${styles.blueBorder} ${styles.blueBg2}`} />
                    <div className="pl-1">
                      <div className="motion-safe:animate-pulse h-3 w-16 rounded bg-current/10" />
                      <div className="motion-safe:animate-pulse mt-2 h-4 w-5/6 rounded bg-current/10" />
                      <div className="motion-safe:animate-pulse mt-2 h-3 w-1/2 rounded bg-current/10" />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ) : sortedEvents.length > 0 ? (
          <div className="relative">
            <span aria-hidden="true" className={`absolute bottom-1 left-[10px] top-1 border-l ${styles.border}`} />
            <ul className="max-h-[65vh] space-y-0 overflow-y-auto pl-4">
              {sortedEvents.map((event) => (
                <EventListItem key={event.id} event={event} now={now} styles={styles} onEdit={onEdit} />
              ))}
            </ul>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center px-4 py-8 text-center">
            <div
              className={`mb-3 flex h-11 w-11 items-center justify-center rounded-full border ${styles.border}`}
            >
              <CalendarPlus
                size={20}
                className={styles.secondaryText}
                aria-hidden="true"
              />
            </div>

            <p className="text-sm font-medium">
              No upcoming events
            </p>

            <p className={`mt-1 max-w-[220px] text-xs leading-relaxed ${styles.secondaryText}`}>
              Your one-time events will appear here once you add them.
            </p>

            <button
              type="button"
              disabled={busy}
              onClick={onAdd}
              className={`mt-4 inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium transition-all ${styles.buttonPrimary}`}
            >
              <CalendarPlus size={14} aria-hidden="true" />
              Create your first event
            </button>
          </div>
        )}
      </div>
    </section>

  );
}

function EventListItem({ event, now, styles, onEdit }) {
  return (
    <li className="relative pb-6 last:pb-0">
      <span className={`absolute -left-[11px] top-1 h-2.5 w-2.5 rounded-full border-2 ${styles.blueBorder} ${styles.blueBg2}`} aria-hidden="true" />
      <button
        type="button"
        onClick={() => onEdit(event)}
        className="w-full min-w-0 cursor-pointer pl-1 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500"
      >
        <span className={`block text-xs leading-4 ${styles.secondaryText}`}>
          {eventRelativeDate(event, now)}
        </span>
        <span className="mt-0.5 block text-sm font-semibold leading-5">
          {event.title}
        </span>
        <span className={`mt-1 block text-xs leading-4 ${styles.secondaryText}`}>
          {eventDateRange(event)} · {eventTimeRange(event)}
        </span>
        {(event.description || event.location) && (
          <span className={`mt-1 block text-xs leading-4 ${styles.secondaryText}`}>
            {[event.description, event.location].filter(Boolean).join(" · ")}
          </span>
        )}
        <span className={`mt-1 block text-[11px] leading-4 ${styles.secondaryText}`}>
          {reminderSummary(event.reminders || [])}
        </span>
      </button>
    </li>
  );
}

/* ==========================================================================
   Add / edit event modal
   ========================================================================== */

export function UpcomingEventModal({ initial = {}, classes = [], styles: providedStyles, busy = false, onClose, onSave, onDelete }) {
  const localStyles = Styling();
  const styles = providedStyles || localStyles;

  const [form, setForm] = useState(() => ({
    ...EMPTY_EVENT,
    ...initial,
    startDate: initial.startDate || initial.date || EMPTY_EVENT.startDate,
    endDate: initial.endDate || initial.date || EMPTY_EVENT.endDate,
    startTime: initial.allDay ? "09:00" : initial.startTime || EMPTY_EVENT.startTime,
    endTime: initial.allDay ? "10:00" : initial.endTime || EMPTY_EVENT.endTime,
  }));

  const conflicting = overlapsClass(form, classes);

  const canSave = Boolean(
    form.title.trim() &&
      form.startDate &&
      form.endDate >= form.startDate &&
      (form.allDay ||
        (form.startTime &&
          form.endTime &&
          (form.endDate > form.startDate || form.endTime > form.startTime))),
  );

  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const setReminder = (index, key, value) =>
    setForm((current) => ({
      ...current,
      reminders: current.reminders.map((item, currentIndex) =>
        currentIndex === index ? { ...item, [key]: value } : item,
      ),
    }));

  const handleOverlayMouseDown = (e) => {
    if (e.target === e.currentTarget && !busy) onClose();
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave(form);
  };

  return (
    <div className="drawer-overlay" role="presentation" onMouseDown={handleOverlayMouseDown}>
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="event-modal-title"
        className={`flex h-dvh min-h-0 w-full max-w-md flex-col overflow-hidden border-l ${styles.border} ${styles.secondaryBg} ${styles.shadow}`}
      >
        <header className={`border-b p-4 ${styles.border}`}>
          <h2 id="event-modal-title" className="text-xl font-bold">
            {form.id ? "Edit event" : "Add event"}
          </h2>
          <p className={`mt-1 text-sm ${styles.secondaryText}`}>Add events and set reminders to get notified.</p>
        </header>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="modal-scroll min-h-0 flex-1 space-y-4 overflow-y-auto p-6">
            {/* Basic details */}
            <Field
              label="Title"
              value={form.title}
              required
              onChange={(value) => set("title", value)}
              styles={styles}
            />

            <label className="block text-sm">
              <span className={`mb-1.5 block font-medium ${styles.secondaryText}`}>Description (optional)</span>
              <textarea
                value={form.description}
                rows={3}
                maxLength={2000}
                onChange={(e) => set("description", e.target.value)}
                placeholder="Add a description for this event"
                className={`w-full border rounded-lg px-4 py-2 ${styles.input}`}
              />
            </label>

            <Field
              label="Location (optional)"
              value={form.location}
              onChange={(value) => set("location", value)}
              styles={styles}
            />

            {/* Dates */}
            <div className="grid grid-cols-2 gap-2">
              <Field
                label="Start date"
                type="date"
                value={form.startDate}
                required
                onChange={(value) => set("startDate", value)}
                styles={styles}
              />
              <Field
                label="End date"
                type="date"
                value={form.endDate}
                min={form.startDate}
                required
                onChange={(value) => set("endDate", value)}
                styles={styles}
              />
            </div>

            {/* Times */}
            {!form.allDay && (
              <div className="grid grid-cols-2 gap-2">
                <Field
                  label="Start time"
                  type="time"
                  value={form.startTime}
                  required
                  onChange={(value) => set("startTime", value)}
                  styles={styles}
                />
                <Field
                  label="End time"
                  type="time"
                  value={form.endTime}
                  required
                  onChange={(value) => set("endTime", value)}
                  styles={styles}
                />
              </div>
            )}

            {/* Class overlap warning */}
            {conflicting && (
              <p role="status" className={`rounded-lg border text-sm p-3 ${styles.yellowBorder} ${styles.yellowBg2} ${styles.yellowBg2hover} ${styles}`}>
                This event overlaps a recurring class. Both will remain on your schedule.
              </p>
            )}

            {/* Reminders */}
            <fieldset className={`rounded-lg border p-3 ${styles.border}`}>
              <legend className={`px-1 text-sm font-medium ${styles.secondaryText}`}>
                Email reminders
              </legend>
              <label className="flex cursor-pointer items-start gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.reminders.length > 0}
                  onChange={(e) =>
                    set(
                      "reminders",
                      e.target.checked
                        ? form.reminders.length > 0
                          ? form.reminders
                          : [{ amount: 15, unit: "minutes" }]
                        : [],
                    )
                  }
                  className={`mt-0.5 rounded border ${styles.border} accent-blue-600`}
                />
                <span>
                  <span className="block font-medium">Email me a reminder</span>
                  <span className={`mt-0.5 block text-xs ${styles.secondaryText}`}>
                    Sent to your verified account email.
                  </span>
                </span>
              </label>

              {form.reminders.length > 0 && (
                <div className="mt-3 space-y-3">
                  <span className={`mb-1.5 block text-sm font-medium ${styles.secondaryText}`}>
                    Send reminder
                  </span>
                  {form.reminders.map((reminder, index) => (
                    <div key={index} className="flex min-w-0 flex-nowrap items-center gap-2">
                      <label className="sr-only" htmlFor={`reminder-amount-${index}`}>
                        Reminder amount
                      </label>
                      <input
                        id={`reminder-amount-${index}`}
                        type="number"
                        min="1"
                        max="365"
                        value={reminder.amount}
                        onChange={(e) => setReminder(index, "amount", Number(e.target.value))}
                        className={`w-20 shrink-0 rounded-lg border px-2 py-2.5 ${styles.border} ${styles.input}`}
                      />

                      <label className="sr-only" htmlFor={`reminder-unit-${index}`}>
                        Reminder unit
                      </label>
                      <select
                        id={`reminder-unit-${index}`}
                        value={reminder.unit}
                        onChange={(e) => setReminder(index, "unit", e.target.value)}
                        className={`min-w-0 flex-1 rounded-lg border px-3 py-2.5 ${styles.border} ${styles.input}`}
                      >
                        {REMINDER_UNITS.map((unit) => (
                          <option key={unit} value={unit}>
                            {unit}
                          </option>
                        ))}
                      </select>

                      <span className={`shrink-0 whitespace-nowrap text-xs ${styles.secondaryText}`}>before</span>
                    </div>
                  ))}

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={form.reminders.length >= 10}
                      onClick={() => set("reminders", [...form.reminders, { amount: 1, unit: "hours" }])}
                      className={`rounded-lg px-3 py-2 text-sm ${styles.buttonFrost} disabled:opacity-50`}
                    >
                      Add reminder
                    </button>
                    <button
                      type="button"
                      aria-label="Remove last reminder"
                      onClick={() => set("reminders", form.reminders.slice(0, -1))}
                      className={`rounded-lg px-3 py-2 text-sm ${styles.buttonFrost}`}
                    >
                      Remove reminder
                    </button>
                  </div>
                </div>
              )}
            </fieldset>
            {form.id && (
              <div className={`rounded-lg border ${styles.headerBg} ${styles.border} ${styles.primaryText} p-4`}>
                <div className="flex items-start gap-3">
                  <div>
                    <h2 className={`text-lg font-bold ${styles.redText}`}>Danger Zone</h2>
                    <p className={`mt-1 text-sm ${styles.secondaryText}`}>
                      These actions are permanent and cannot be undone. This will permanently remove this event.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onDelete(form)}
                  className={`mt-4 min-w-28 rounded-lg border py-2 text-center text-sm ${styles.buttonDanger} disabled:opacity-50`}
                >
                  {busy ? "Deleting..." : "Delete Event"}
                </button>
              </div>
            )}
          </div>
          <footer className={`flex items-center justify-end gap-2 border-t p-4 ${styles.border}`}>
            <button
              type="button"
              disabled={busy}
              onClick={onClose}
              className={`rounded-lg px-4 py-2 text-sm ${styles.buttonFrost}`}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!canSave || busy}
              className={`rounded-lg px-4 py-2 text-sm ${styles.buttonPrimary} disabled:opacity-50`}
            >
              {busy ? "Saving…" : form.id ? "Save changes" : "Add event"}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}

/* ==========================================================================
   Delete confirmation modal
   ========================================================================== */

export function UpcomingEventDeleteModal({ item, styles: providedStyles, busy = false, onClose, onConfirm }) {
  const localStyles = Styling();
  const styles = providedStyles || localStyles;

  const handleOverlayMouseDown = (event) => {
    if (event.target === event.currentTarget && !busy) onClose();
  };

  return (
    <div className="modal-overlay" onMouseDown={handleOverlayMouseDown}>
      <section
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-event-title"
        className={`w-full max-w-sm rounded-lg border p-6 shadow-2xl ${styles.border} ${styles.secondaryBg}`}
      >
        <h2 id="delete-event-title" className="text-lg font-bold">
          Delete this event?
        </h2>
        <p className={`mt-2 text-sm ${styles.secondaryText}`}>
          {item.title} and its pending reminders will be removed.
        </p>

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className={`rounded-lg px-4 py-2 text-sm ${styles.buttonFrost}`}
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => onConfirm(item)}
            className={`rounded-lg px-4 py-2 text-sm ${styles.buttonDanger}`}
          >
            {busy ? "Deleting…" : "Delete event"}
          </button>
        </div>
      </section>
    </div>
  );
}

/* ==========================================================================
   Shared form field
   ========================================================================== */

function Field({ label, type = "text", value, min, required, onChange, styles }) {
  return (
    <label className="block text-sm">
      <span className={`mb-1.5 block font-medium ${styles.secondaryText}`}>{label}</span>
      <input
        type={type}
        value={value || ""}
        min={min}
        required={required}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full rounded-lg border px-4 py-2 ${styles.input}`}
        placeholder={type === "text" ? `Enter ${label.toLowerCase()}` : undefined}
      />
    </label>
  );
}
