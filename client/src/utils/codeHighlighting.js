import hljs from "highlight.js/lib/core";
import bash from "highlight.js/lib/languages/bash";
import c from "highlight.js/lib/languages/c";
import cpp from "highlight.js/lib/languages/cpp";
import csharp from "highlight.js/lib/languages/csharp";
import css from "highlight.js/lib/languages/css";
import go from "highlight.js/lib/languages/go";
import java from "highlight.js/lib/languages/java";
import javascript from "highlight.js/lib/languages/javascript";
import json from "highlight.js/lib/languages/json";
import kotlin from "highlight.js/lib/languages/kotlin";
import markdown from "highlight.js/lib/languages/markdown";
import python from "highlight.js/lib/languages/python";
import ruby from "highlight.js/lib/languages/ruby";
import rust from "highlight.js/lib/languages/rust";
import sql from "highlight.js/lib/languages/sql";
import swift from "highlight.js/lib/languages/swift";
import typescript from "highlight.js/lib/languages/typescript";
import xml from "highlight.js/lib/languages/xml";
import yaml from "highlight.js/lib/languages/yaml";

const languages = {
    bash,
    c,
    cpp,
    csharp,
    css,
    go,
    java,
    javascript,
    json,
    kotlin,
    markdown,
    python,
    ruby,
    rust,
    sql,
    swift,
    typescript,
    xml,
    yaml,
};

Object.entries(languages).forEach(([name, language]) => hljs.registerLanguage(name, language));

const aliases = {
    "c++": "cpp",
    "c#": "csharp",
    cs: "csharp",
    html: "xml",
    js: "javascript",
    jsx: "javascript",
    py: "python",
    python3: "python",
    sh: "bash",
    shell: "bash",
    plain: "",
    plaintext: "",
    text: "",
    ts: "typescript",
    txt: "",
    tsx: "typescript",
    yml: "yaml",
    zsh: "bash",
};
const languageNames = Object.keys(languages);
const languageClassPattern = /(?:language|lang)-([a-z0-9#+.-]+)/i;
const inferCommonLanguage = (source) => {
    if (/\b(?:const|let|var)\s+[A-Za-z_$][\w$]*\s*=|\bconsole\.(?:log|warn|error)\s*\(|=>|\bfunction\s+\w+\s*\(/.test(source)) {
        return "javascript";
    }
    if (/^\s*(?:def|class)\s+\w+.*:|^\s*(?:from\s+\w+\s+import|import\s+\w+)|\bself\.\w+/m.test(source)) {
        return "python";
    }
    return "";
};
const escapeHtml = (value) => String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

export function highlightCode(source, language = "") {
    const code = String(source ?? "");
    const requested = String(language || "").trim().split(/\s+/, 1)[0].toLowerCase();
    if (["plain", "plaintext", "text", "txt"].includes(requested)) return null;
    const normalized = aliases[requested] || requested;
    if (hljs.getLanguage(normalized)) {
        const result = hljs.highlight(code, { language: normalized, ignoreIllegals: true });
        return { html: result.value, language: normalized };
    }

    const inferredLanguage = inferCommonLanguage(code);
    if (inferredLanguage) {
        const result = hljs.highlight(code, { language: inferredLanguage, ignoreIllegals: true });
        return { html: result.value, language: inferredLanguage };
    }

    const result = hljs.highlightAuto(code, languageNames);
    if (!result.language || result.relevance < 4) return null;
    return { html: result.value, language: result.language };
}

export function renderHighlightedCode(source, language = "") {
    const result = highlightCode(source, language);
    if (!result) return `<pre><code>${escapeHtml(source)}</code></pre>`;
    return `<pre><code class="hljs language-${result.language}">${result.html}</code></pre>`;
}

export function highlightEditorCodeBlocks(root) {
    root.querySelectorAll("pre").forEach((pre) => {
        let code = pre.querySelector(":scope > code") || pre.querySelector("code");
        if (!code) {
            code = document.createElement("code");
            while (pre.firstChild) code.append(pre.firstChild);
            pre.append(code);
        }

        const classNames = `${pre.className} ${code.className}`;
        const language = classNames.match(languageClassPattern)?.[1] || "";
        const source = code.textContent || "";
        const highlighted = highlightCode(source, language);
        if (!highlighted) {
            code.textContent = source;
            code.classList.remove("hljs");
            return;
        }
        code.innerHTML = highlighted.html;
        code.classList.add("hljs");
    });
}
