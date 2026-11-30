export function compareNotesNewestFirst(left, right) {
    const leftTimestamp = Date.parse(left.updatedAt ?? left.createdAt ?? "");
    const rightTimestamp = Date.parse(right.updatedAt ?? right.createdAt ?? "");
    const leftHasTimestamp = Number.isFinite(leftTimestamp);
    const rightHasTimestamp = Number.isFinite(rightTimestamp);

    if (!leftHasTimestamp) return rightHasTimestamp ? 1 : 0;
    if (!rightHasTimestamp) return -1;
    return rightTimestamp - leftTimestamp;
}
