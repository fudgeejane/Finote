import { createElement } from "react";
import toast from "./toast.js";

export default function showStudyToast(message, options = {}) {
    const show = options.kind === "error"
        ? toast.error
        : options.kind === "info"
            ? toast
            : toast.success;
    const duration = options.duration || 6000;

    if (!options.actionLabel || !options.onAction) {
        return show(message, { duration, cooldownKey: message });
    }

    let toastId;
    const content = createElement(
        "span",
        { className: "flex items-center gap-3" },
        createElement("span", { className: "min-w-0 flex-1" }, message),
        createElement("button", {
            type: "button",
            onClick: () => {
                toast.dismiss(toastId);
                options.onAction();
            },
            className: "shrink-0 font-semibold text-[var(--toast-action-color)] underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500",
        }, options.actionLabel),
    );
    toastId = show(content, { duration, cooldownKey: message });
    return toastId;
}
