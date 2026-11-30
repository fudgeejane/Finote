import DOMPurify from "dompurify";
import { marked } from "marked";

export default function FinnieMarkdown({ text, className = "" }) {
    const html = DOMPurify.sanitize(marked.parse(text || "", { breaks: true, gfm: true }));

    return (
        <div
            className={`finnie-markdown ${className}`}
            dangerouslySetInnerHTML={{ __html: html }}
        />
    );
}
