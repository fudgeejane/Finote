const { spawn } = require("node:child_process");
const { promises: fs } = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { Worker } = require("node:worker_threads");
const sanitizeHtml = require("sanitize-html");

const MAX_BYTES = 8 * 1024 * 1024;
const MAX_CONTENT_LENGTH = 750000;
const MAX_EMBEDDED_IMAGE_BYTES = 192 * 1024;
const MAX_CONCURRENT_DOCUMENT_PARSERS = 2;
const WORKER_TIMEOUT_MS = 25000;
const LEGACY_CONVERTER_TIMEOUT_MS = 15000;
const OFFICE_COMPOUND_FILE_SIGNATURE = "d0cf11e0a1b11ae1";
const GENERIC_MIME_TYPE = "application/octet-stream";
let activeDocumentParsers = 0;

const TYPES = new Map([
  [".pdf", {
    mimeType: "application/pdf",
    acceptedMimeTypes: ["application/pdf", "application/x-pdf"],
    parserType: "pdf",
  }],
  [".doc", {
    mimeType: "application/msword",
    acceptedMimeTypes: ["application/msword"],
    parserType: "docx",
    legacyType: "docx",
  }],
  [".docx", {
    mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    acceptedMimeTypes: ["application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
    parserType: "docx",
  }],
  [".ppt", {
    mimeType: "application/vnd.ms-powerpoint",
    acceptedMimeTypes: ["application/vnd.ms-powerpoint"],
    parserType: "pptx",
    legacyType: "pptx",
  }],
  [".pptx", {
    mimeType: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    acceptedMimeTypes: ["application/vnd.openxmlformats-officedocument.presentationml.presentation"],
    parserType: "pptx",
  }],
  [".txt", {
    mimeType: "text/plain",
    acceptedMimeTypes: ["text/plain"],
    parserType: "txt",
  }],
]);

const WARNING_MESSAGES = {
  ANNOTATION_EXTRACTION_FAILED: "Some document links or annotations could not be preserved.",
  ALT_CHUNK_NOT_READ: "Some embedded document content could not be read.",
  ATTACHMENT_EXTRACTION_FAILED: "Some embedded images or attachments could not be extracted.",
  CHART_DATA_EXTRACTION_FAILED: "Some charts could not be converted into editable content.",
  CONTENT_PART_NOT_READ: "Some document content could not be read.",
  CONTENT_NOT_REPRESENTABLE: "Some document features could not be represented in an editable note.",
  DEPENDENCY_LOAD_FAILED: "A document feature could not be loaded by the converter.",
  FILE_TYPE_DETECTION_FAILED: "The document format could not be identified reliably.",
  IMAGE_EXTRACTION_FAILED: "Some embedded images could not be extracted.",
  IMAGE_NOT_INLINED: "Some images were omitted because they exceeded the safe inline-image size limit.",
  IMAGE_PROCESSING_FAILED: "Some embedded images could not be processed.",
  PDF_FONT_UNMAPPED: "Some PDF text may be inaccurate because its font encoding could not be mapped.",
  PDF_NO_TEXT_EXTRACTED: "The PDF contains little or no selectable text; scanned PDFs require OCR.",
  PDF_OUTLINE_TRUNCATED: "Some PDF bookmarks or outline entries were omitted.",
  PDF_STRUCT_TREE_UNRELIABLE: "The PDF structure was incomplete; reading order was recovered heuristically.",
  PDF_TEXT_ENCODING_SUSPECT: "Some PDF text may be inaccurate because of font encoding.",
  PAGE_LOAD_FAILED: "Some PDF pages could not be converted.",
  PDF_ASSET_UNAVAILABLE: "Some PDF fonts or images could not be decoded.",
  PDF_CONTENT_LIMIT_EXCEEDED: "The PDF reached a safe processing limit; some content may be missing.",
  PDF_SEPARATE_PROCESS_UNAVAILABLE: "The PDF parser could not start its isolated processing process.",
  REPEATED_CONTENT_LIMIT_EXCEEDED: "Some repeated document content was omitted due to safe processing limits.",
  TABLE_CELL_LIMIT_EXCEEDED: "Some table cells were omitted due to safe processing limits.",
  TABLE_GRID_LIMIT_EXCEEDED: "Some empty table cells were omitted due to safe processing limits.",
  OCR_FAILED: "OCR was unavailable for one or more scanned images.",
};

function validationError(message) {
  return Object.assign(new Error(message), { statusCode: 400 });
}

function normalizeFilename(originalname) {
  const basename = String(originalname || "").split(/[\\/]/).pop() || "";
  return basename.replace(/[\x00-\x1f\x7f]/g, "_").trim();
}

function hasExpectedSignature(buffer, extension) {
  const head = buffer.subarray(0, 8);
  if (extension === ".pdf") return buffer.subarray(0, 5).toString() === "%PDF-";
  if (extension === ".txt") return !buffer.includes(0);
  if (extension === ".docx" || extension === ".pptx") {
    return head.length >= 4 && head.readUInt32LE(0) === 0x04034b50;
  }
  if (extension === ".doc" || extension === ".ppt") {
    return head.toString("hex") === OFFICE_COMPOUND_FILE_SIGNATURE;
  }
  return false;
}

function validateUpload(file) {
  const filename = normalizeFilename(file?.originalname);
  const extension = path.extname(filename).toLowerCase();
  const type = TYPES.get(extension);
  if (!type) {
    throw validationError("Choose a PDF, Word, PowerPoint, or TXT file.");
  }
  if (!Buffer.isBuffer(file.buffer) || file.buffer.length === 0 || file.buffer.length > MAX_BYTES) {
    throw validationError("Files must be between 1 byte and 8 MB.");
  }

  const uploadedMimeType = String(file.mimetype || "").toLowerCase().split(";")[0].trim();
  if (
    uploadedMimeType !== GENERIC_MIME_TYPE &&
    !type.acceptedMimeTypes.includes(uploadedMimeType)
  ) {
    throw validationError("The file extension and MIME type do not match.");
  }
  if (!hasExpectedSignature(file.buffer, extension)) {
    throw validationError("The file contents do not match its file type.");
  }
  return {
    filename,
    extension,
    type,
    mimeType: uploadedMimeType || type.mimeType,
  };
}

function escapeHtml(text) {
  return text.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#39;",
  })[character]);
}

