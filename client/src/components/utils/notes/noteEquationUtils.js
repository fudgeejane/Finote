import katex from "katex";

const MAX_EQUATION_LENGTH = 2000;

export function validateEquation(latex) {
    const source = String(latex || "").trim();
    if (!source || source.length > MAX_EQUATION_LENGTH) {
        return "Enter an equation with 1 to 2,000 characters.";
    }
    try {
        katex.renderToString(source, { throwOnError: true });
        return "";
    } catch (error) {
        return error.message || "This equation could not be rendered.";
    }
}

export function renderNoteEquations(root) {
    root.querySelectorAll("[data-note-equation]").forEach((equation) => {
        const latex = equation.getAttribute("data-latex") || "";
        const displayMode = equation.getAttribute("data-display-mode") === "block";
        try {
            katex.render(latex, equation, {
                displayMode,
                output: "htmlAndMathml",
                throwOnError: false,
            });
        } catch {
            equation.textContent = latex;
        }
        equation.setAttribute("data-note-equation", "true");
        equation.setAttribute("data-latex", latex);
        equation.setAttribute("data-display-mode", displayMode ? "block" : "inline");
        equation.setAttribute("contenteditable", "false");
        equation.setAttribute("aria-label", `Equation: ${latex}`);
    });
}

export function createEquationPlaceholder(latex, displayMode) {
    const element = document.createElement("span");
    element.className = "note-equation";
    element.setAttribute("data-note-equation", "true");
    element.setAttribute("data-latex", latex);
    element.setAttribute("data-display-mode", displayMode ? "block" : "inline");
    element.setAttribute("contenteditable", "false");
    element.textContent = latex;
    return element;
}
