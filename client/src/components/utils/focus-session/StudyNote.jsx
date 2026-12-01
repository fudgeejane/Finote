import { useEffect, useRef } from "react";
import DOMPurify from "dompurify";
import Styling from "../../theme/Styling";
import { useDarkMode } from "../../theme/DarkModeContext";
import { renderNoteEquations } from "../notes/noteEquationUtils";

export default function StudyNote({ note }) {
    const styles = Styling();
    const { darkMode } = useDarkMode();
    const articleRef = useRef(null);

    useEffect(() => {
        if (articleRef.current) renderNoteEquations(articleRef.current);
    }, [note.content]);

    const safeHtml = DOMPurify.sanitize(note.content || "", {
        ALLOWED_TAGS: ["h1", "h2", "h3", "h4", "p", "br", "strong", "b", "em", "i", "u", "s", "ol", "ul", "li", "blockquote", "pre", "code", "a", "img", "video", "source", "figure", "figcaption", "div", "span", "section", "article", "hr", "table", "caption", "colgroup", "col", "thead", "tbody", "tfoot", "tr", "th", "td"],
        ALLOWED_ATTR: ["href", "src", "srcset", "alt", "title", "target", "rel", "width", "height", "style", "class", "scope", "colspan", "rowspan", "data-note-equation", "data-latex", "data-display-mode", "data-note-text-color", "contenteditable"],
        ALLOW_DATA_ATTR: true,
    });

    return (
        <article className={`relative py-6 first:pt-2 ${styles.primaryText}`}>
            <header className="mb-3 flex items-start justify-between gap-3">
                <div>
                    <h3 className="text-3xl font-serif font-semibold">
                        {note.title || "Untitled note"}
                    </h3>
                   
                </div>
              
            </header>
            <div 
                ref={articleRef} 
                className={`note-editor ${darkMode ? "note-editor-dark" : "note-editor-light"} min-w-0 max-w-none 
                flex-1 bg-transparent text-base leading-[1.7] text-[var(--text-body)] outline-none [&_h1]:mb-5 
                [&_h1]:text-[30px] [&_h1]:font-bold [&_h1]:leading-tight 
                [&_h1]:text-[var(--text)] [&_h1]:[font-family:Fraunces,serif] 
                [&_h2]:mb-3 [&_h2]:mt-7 [&_h2]:text-[22px] [&_h2]:font-semibold [&_h2]:text-[var(--text)] 
                [&_h2]:[font-family:Fraunces,serif] [&_h3]:mt-5 [&_h3]:text-lg [&_h3]:font-semibold 
                [&_h3]:text-[var(--text)] [&_h3]:[font-family:Fraunces,serif] [&_p]:leading-[1.7] 
                [&_li]:leading-[1.8] [&_ul]:pl-6 [&_ol]:pl-6 [&_li]:my-1 [&_table]:w-full [&_td]:border 
                [&_td]:border-[var(--border)] [&_th]:border [&_th]:border-[var(--border)] 
                [&_th]:bg-[var(--surface-2)]`} dangerouslySetInnerHTML={{ __html: safeHtml }} 
            />
        </article>
    );
}