function plainTextToHtml(text) {
  return text
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => (line ? `<p>${escapeHtml(line)}</p>` : "<p><br></p>"))
    .join("");
}

function toWarningList(codes, extraWarnings = []) {
  const warnings = new Map();
  for (const code of codes) {
    const message = WARNING_MESSAGES[code];
    if (message) warnings.set(code, { code, message });
  }
  for (const warning of extraWarnings) {
    warnings.set(warning.code, warning);
  }
  return [...warnings.values()].slice(0, 12);
}

function sanitizeDocumentHtml(html) {
  let inlinedImageBytes = 0;
  let omittedImage = false;
  let omittedEquation = false;
  const imageDataPattern = /^data:image\/(png|jpeg|gif|webp);base64,([A-Za-z0-9+/]+={0,2})$/i;
  const stripTableColors = (tagName, attributes) => {
    const { style, ...otherAttributes } = attributes;
    const cleanStyle = style
      ?.split(";")
      .filter((declaration) => !/^\s*(?:background-color|color)\s*:/i.test(declaration))
      .join(";");
    return {
      tagName,
      attribs: { ...otherAttributes, ...(cleanStyle ? { style: cleanStyle } : {}) },
    };
  };
  const allowedStyles = {
    "*": {
      "background-color": [/^#[\da-f]{3,8}$/i, /^rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)$/i],
      color: [/^#[\da-f]{3,8}$/i, /^rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)$/i],
      "font-style": [/^(italic|normal)$/i],
      "font-weight": [/^(bold|[1-9]00)$/i],
      "list-style-type": [/^(disc|circle|square|decimal|lower-alpha|upper-alpha|lower-roman|upper-roman)$/i],
      "text-align": [/^(left|right|center|justify)$/i],
      "text-decoration": [/^(underline|line-through)(\s+(underline|line-through))*$/i],
      "vertical-align": [/^(baseline|sub|super|middle|top|bottom)$/i],
      width: [/^\d+(\.\d+)?(px|pt|%)$/i],
      height: [/^\d+(\.\d+)?(px|pt|%)$/i],
    },
  };

  const clean = sanitizeHtml(String(html || ""), {
    allowedTags: [
      "a", "b", "blockquote", "br", "caption", "code", "del", "div", "em",
      "figcaption", "figure", "h1", "h2", "h3", "hr", "i", "img", "li",
      "ol", "p", "pre", "s", "section", "span", "strike", "strong", "sub",
      "sup", "table", "tbody", "td", "tfoot", "th", "thead", "tr", "u", "ul",
    ],
    allowedAttributes: {
      "*": ["style"],
      a: ["href", "title"],
      div: ["class", "data-footnote-id", "data-note-equation", "data-latex", "data-display-mode", "contenteditable", "aria-label"],
      img: ["src", "alt", "width", "height"],
      ol: ["start", "type"],
      section: ["class", "data-slide-num", "data-page-num"],
      span: ["class", "data-note-equation", "data-latex", "data-display-mode", "contenteditable", "aria-label"],
      td: ["colspan", "rowspan"],
      th: ["colspan", "rowspan", "scope"],
    },
    allowedStyles,
    allowedSchemes: ["http", "https", "mailto", "tel"],
    allowedSchemesAppliedToAttributes: ["href"],
    allowedSchemesByTag: { img: ["data"] },
    allowProtocolRelative: false,
    disallowedTagsMode: "discard",
    transformTags: {
      a: (_tagName, attributes) => ({
        tagName: "a",
        attribs: { ...(attributes.href ? { href: attributes.href } : {}), ...(attributes.title ? { title: attributes.title } : {}) },
      }),
      table: stripTableColors,
      thead: stripTableColors,
      tbody: stripTableColors,
      tfoot: stripTableColors,
      tr: stripTableColors,
      td: stripTableColors,
      th: stripTableColors,
      div: (_tagName, attributes) => {
        const latex = attributes["data-math"];
        if (typeof latex === "string" && latex.length > 2000) omittedEquation = true;
        if (typeof latex === "string" && latex.length <= 2000) {
          return {
            tagName: "div",
            attribs: {
              class: "note-equation",
              "data-note-equation": "true",
              "data-latex": latex,
              "data-display-mode": "block",
              contenteditable: "false",
              "aria-label": `Equation: ${latex}`,
            },
          };
        }
        return {
          tagName: "div",
          attribs: {
            ...(attributes["data-footnote-id"] ? { "data-footnote-id": attributes["data-footnote-id"] } : {}),
            ...(attributes.style ? { style: attributes.style } : {}),
          },
        };
      },
      img: (_tagName, attributes) => {
        const match = imageDataPattern.exec(attributes.src || "");
        if (!match) {
          if (attributes.src) omittedImage = true;
          return { tagName: "img", attribs: attributes.alt ? { alt: attributes.alt } : {} };
        }
        const bytes = Math.floor((match[2].length * 3) / 4) - (match[2].endsWith("==") ? 2 : match[2].endsWith("=") ? 1 : 0);
        if (inlinedImageBytes + bytes > MAX_EMBEDDED_IMAGE_BYTES) {
          omittedImage = true;
          return { tagName: "img", attribs: attributes.alt ? { alt: attributes.alt } : {} };
        }
        inlinedImageBytes += bytes;
        return {
          tagName: "img",
          attribs: {
            src: attributes.src,
            ...(attributes.alt ? { alt: attributes.alt } : {}),
            ...(attributes.width ? { width: attributes.width } : {}),
            ...(attributes.height ? { height: attributes.height } : {}),
            ...(attributes.style ? { style: attributes.style } : {}),
          },
        };
      },
      section: (_tagName, attributes) => {
        if (attributes["data-slide-num"]) {
          return {
            tagName: "section",
            attribs: {
              class: "imported-slide",
              ...( /^\d+$/.test(attributes["data-slide-num"]) ? { "data-slide-num": attributes["data-slide-num"] } : {}),
            },
          };
        }
        if (attributes["data-page-num"]) {
          return {
            tagName: "section",
            attribs: {
              class: "imported-page",
              ...( /^\d+$/.test(attributes["data-page-num"]) ? { "data-page-num": attributes["data-page-num"] } : {}),
            },
          };
        }
        return { tagName: "section", attribs: {} };
      },
      span: (_tagName, attributes) => {
        const latex = attributes["data-math"];
        if (typeof latex === "string" && latex.length > 2000) omittedEquation = true;
        if (typeof latex === "string" && latex.length <= 2000) {
          return {
            tagName: "span",
            attribs: {
              class: "note-equation",
              "data-note-equation": "true",
              "data-latex": latex,
              "data-display-mode": "inline",
              contenteditable: "false",
              "aria-label": `Equation: ${latex}`,
            },
          };
        }
        return { tagName: "span", attribs: attributes.style ? { style: attributes.style } : {} };
      },
    },
  });

  return {
    html: clean,
    warnings: [
      ...(omittedImage ? [{
        code: "IMAGES_OMITTED",
        message: "Some images were omitted because they were unsupported or exceeded the safe inline-image limit.",
      }] : []),
      ...(omittedEquation ? [{
        code: "EQUATIONS_OMITTED",
        message: "Some equations exceeded the editor's 2,000-character limit and were kept as plain text.",
      }] : []),
    ],
  };
}

function parserErrorMessage(code, extension) {
  if (code === "PASSWORD_REQUIRED" || code === "PASSWORD_INCORRECT" || code === "DOCUMENT_DECRYPTION_FAILED") {
    return "This document is password-protected or could not be decrypted.";
  }
  if (code === "BUFFER_TYPE_MISMATCH") {
    return "The file contents do not match its file extension.";
  }
  if (
    code === "ZIP_SIZE_LIMIT_EXCEEDED" ||
    code === "ZIP_ENTRY_COUNT_LIMIT_EXCEEDED" ||
    code === "XML_ELEMENT_LIMIT_EXCEEDED" ||
    code === "MAX_NESTING_DEPTH_EXCEEDED" ||
    code === "OUTPUT_TOO_LARGE"
  ) {
    return "This document exceeds the safe processing limits.";
  }
  if (code === "PDF_CONTENT_LIMIT_EXCEEDED" || code === "PDF_PROCESS_FAILED") {
    return "The PDF exceeded a safe processing limit and could not be fully converted.";
  }
  if (code === "REMOTE_ASSET_BLOCKED") {
    return "This PDF needs an external parser resource that Finote does not download.";
  }
  if (code === "OPERATION_ABORTED") {
    return "Document conversion took too long. Try a smaller or simpler file.";
  }
  if (extension === ".pdf") {
    return "This PDF could not be read. Check that it is not corrupt or password-protected.";
  }
  return "This document could not be read. Check that it is not corrupt or password-protected.";
}

function parseInWorker(buffer, parserType) {
  return new Promise((resolve, reject) => {
    const bytes = Uint8Array.from(buffer);
    const worker = new Worker(require.resolve("./DocumentImportWorker.js"), {
      workerData: { bytes, parserType },
      transferList: [bytes.buffer],
      resourceLimits: {
        maxOldGenerationSizeMb: 256,
        maxYoungGenerationSizeMb: 32,
        stackSizeMb: 8,
      },
    });
    let settled = false;
    const timer = setTimeout(() => {
      worker.terminate();
      finish(reject, Object.assign(new Error("Document conversion timed out."), { code: "OPERATION_ABORTED" }));
    }, WORKER_TIMEOUT_MS);
    const finish = (callback, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      callback(value);
    };

    worker.once("message", (result) => {
      if (!result?.ok) {
        finish(reject, Object.assign(new Error("Document conversion failed."), { code: result?.code }));
        return;
      }
      finish(resolve, result);
    });
    worker.once("error", () => {
      finish(reject, Object.assign(new Error("Document conversion failed."), { code: "PARSER_WORKER_FAILED" }));
    });
    worker.once("exit", (code) => {
      if (code !== 0) {
        finish(reject, Object.assign(new Error("Document conversion failed."), { code: "PARSER_WORKER_FAILED" }));
      } else if (!settled) {
        finish(reject, Object.assign(new Error("Document conversion failed."), { code: "PARSER_WORKER_FAILED" }));
      }
    });
  });
}

async function convertLegacyDocument(file, extension, parserType) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "finote-document-import-"));
  let operationError;
  try {
    const sourcePath = path.join(directory, `source${extension}`);
    const outputDirectory = path.join(directory, "output");
    const profileDirectory = path.join(directory, "profile");
    const profileUserDirectory = path.join(profileDirectory, "user");
    await fs.mkdir(outputDirectory);
    await fs.mkdir(profileUserDirectory, { recursive: true });
    await fs.writeFile(sourcePath, file.buffer, { flag: "wx" });
    await fs.writeFile(
      path.join(profileUserDirectory, "registrymodifications.xcu"),
      `<?xml version="1.0" encoding="UTF-8"?>
<oor:items xmlns:oor="http://openoffice.org/2001/registry" xmlns:xs="http://www.w3.org/2001/XMLSchema">
  <item oor:path="/org.openoffice.Office.Security/Scripting">
    <prop oor:name="MacroSecurityLevel" oor:op="fuse"><value>3</value></prop>
  </item>
  <item oor:path="/org.openoffice.Office.Common/Load/Document">
    <prop oor:name="UpdateLinks" oor:op="fuse"><value>false</value></prop>
  </item>
</oor:items>`,
      { flag: "wx" }
    );

    const executable = process.env.LIBREOFFICE_PATH || (process.platform === "win32" ? "soffice.exe" : "soffice");
    const outputExtension = parserType;
    const outputPath = path.join(outputDirectory, `source.${outputExtension}`);
    const profileUrl = pathToFileURL(profileDirectory).href;
    await new Promise((resolve, reject) => {
      const child = spawn(executable, [
        "--headless",
        "--nologo",
        "--nodefault",
        "--norestore",
        "--nolockcheck",
        `-env:UserInstallation=${profileUrl}`,
        "--convert-to",
        outputExtension,
        "--outdir",
        outputDirectory,
        sourcePath,
      ], { cwd: directory, windowsHide: true, stdio: ["ignore", "ignore", "ignore"] });
      let timeout;
      let settled = false;
      const finish = (callback, value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        callback(value);
      };
      timeout = setTimeout(() => {
        child.kill();
        finish(reject, Object.assign(new Error("Legacy document conversion timed out."), { code: "OPERATION_ABORTED" }));
      }, LEGACY_CONVERTER_TIMEOUT_MS);
      child.once("error", (error) => {
        finish(reject, Object.assign(new Error("Legacy document converter is unavailable."), { code: error.code || "LIBREOFFICE_UNAVAILABLE" }));
      });
      child.once("close", (code) => {
        if (code === 0) finish(resolve);
        else finish(reject, Object.assign(new Error("Legacy document conversion failed."), { code: "LEGACY_CONVERSION_FAILED" }));
      });
    });

    const output = await fs.readFile(outputPath).catch(() => null);
    if (!output?.length || output.length > MAX_BYTES) {
      throw Object.assign(new Error("Legacy document conversion produced no usable output."), { code: "LEGACY_CONVERSION_FAILED" });
    }
    return output;
  } catch (error) {
    operationError = error;
    if (error.code === "ENOENT") {
      throw validationError("Legacy DOC/PPT files require LibreOffice. Save the file as DOCX/PPTX and try again.");
    }
    if (error.code === "OPERATION_ABORTED") {
      throw validationError("Legacy document conversion timed out. Save the file as DOCX/PPTX and try again.");
    }
    if (error.statusCode === 400) throw error;
    throw validationError("This legacy document could not be converted. Save it as DOCX/PPTX and try again.");
  } finally {
    try {
      await fs.rm(directory, { recursive: true, force: true });
    } catch (cleanupError) {
      if (!operationError) throw cleanupError;
      console.error("[document import] temporary-file cleanup failed:", cleanupError.code || "unknown");
    }
  }
}

