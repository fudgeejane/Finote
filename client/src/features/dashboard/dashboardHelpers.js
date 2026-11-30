function getNotebookCreatedTime(notebook) {
    const time = Date.parse(notebook.createdAt ?? "");
    return Number.isNaN(time) ? 0 : time;
}

export function sortNotebooksNewestFirst(notebooks) {
    return [...notebooks].sort((left, right) => {
        const titleOrder = left.title.localeCompare(right.title, undefined, { sensitivity: "base" });
        const createdOrder = getNotebookCreatedTime(right) - getNotebookCreatedTime(left);
        if (createdOrder !== 0) return createdOrder;
        return titleOrder;
    });
}
