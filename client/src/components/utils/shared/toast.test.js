import assert from "node:assert/strict";
import { test } from "node:test";
import toast from "./toast.js";

test("suppresses duplicate notifications for five seconds and then allows them again", () => {
    const originalNow = Date.now;
    let now = 10000;
    Date.now = () => now;

    try {
        const firstToast = toast.error("cooldown test notification", { duration: 0 });
        assert.equal(typeof firstToast, "string");
        assert.equal(toast.error("cooldown test notification", { duration: 0 }), undefined);

        now += 4999;
        assert.equal(toast.error("cooldown test notification", { duration: 0 }), undefined);

        now += 1;
        assert.equal(typeof toast.error("cooldown test notification", { duration: 0 }), "string");
        assert.equal(typeof toast.success("cooldown test notification", { duration: 0 }), "string");
    } finally {
        Date.now = originalNow;
        toast.remove();
    }
});