function readableTextFromHtml(html) {
  return sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} }).replace(/\s+/g, " ").trim();
}

function withParserSlot(operation) {
  if (activeDocumentParsers >= MAX_CONCURRENT_DOCUMENT_PARSERS) {
    throw Object.assign(new Error("Document imports are busy. Try again shortly."), { statusCode: 429 });
  }
  activeDocumentParsers += 1;
  return Promise.resolve()
    .then(operation)
    .finally(() => {
      activeDocumentParsers -= 1;
    });
}

async function extractDocument(file) {
  const { filename, extension, type, mimeType } = validateUpload(file);
  if (extension === ".txt") {
    let text;
    try {
      text = new TextDecoder("utf-8", { fatal: true }).decode(file.buffer).replace(/\u0000/g, "").trim();
    } catch {
      throw validationError("This TXT file is not valid UTF-8 text.");
    }
    if (!text) throw validationError("No readable content was found in this document.");
    const html = plainTextToHtml(text);
    if (html.length > MAX_CONTENT_LENGTH) {
      throw validationError("Imported content exceeds the 750,000 character note limit.");
    }
    return { filename, mimeType, html, text, warnings: [], documentMetadata: {} };
  }

  return withParserSlot(async () => {
    let sourceBuffer = file.buffer;
    if (type.legacyType) {
      sourceBuffer = await convertLegacyDocument(file, extension, type.legacyType);
    }

    let parsed;
    try {
      parsed = await parseInWorker(sourceBuffer, type.parserType);
    } catch (error) {
      if (error.statusCode === 400) throw error;
      throw validationError(parserErrorMessage(error.code, extension));
    }

    const sanitized = sanitizeDocumentHtml(parsed.html);
    const html = sanitized.html.trim();
    if (html.length > MAX_CONTENT_LENGTH) {
      throw validationError("Imported content exceeds the 750,000 character note limit.");
    }
    const hasText = Boolean(readableTextFromHtml(html));
    const hasImage = /<img\b[^>]*\bsrc=/i.test(html);
    if (!hasText && !hasImage) {
      if (extension === ".pdf" && !parsed.text?.trim()) {
        throw validationError("No selectable text was found in this PDF. Scanned PDFs require OCR, which is not enabled for imports.");
      }
      throw validationError("No readable content was found in this document.");
    }
    if (extension === ".pdf" && !parsed.text?.trim()) {
      throw validationError("No selectable text was found in this PDF. Scanned PDFs require OCR, which is not enabled for imports.");
    }

    const warningCodes = [...(parsed.warningCodes || [])];
    const parserReportedImageIssue = warningCodes.some((code) => code.startsWith("IMAGE") || code === "ATTACHMENT_EXTRACTION_FAILED");
    if (sanitized.warnings.some((warning) => warning.code === "IMAGES_OMITTED") && !parserReportedImageIssue) {
      warningCodes.push("IMAGES_OMITTED");
    }
    return {
      filename,
      mimeType,
      html,
      text: "",
      warnings: toWarningList(warningCodes, sanitized.warnings),
      documentMetadata: parsed.documentMetadata || {},
    };
  });
}

module.exports = {
  extractDocument,
  MAX_BYTES,
  MAX_CONTENT_LENGTH,
  sanitizeDocumentHtml,
  validateUpload,
};
