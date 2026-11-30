export function formatChatDate(value) {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(date);
}

export function sourcesLabel(sources = []) {
    if (!sources.length) return "";
    const uniqueSources = [...new Map(
        sources.map((source) => {
            const label = `${source.notebook || "Notebook"} - ${source.title}`;
            return [label, label];
        })
    ).values()];
    return `From: ${uniqueSources.join(", ")}`;
}
