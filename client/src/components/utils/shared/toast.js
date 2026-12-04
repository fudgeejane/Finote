import hotToast from "react-hot-toast";

const COOLDOWN_MS = 5000;
const lastShownAt = new Map();

function getText(content) {
    if (typeof content === "string" || typeof content === "number") {
        return String(content);
    }
    if (Array.isArray(content)) {
        return content.map(getText).filter(Boolean).join(" ");
    }
    if (content && typeof content === "object") {
        return getText(content.props?.children);
    }
    return "";
}

function canShow(type, message, options) {
    const text = options?.cooldownKey == null
        ? getText(message)
        : String(options.cooldownKey);
    const key = text ? `${type}:${text}` : options?.id ? `${type}:${options.id}` : null;
    if (!key) return true;

    const now = Date.now();
    for (const [shownKey, shownAt] of lastShownAt) {
        if (now - shownAt >= COOLDOWN_MS) lastShownAt.delete(shownKey);
    }

    const shownAt = lastShownAt.get(key);
    if (shownAt !== undefined && now - shownAt < COOLDOWN_MS) return false;

    lastShownAt.set(key, now);
    return true;
}

function cleanOptions(options) {
    if (!options || !Object.prototype.hasOwnProperty.call(options, "cooldownKey")) return options;
    const toastOptions = { ...options };
    delete toastOptions.cooldownKey;
    return toastOptions;
}

function show(type, method, message, options) {
    if (!canShow(type, message, options)) return undefined;
    return method(message, cleanOptions(options));
}

function rateLimitedToast(message, options) {
    return show("default", hotToast, message, options);
}

rateLimitedToast.success = (message, options) =>
    show("success", hotToast.success, message, options);
rateLimitedToast.error = (message, options) =>
    show("error", hotToast.error, message, options);
rateLimitedToast.loading = (message, options) =>
    show("loading", hotToast.loading, message, options);
rateLimitedToast.custom = (message, options) =>
    show("custom", hotToast.custom, message, options);
rateLimitedToast.promise = (promise, messages, options) => {
    if (!canShow("promise", messages?.loading, options)) return promise;
    return hotToast.promise(promise, messages, cleanOptions(options));
};
rateLimitedToast.dismiss = (...args) => hotToast.dismiss(...args);
rateLimitedToast.remove = (...args) => hotToast.remove(...args);

export default rateLimitedToast;
