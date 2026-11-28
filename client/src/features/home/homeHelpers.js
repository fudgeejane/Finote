export function getNotebookUpdateTime(notebook) {
    const time = Date.parse(notebook.lastEditedAt ?? notebook.updatedAt ?? notebook.createdAt ?? "");
    return Number.isNaN(time) ? 0 : time;
}

export function sortNotebooks(notebooks, sortBy) {
    return [...notebooks].sort((left, right) => {
        const titleOrder = left.title.localeCompare(right.title, undefined, { sensitivity: "base" });
        if (sortBy === "name-asc") return titleOrder;
        if (sortBy === "name-desc") return -titleOrder;

        const updateOrder = getNotebookUpdateTime(right) - getNotebookUpdateTime(left);
        if (updateOrder !== 0) return sortBy === "oldest" ? -updateOrder : updateOrder;
        return titleOrder;
    });
}
