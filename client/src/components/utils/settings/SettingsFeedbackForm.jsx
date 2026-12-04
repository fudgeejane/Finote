import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import Styling from "../../theme/Styling";

const feedbackTypes = [
  ["suggestion", "Suggestion"],
  ["feature-request", "Feature request"],
  ["bug-report", "Bug report"],
  ["general-feedback", "General feedback"],
];

export default function SettingsFeedbackForm({
  form,
  setForm,
  isSubmitting,
  onSubmit,
}) {
  const theme = Styling();
  const [feedbackTypeOpen, setFeedbackTypeOpen] = useState(false);
  const [activeFeedbackTypeIndex, setActiveFeedbackTypeIndex] = useState(0);
  const feedbackTypeDropdownRef = useRef(null);
  const feedbackTypeTriggerRef = useRef(null);
  const feedbackTypeOptionRefs = useRef([]);
  const update = (key, value) =>
    setForm((current) => ({ ...current, [key]: value }));
  const selectedFeedbackTypeIndex = Math.max(
    0,
    feedbackTypes.findIndex(([value]) => value === form.type),
  );
  const selectedFeedbackType = feedbackTypes[selectedFeedbackTypeIndex][1];

  useEffect(() => {
    if (feedbackTypeOpen) {
      feedbackTypeOptionRefs.current[activeFeedbackTypeIndex]?.focus();
    }
  }, [activeFeedbackTypeIndex, feedbackTypeOpen]);

  useEffect(() => {
    if (!feedbackTypeOpen) return undefined;
    const closeOnOutsideClick = (event) => {
      if (!feedbackTypeDropdownRef.current?.contains(event.target)) {
        setFeedbackTypeOpen(false);
      }
    };
    document.addEventListener("mousedown", closeOnOutsideClick);
    return () => document.removeEventListener("mousedown", closeOnOutsideClick);
  }, [feedbackTypeOpen]);

  const openFeedbackTypeDropdown = () => {
    setActiveFeedbackTypeIndex(selectedFeedbackTypeIndex);
    setFeedbackTypeOpen(true);
  };

  const selectFeedbackType = (value) => {
    update("type", value);
    setFeedbackTypeOpen(false);
    feedbackTypeTriggerRef.current?.focus();
  };

  const handleFeedbackTypeKeyDown = (event, index) => {
    if (event.key === "Escape") {
      event.preventDefault();
      setFeedbackTypeOpen(false);
      feedbackTypeTriggerRef.current?.focus();
      return;
    }

    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      selectFeedbackType(feedbackTypes[index][0]);
      return;
    }

    let nextIndex;
    if (event.key === "ArrowDown" || event.key === "ArrowRight") {
      nextIndex = (index + 1) % feedbackTypes.length;
    } else if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
      nextIndex = (index - 1 + feedbackTypes.length) % feedbackTypes.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = feedbackTypes.length - 1;
    } else {
      return;
    }

    event.preventDefault();
    setActiveFeedbackTypeIndex(nextIndex);
  };

  return (
    <div className={`p-6`}>
      <form className={``} onSubmit={onSubmit}>
        <div className="grid grid-cols-2 gap-4 max-lg:grid-cols-1">
          <div className={`grid min-w-0 gap-1.5 text-[13px] font-semibold ${theme.primaryText}`}>
            <span id="settings-feedback-type-label">Feedback type</span>
            <div
              ref={feedbackTypeDropdownRef}
              className="relative"
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) {
                  setFeedbackTypeOpen(false);
                }
              }}
            >
              <button
                ref={feedbackTypeTriggerRef}
                className={`flex min-h-[42px] w-full cursor-pointer items-center justify-between rounded-[10px] border px-[11px] py-[9px] text-left text-sm ${theme.input} ${theme.studyFocusRing}`}
                type="button"
                aria-haspopup="listbox"
                aria-expanded={feedbackTypeOpen}
                aria-controls="settings-feedback-type-options"
                aria-labelledby="settings-feedback-type-label"
                onClick={() =>
                  feedbackTypeOpen
                    ? setFeedbackTypeOpen(false)
                    : openFeedbackTypeDropdown()
                }
                onKeyDown={(event) => {
                  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                    event.preventDefault();
                    openFeedbackTypeDropdown();
                  }
                }}
              >
                {selectedFeedbackType}
                <ChevronDown
                  className={`h-4 w-4 transition-transform ${feedbackTypeOpen ? "rotate-180" : ""}`}
                  aria-hidden="true"
                />
              </button>
              {feedbackTypeOpen && (
                <div
                  id="settings-feedback-type-options"
                  className={`absolute z-30 mt-1 max-h-60 w-full overflow-y-auto rounded-lg border p-1 shadow-lg ${theme.finniePanelBg} ${theme.finnieBorder}`}
                  role="listbox"
                  aria-labelledby="settings-feedback-type-label"
                >
                  {feedbackTypes.map(([value, label], index) => {
                    const selected = form.type === value;
                    return (
                      <div
                        key={value}
                        ref={(element) => {
                          feedbackTypeOptionRefs.current[index] = element;
                        }}
                        className={`flex cursor-pointer items-center justify-between rounded-md px-3 py-2 text-sm ${selected ? `${theme.blueBg} ${theme.blueText} font-semibold` : `${theme.primaryText} ${theme.finnieHover}`}`}
                        role="option"
                        aria-selected={selected}
                        tabIndex={activeFeedbackTypeIndex === index ? 0 : -1}
                        onClick={() => selectFeedbackType(value)}
                        onKeyDown={(event) =>
                          handleFeedbackTypeKeyDown(event, index)
                        }
                        onMouseEnter={() =>
                          setActiveFeedbackTypeIndex(index)
                        }
                      >
                        {label}
                        {selected && (
                          <Check className="h-4 w-4" aria-hidden="true" />
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
          <div className={`grid min-w-0 gap-1.5 text-[13px] font-semibold ${theme.primaryText}`}>
            <label htmlFor="settings-feedback-subject">Subject</label>
            <input
              id="settings-feedback-subject"
              required
              minLength={3}
              maxLength={120}
              value={form.subject}
              disabled={isSubmitting}
              onChange={(event) => update("subject", event.target.value)}
              className={`px-4 py-2 rounded-lg border text-sm ${theme.input} ${theme.studyFocusRing}`}
              placeholder="Brief summary of your feedback"
            />
          </div>
          <div className="col-span-full my-4">
            <div className="flex items-center gap-2 justify-between mb-2">
                <label htmlFor="settings-feedback-message">Message</label>
            <span className={`mt-1 block text-xs font-normal ${theme.secondaryText}`}>{form.message.length} / 2,000</span>
            </div>

            <textarea
              id="settings-feedback-message"
              required
              minLength={10}
              maxLength={2000}
              rows={6}
              className={`min-h-[145px] w-full resize-y rounded-[10px] border px-[11px] py-[9px] text-sm ${theme.input} ${theme.studyFocusRing}`}
              value={form.message}
              disabled={isSubmitting}
              onChange={(event) => update("message", event.target.value)}
              placeholder="Please provide as much detail as possible, including steps to reproduce the issue if applicable."
            />
          </div>
        </div>
        <div className={`mt-4 flex justify-end gap-2`}>
          <button
            className={`text-sm font-semibold rounded-lg px-4 py-2 ${theme.buttonPrimary}`}
            type="submit"
            disabled={isSubmitting || !form.subject.trim() || !form.message.trim()}
          >
            {isSubmitting ? "Sending Feedback…" : "Send Feedback"}
          </button>
        </div>
      </form>

    </div>
  );
}
