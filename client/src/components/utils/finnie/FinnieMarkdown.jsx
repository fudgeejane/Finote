import DOMPurify from "dompurify";
import katex from "katex";
import { Marked, Renderer } from "marked";
import { useDarkMode } from "../../theme/DarkModeContext";
import { renderHighlightedCode } from "../../../utils/codeHighlighting";
import "katex/dist/katex.min.css";

const renderer = new Renderer();
renderer.code = ({ text, lang }) => renderHighlightedCode(text, lang || "");

const markdown = new Marked({
    breaks: true,
    gfm: true,
    renderer,
    extensions: [{
        name: "math",
        level: "inline",
        start(source) {
            return source.indexOf("$");
        },
        tokenizer(source) {
            const displayMatch = /^\$\$([\s\S]+?)\$\$/.exec(source);
            const inlineMatch = displayMatch ? null : /^\$([^$\n]+?)\$/.exec(source);
            const match = displayMatch || inlineMatch;
            if (!match) return undefined;
            return {
                type: "math",
                raw: match[0],
                text: displayMatch ? match[1].trim() : match[1],
                displayMode: Boolean(displayMatch),
            };
        },
        renderer(token) {
            return katex.renderToString(token.text, {
                displayMode: token.displayMode,
                output: "htmlAndMathml",
                throwOnError: false,
            });
        },
    }],
});

export default function FinnieMarkdown({ text, className = "" }) {
    const { darkMode } = useDarkMode();
    const html = DOMPurify.sanitize(markdown.parse(text || ""));

    return (
        <div
            className={`finnie-markdown ${darkMode ? "finnie-markdown-dark" : "finnie-markdown-light"} ${className}`}
            dangerouslySetInnerHTML={{ __html: html }}
        />
    );
}
