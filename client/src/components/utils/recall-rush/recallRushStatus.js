export function statusLabel(status) {
    return ({
        completed: "Completed",
        "out-of-lives": "Out of lives",
        "time-up": "Time expired",
        abandoned: "Left early",
    })[status] || status;
}
