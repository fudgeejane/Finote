import {
    AlignCenter,
    AlignLeft,
    AlignRight,
    Bold,
    ChevronDown,
    Code2,
    Eraser,
    Highlighter,
    ImageMinus,
    ImagePlus,
    Italic,
    List as ListIcon,
    ListOrdered,
    Palette,
    Quote,
    Save,
    Sigma,
    Strikethrough,
    Table2,
    Undo2,
    Underline,
    Redo2,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import katex from "katex";
import { validateEquation } from "./noteEquationUtils";
import useDialogFocus from "../study tools/useDialogFocus";

const BLOCK_STYLES = [
    { value: "p", symbol: "P", label: "Paragraph" },
    { value: "h1", symbol: "H1", label: "Heading 1" },
    { value: "h2", symbol: "H2", label: "Heading 2" },
    { value: "h3", symbol: "H3", label: "Heading 3" },
    { value: "blockquote", symbol: "BQ", label: "Block quote" },
    { value: "pre", symbol: "</>", label: "Code block" },
];

const INITIAL_ACTIVE_FORMATS = {
    bold: false,
    italic: false,
    underline: false,
    unorderedList: false,
    orderedList: false,
};

function ToolbarDivider({ styles }) {
    return <span aria-hidden="true" className={`mx-1 h-6 border-l ${styles.border}`} />;
}

function ToolbarIconButton({
    label,
    title = label,
    pressed,
    active = false,
    styles,
    onMouseDown,
    onClick,
    icon: Icon,
    disabled = false,
}) {
    const activeClass = active ? styles.buttonFrost : "";

    return (
        <button
            type="button"
            onMouseDown={onMouseDown}
            onClick={onClick}
            disabled={disabled}
            aria-label={label}
            aria-pressed={pressed}
            title={title}
            className={`shrink-0 rounded p-1.5 ${styles.headerNavText} ${styles.secondaryBgHover} ${activeClass}`}
        >
            <Icon className="h-4 w-4" />
        </button>
    );
}

function ParagraphStyleMenu({
    styles,
    blockStyle,
    activeFormats,
    paragraphOpen,
    paragraphMenuRef,
    paragraphPopupRef,
    paragraphButtonRef,
    paragraphMenuPosition,
    rememberEditorSelection,
    onToggle,
    onSelect,
}) {
    const selectedStyle = BLOCK_STYLES.find((item) => item.value === blockStyle);
    const hasActiveFormat = blockStyle !== "p" || Object.values(activeFormats).some(Boolean);

    return (
        <div ref={paragraphMenuRef} className="relative z-20 shrink-0">
            <button
                ref={paragraphButtonRef}
                type="button"
                onMouseDown={(event) => {
                    event.preventDefault();
                    rememberEditorSelection();
                }}
                onClick={onToggle}
                aria-label={`Text style: ${selectedStyle?.label || "Paragraph"}`}
                aria-haspopup="menu"
                aria-expanded={paragraphOpen}
                aria-pressed={hasActiveFormat}
                title={selectedStyle?.label || "Paragraph"}
                className={`inline-flex items-center gap-2 rounded-md px-2 py-1.5 text-xs ${styles.buttonFrost}`}
            >
                <span className="font-semibold">{selectedStyle?.symbol || "P"}</span>
                <ChevronDown className="h-3.5 w-3.5" />
            </button>

            {paragraphOpen && createPortal((
                <div
                    ref={paragraphPopupRef}
                    role="menu"
                    aria-label="Text style"
                    data-notes-toolbar-menu="true"
                    style={{
                        "--notes-menu-top": `${paragraphMenuPosition.top}px`,
                        "--notes-menu-left": `${paragraphMenuPosition.left}px`,
                    }}
                    className={`fixed left-[var(--notes-menu-left)] top-[var(--notes-menu-top)] z-[20000] m-0 min-w-40 rounded-lg border p-1.5 shadow-xl ${styles.border} ${styles.secondaryBg}`}
                >
                    {BLOCK_STYLES.map((item) => (
                        <button
                            key={item.value}
                            type="button"
                            role="menuitem"
                            onMouseDown={(event) => {
                                event.preventDefault();
                                rememberEditorSelection();
                            }}
                            onClick={() => onSelect(item.value)}
                            aria-current={blockStyle === item.value ? "true" : undefined}
                            className={`flex min-h-10 w-full items-center gap-3 rounded-lg px-3 text-left text-sm ${styles.primaryText} ${styles.secondaryBgHover}`}
                        >
                            <span className="w-7 font-semibold text-[var(--accent)]">{item.symbol}</span>
                            {item.label}
                        </button>
                    ))}
                </div>
            ), document.body)}
        </div>
    );
}

function TextColorMenu({ styles, rememberEditorSelection, onSelect }) {
    const [open, setOpen] = useState(false);
    const menuRef = useRef(null);
    const buttonRef = useRef(null);

    useEffect(() => {
        if (!open) return undefined;
        const closeOnOutsideClick = (event) => {
            if (!menuRef.current?.contains(event.target) &&
                !buttonRef.current?.contains(event.target)) {
                setOpen(false);
            }
        };
        const closeOnEscape = (event) => {
            if (event.key === "Escape") setOpen(false);
        };
        document.addEventListener("pointerdown", closeOnOutsideClick);
        document.addEventListener("keydown", closeOnEscape);
        return () => {
            document.removeEventListener("pointerdown", closeOnOutsideClick);
            document.removeEventListener("keydown", closeOnEscape);
        };
    }, [open]);

    return (
        <div className="relative z-20 shrink-0">
            <button
                ref={buttonRef}
                type="button"
                onMouseDown={(event) => {
                    event.preventDefault();
                    rememberEditorSelection();
                }}
                onClick={() => setOpen((current) => !current)}
                aria-label="Text color"
                aria-haspopup="menu"
                aria-expanded={open}
                title="Text color"
                className={`inline-flex items-center gap-1 rounded p-1.5 ${styles.headerNavText} ${styles.secondaryBgHover}`}
            >
                <Palette className="h-4 w-4" />
                <ChevronDown className="h-3 w-3" />
            </button>
            {open && (
                <div
                    ref={menuRef}
                    role="menu"
                    aria-label="Text color options"
                    className={`absolute left-0 top-full z-[20000] mt-1 min-w-36 rounded-lg border p-1.5 shadow-xl ${styles.border} ${styles.secondaryBg}`}
                >
                    {styles.noteTextColorPalette.map((color) => (
                        <button
                            key={color.value}
                            type="button"
                            role="menuitem"
                            onMouseDown={(event) => {
                                event.preventDefault();
                                rememberEditorSelection();
                            }}
                            onClick={() => {
                                onSelect(color.value);
                                setOpen(false);
                            }}
                            className={`flex min-h-9 w-full items-center gap-3 rounded-lg px-3 text-left text-sm ${styles.primaryText} ${styles.secondaryBgHover}`}
                        >
                            <span className={`font-semibold ${color.className}`} aria-hidden="true">A</span>
                            {color.label}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}

export default function NotesFormattingToolbar({
    styles,
    editorRef,
    rememberEditorSelection,
    applyFormat,
    applyTextColor,
    removeHighlightSelection,
    highlightToolActive,
    toggleHighlightTool,
    insertTable,
    insertImage,
    getSelectedEquation,
    saveEquation,
    removeSelectedImage,
    undoNote,
    redoNote,
    saved,
    onSave,
    savingNoteCount,
}) {
    const paragraphMenuRef = useRef(null);
    const paragraphPopupRef = useRef(null);
    const paragraphButtonRef = useRef(null);
    const imageInputRef = useRef(null);
    const equationDialogRef = useRef(null);
    const [paragraphOpen, setParagraphOpen] = useState(false);
    const [paragraphMenuPosition, setParagraphMenuPosition] = useState({ top: 0, left: 12 });
    const [blockStyle, setBlockStyle] = useState("p");
    const [activeFormats, setActiveFormats] = useState(INITIAL_ACTIVE_FORMATS);
    const [equationOpen, setEquationOpen] = useState(false);
    const [equationLatex, setEquationLatex] = useState("");
    const [equationDisplayMode, setEquationDisplayMode] = useState(false);
    const [equationError, setEquationError] = useState("");

    useDialogFocus(equationDialogRef, () => setEquationOpen(false), false, equationOpen);

    const openEquationDialog = () => {
        const selectedEquation = getSelectedEquation?.();
        setEquationLatex(selectedEquation?.latex || "");
        setEquationDisplayMode(selectedEquation?.displayMode || false);
        setEquationError("");
        setEquationOpen(true);
    };

    const equationValidationError = validateEquation(equationLatex);
    const equationPreview = equationValidationError
        ? ""
        : katex.renderToString(equationLatex.trim(), {
            displayMode: equationDisplayMode,
            throwOnError: false,
        });

    const preserveSelection = useCallback((event) => event.preventDefault(), []);

    const updateActiveFormats = useCallback(() => {
        const editor = editorRef?.current;
        const selection = window.getSelection();

        if (!editor || !selection?.rangeCount || !editor.contains(selection.anchorNode)) {
            return;
        }

        const anchor = selection.anchorNode.nodeType === Node.ELEMENT_NODE
            ? selection.anchorNode
            : selection.anchorNode.parentElement;
        const activeBlock = anchor?.closest("h1, h2, h3, p, li, blockquote, pre, div");
        const blockTag = activeBlock?.tagName?.toLowerCase();
        const nextBlockStyle = ["h1", "h2", "h3", "blockquote", "pre"].includes(blockTag) ? blockTag : "p";
        const listItem = anchor?.closest("li");
        const parentList = listItem?.parentElement;

        setBlockStyle((current) => (current === nextBlockStyle ? current : nextBlockStyle));
        setActiveFormats({
            bold: document.queryCommandState("bold") || Boolean(anchor?.closest("b, strong")),
            italic: document.queryCommandState("italic") || Boolean(anchor?.closest("i, em")),
            underline: document.queryCommandState("underline") || Boolean(anchor?.closest("u")),
            unorderedList: parentList?.tagName === "UL",
            orderedList: parentList?.tagName === "OL",
        });
    }, [editorRef]);

    useEffect(() => {
        document.addEventListener("selectionchange", updateActiveFormats);
        return () => document.removeEventListener("selectionchange", updateActiveFormats);
    }, [updateActiveFormats]);

    useEffect(() => {
        if (!paragraphOpen) {
            return undefined;
        }

        const closeOnOutsideClick = (event) => {
            if (!paragraphMenuRef.current?.contains(event.target) &&
                !paragraphPopupRef.current?.contains(event.target)) {
                setParagraphOpen(false);
            }
        };
        const closeOnEscape = (event) => {
            if (event.key === "Escape") {
                setParagraphOpen(false);
            }
        };

        document.addEventListener("pointerdown", closeOnOutsideClick);
        document.addEventListener("keydown", closeOnEscape);

        return () => {
            document.removeEventListener("pointerdown", closeOnOutsideClick);
            document.removeEventListener("keydown", closeOnEscape);
        };
    }, [paragraphOpen]);

    const runFormat = (command, value = null) => {
        applyFormat(command, value);
        window.requestAnimationFrame(updateActiveFormats);
    };

    const toggleParagraphMenu = () => {
        const nextOpen = !paragraphOpen;

        if (nextOpen && paragraphButtonRef.current) {
            const rect = paragraphButtonRef.current.getBoundingClientRect();
            setParagraphMenuPosition({
                top: rect.bottom + 6,
                left: Math.max(12, Math.min(rect.left, window.innerWidth - 172)),
            });
        }

        setParagraphOpen(nextOpen);
    };

    const selectBlockStyle = (value) => {
        setBlockStyle(value);
        runFormat("formatBlock", value);
        setParagraphOpen(false);
    };

    const isSaveDisabled = saved || savingNoteCount > 0;
    return (
        <div
            role="region"
            aria-label="Note formatting tools"
            tabIndex={0}
            className="w-full min-w-0 overflow-visible focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
        >
            <div className="flex w-full min-w-0 flex-wrap items-center justify-center gap-1 py-1.5">
                <button
                    type="button"
                    onClick={onSave}
                    disabled={isSaveDisabled}
                    aria-label="Save note"
                    title="Save note"
                    className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs ${styles.buttonFrost}`}
                >
                    <Save size={14} />
                    Save
                </button>
                 <ToolbarIconButton label="Undo" styles={styles} onMouseDown={preserveSelection} onClick={undoNote} icon={Undo2} />
                <ToolbarIconButton label="Redo" styles={styles} onMouseDown={preserveSelection} onClick={redoNote} icon={Redo2} />
                <ToolbarDivider styles={styles} />

                <ParagraphStyleMenu
                    styles={styles}
                    blockStyle={blockStyle}
                    activeFormats={activeFormats}
                    paragraphOpen={paragraphOpen}
                    paragraphMenuRef={paragraphMenuRef}
                    paragraphPopupRef={paragraphPopupRef}
                    paragraphButtonRef={paragraphButtonRef}
                    paragraphMenuPosition={paragraphMenuPosition}
                    rememberEditorSelection={rememberEditorSelection}
                    onToggle={toggleParagraphMenu}
                    onSelect={selectBlockStyle}
                />
                <ToolbarDivider styles={styles} />

                <ToolbarIconButton
                    label="Bold"
                    pressed={activeFormats.bold}
                    active={activeFormats.bold}
                    styles={styles}
                    onMouseDown={preserveSelection}
                    onClick={() => runFormat("bold")}
                    icon={Bold}
                />
                <ToolbarIconButton
                    label="Italic"
                    pressed={activeFormats.italic}
                    active={activeFormats.italic}
                    styles={styles}
                    onMouseDown={preserveSelection}
                    onClick={() => runFormat("italic")}
                    icon={Italic}
                />
                <ToolbarIconButton
                    label="Underline"
                    pressed={activeFormats.underline}
                    active={activeFormats.underline}
                    styles={styles}
                    onMouseDown={preserveSelection}
                    onClick={() => runFormat("underline")}
                    icon={Underline}
                />
                <ToolbarIconButton
                    label="Strikethrough"
                    styles={styles}
                    onMouseDown={preserveSelection}
                    onClick={() => runFormat("strikeThrough")}
                    icon={Strikethrough}
                />
                <TextColorMenu
                    styles={styles}
                    rememberEditorSelection={rememberEditorSelection}
                    onSelect={applyTextColor}
                />
                <ToolbarIconButton
                    label={highlightToolActive ? "Turn off text highlighting" : "Turn on text highlighting"}
                    title={highlightToolActive ? "Text highlighting is on" : "Text highlighting is off"}
                    pressed={highlightToolActive}
                    active={highlightToolActive}
                    styles={styles}
                    onMouseDown={preserveSelection}
                    onClick={toggleHighlightTool}
                    icon={Highlighter}
                />
                <ToolbarIconButton
                    label="Remove highlight from selected text"
                    title="Remove highlight"
                    styles={styles}
                    onMouseDown={preserveSelection}
                    onClick={removeHighlightSelection}
                    icon={Eraser}
                />

                <ToolbarDivider styles={styles} />

                <ToolbarIconButton label="Align left" styles={styles} onMouseDown={preserveSelection} onClick={() => runFormat("justifyLeft")} icon={AlignLeft} />
                <ToolbarIconButton label="Align center" styles={styles} onMouseDown={preserveSelection} onClick={() => runFormat("justifyCenter")} icon={AlignCenter} />
                <ToolbarIconButton label="Align right" styles={styles} onMouseDown={preserveSelection} onClick={() => runFormat("justifyRight")} icon={AlignRight} />

                <ToolbarDivider styles={styles} />

                <ToolbarIconButton
                    label="Bulleted list"
                    pressed={activeFormats.unorderedList}
                    active={activeFormats.unorderedList}
                    styles={styles}
                    onMouseDown={preserveSelection}
                    onClick={() => runFormat("insertUnorderedList")}
                    icon={ListIcon}
                />
                <ToolbarIconButton
                    label="Numbered list"
                    pressed={activeFormats.orderedList}
                    active={activeFormats.orderedList}
                    styles={styles}
                    onMouseDown={preserveSelection}
                    onClick={() => runFormat("insertOrderedList")}
                    icon={ListOrdered}
                />
                <ToolbarIconButton
                    label="Block quote"
                    styles={styles}
                    onMouseDown={preserveSelection}
                    onClick={() => runFormat("formatBlock", "blockquote")}
                    icon={Quote}
                />
                <ToolbarIconButton
                    label="Code block"
                    styles={styles}
                    onMouseDown={preserveSelection}
                    onClick={() => runFormat("formatBlock", "pre")}
                    icon={Code2}
                />

                <ToolbarDivider styles={styles} />

                <input
                    ref={imageInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(event) => {
                        const [file] = event.target.files || [];
                        event.target.value = "";
                        if (file) insertImage(file);
                    }}
                />
                <ToolbarIconButton
                    label="Insert image"
                    styles={styles}
                    onMouseDown={preserveSelection}
                    onClick={() => imageInputRef.current?.click()}
                    icon={ImagePlus}
                />
                <ToolbarIconButton
                    label="Remove selected image"
                    styles={styles}
                    onMouseDown={preserveSelection}
                    onClick={removeSelectedImage}
                    icon={ImageMinus}
                />
                <ToolbarIconButton
                    label="Insert or edit equation"
                    styles={styles}
                    onMouseDown={preserveSelection}
                    onClick={openEquationDialog}
                    icon={Sigma}
                />
                <ToolbarIconButton
                    label="Insert table"
                    styles={styles}
                    onMouseDown={preserveSelection}
                    onClick={insertTable}
                    icon={Table2}
                />
                
            </div>
            {equationOpen && createPortal((
                <div
                    className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/50 p-4"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) setEquationOpen(false);
                    }}
                >
                    <section
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="note-equation-title"
                        ref={equationDialogRef}
                        tabIndex={-1}
                        className={`max-h-[calc(100dvh-2rem)] w-full max-w-xl overflow-y-auto rounded-xl border p-5 shadow-2xl ${styles.border} ${styles.secondaryBg}`}
                    >
                        <div className="mb-4 flex items-center justify-between gap-3">
                            <h2 id="note-equation-title" className="text-lg font-semibold">
                                {getSelectedEquation?.() ? "Edit equation" : "Insert equation"}
                            </h2>
                            <button
                                type="button"
                                onClick={() => setEquationOpen(false)}
                                className={`rounded-md p-2 ${styles.buttonFrost}`}
                                aria-label="Close equation editor"
                            >
                                ×
                            </button>
                        </div>
                        <label htmlFor="note-equation-latex" className="mb-1 block text-sm font-medium">
                            LaTeX
                        </label>
                        <textarea
                            id="note-equation-latex"
                            autoFocus
                            rows={4}
                            maxLength={2000}
                            value={equationLatex}
                            onChange={(event) => {
                                setEquationLatex(event.target.value);
                                setEquationError("");
                            }}
                            placeholder={String.raw`e.g. \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}`}
                            className={`w-full resize-y rounded-lg border bg-transparent p-3 font-mono text-sm ${styles.border} focus-visible:outline-2 focus-visible:outline-[var(--accent)]`}
                        />
                        <label className="mt-3 flex items-center gap-2 text-sm">
                            <input
                                type="checkbox"
                                checked={equationDisplayMode}
                                onChange={(event) => setEquationDisplayMode(event.target.checked)}
                            />
                            Display as a centered equation
                        </label>
                        <div className={`mt-4 min-h-20 overflow-x-auto rounded-lg border p-4 ${styles.border}`}>
                            <p className="mb-2 text-xs font-medium uppercase tracking-wide opacity-70">Preview</p>
                            {equationValidationError ? (
                                <p role="status" className="text-sm text-red-500">{equationValidationError}</p>
                            ) : (
                                <div
                                    className="overflow-x-auto"
                                    dangerouslySetInnerHTML={{ __html: equationPreview }}
                                />
                            )}
                        </div>
                        {equationError && <p role="alert" className="mt-3 text-sm text-red-500">{equationError}</p>}
                        <div className="mt-5 flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setEquationOpen(false)}
                                className={`rounded-lg px-4 py-2 text-sm ${styles.buttonFrost}`}
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={Boolean(equationValidationError)}
                                onClick={() => {
                                    const error = saveEquation(equationLatex, equationDisplayMode);
                                    if (error) {
                                        setEquationError(error);
                                        return;
                                    }
                                    setEquationOpen(false);
                                }}
                                className={`rounded-lg px-4 py-2 text-sm ${styles.buttonFrost} disabled:cursor-not-allowed disabled:opacity-50`}
                            >
                                {getSelectedEquation?.() ? "Update equation" : "Insert equation"}
                            </button>
                        </div>
                    </section>
                </div>
            ), document.body)}
        </div>
    );
}
