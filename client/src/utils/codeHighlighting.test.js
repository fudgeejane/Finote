import assert from "node:assert/strict";
import { test } from "node:test";
import { highlightCode, renderHighlightedCode } from "./codeHighlighting.js";

test("auto-detects and colors short code snippets used in note code blocks", () => {
    const result = highlightCode("const x = 1;");

    assert.equal(result.language, "javascript");
    assert.match(result.html, /hljs-keyword/);
    assert.match(result.html, /hljs-number/);
});

test("uses the same highlighted tokens for explicit-language and detected code", () => {
    const source = "const answer = 42;";
    const detected = highlightCode(source);
    const explicit = highlightCode(source, "js");
    const markdownCodeBlock = renderHighlightedCode(source, "js");

    assert.equal(detected.html, explicit.html);
    assert.ok(markdownCodeBlock.includes(explicit.html));
    assert.match(markdownCodeBlock, /class="hljs language-javascript"/);
});
