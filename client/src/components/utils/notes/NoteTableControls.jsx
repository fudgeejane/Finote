export default function NoteTableControls({
    activeTable,
    tableHandleMenu,
    styles,
    tableToolbarRef,
    tableHandleMenuRef,
    onContextAction,
    onHandleMenuAction,
    onClearActiveTable,
    canMoveCell,
    getColumnCount,
}) {
    const handleMenuOpen = Boolean(tableHandleMenu?.table?.isConnected);
    const table = handleMenuOpen ? tableHandleMenu.table : activeTable?.table;
    if (!handleMenuOpen || !activeTable?.table?.isConnected || !table?.isConnected) return null;

    const position = handleMenuOpen ? tableHandleMenu : activeTable;
    const axis = tableHandleMenu?.axis;
    const axisLabel = axis === "row" ? "row" : "column";
    const setPanelRef = (element) => {
        if (tableToolbarRef) tableToolbarRef.current = element;
        if (tableHandleMenuRef) tableHandleMenuRef.current = element;
    };

    const toolbarButton = (label, action, disabled = false, active = false) => (
        <button
            key={action}
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onContextAction(action)}
            disabled={disabled}
            aria-label={label}
            title={label}
            aria-pressed={action.startsWith("toggle-header") ? active : undefined}
            className={`note-table-toolbar-button ${styles.primaryText} ${active ? styles.blueBg2 : styles.secondaryBgHover} disabled:cursor-not-allowed disabled:opacity-40`}
        >
            {label}
        </button>
    );

    const handleButton = (label, action, disabled = false) => (
        <button
            key={action}
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onHandleMenuAction(action)}
            disabled={disabled}
            aria-label={label}
            title={label}
            className={`note-table-toolbar-button ${styles.primaryText} ${styles.secondaryBgHover} disabled:cursor-not-allowed disabled:opacity-40`}
        >
            {label}
        </button>
    );

    const hasHeader = activeTable.hasHeader;
    const hasHeaderColumn = activeTable.hasHeaderColumn;
    const columnCount = getColumnCount(table);

    return (
        <div
            ref={setPanelRef}
            role="toolbar"
            aria-label="Table formatting"
            aria-orientation="vertical"
            className={`note-table-floating ${styles.border} ${styles.secondaryBg} ${styles.shadow}`}
            style={{ left: position.left, top: position.top }}
            onKeyDown={(event) => {
                if (event.key === "Escape") onClearActiveTable();
            }}
        >
            {handleMenuOpen ? (
                <>
                    <div className="note-table-control-group">
                        {handleButton(
                            axis === "row" ? "Insert row above" : "Insert column left",
                            "insert-before"
                        )}
                        {handleButton(
                            axis === "row" ? "Insert row below" : "Insert column right",
                            "insert-after"
                        )}
                        {handleButton(
                            axis === "row" ? "Move row up" : "Move column left",
                            "move-before",
                            !canMoveCell(table, axis, tableHandleMenu.index, -1)
                        )}
                        {handleButton(
                            axis === "row" ? "Move row down" : "Move column right",
                            "move-after",
                            !canMoveCell(table, axis, tableHandleMenu.index, 1)
                        )}
                        {handleButton(`Clear ${axisLabel} contents`, "clear")}
                        {handleButton(
                            `Delete ${axis}`,
                            "delete",
                            axis === "row" ? table.rows.length <= 1 : columnCount <= 1
                        )}
                    </div>
                </>
            ) : null}

            <div className="note-table-control-group">
                {handleMenuOpen ? (
                    axis === "row" ? (
                        <>
                            {toolbarButton("Insert column left", "insert-column-left")}
                            {toolbarButton("Insert column right", "insert-column-right")}
                            {toolbarButton("Delete this column", "delete-column", columnCount <= 1)}
                        </>
                    ) : (
                        <>
                            {toolbarButton("Insert row above", "insert-row-above")}
                            {toolbarButton("Insert row below", "insert-row-below")}
                            {toolbarButton("Delete this row", "delete-row", table.rows.length <= 1)}
                        </>
                    )
                ) : (
                    <>
                        {toolbarButton("Insert row above", "insert-row-above")}
                        {toolbarButton("Insert row below", "insert-row-below")}
                        {toolbarButton("Insert column left", "insert-column-left")}
                        {toolbarButton("Insert column right", "insert-column-right")}
                        {toolbarButton("Delete this row", "delete-row", table.rows.length <= 1)}
                        {toolbarButton("Delete this column", "delete-column", columnCount <= 1)}
                    </>
                )}
                {toolbarButton("Delete table", "delete-table")}
                {toolbarButton(
                    hasHeader ? "Remove header row" : "Add header row",
                    "toggle-header",
                    !hasHeader && table.rows.length === 0,
                    hasHeader
                )}
                {toolbarButton(
                    hasHeaderColumn ? "Remove header column" : "Add header column",
                    "toggle-header-column",
                    columnCount === 0,
                    hasHeaderColumn
                )}
                {toolbarButton("Fit table to width", "fit-width")}
                {toolbarButton("Equal column widths", "equal-columns")}
                {!handleMenuOpen && toolbarButton("Clear contents", "clear-selected")}
            </div>
        </div>
    );
}
