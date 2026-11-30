const { parentPort, workerData } = require("node:worker_threads");
const officeParser = require("officeparser");

const MAX_GENERATED_HTML_LENGTH = 2 * 1024 * 1024;
const LIMITS = {
  maxUncompressedBytes: 16 * 1024 * 1024,
  maxZipEntries: 1200,
  maxTableCells: 20000,
  maxXmlElements: 200000,
  maxRepeatedContent: 4 * 1024 * 1024,
  maxRawContentLength: 0,
};

function metadataString(value, maxLength) {
  if (typeof value !== "string") return undefined;
  const cleaned = value.replace(/[\x00-\x1f\x7f]/g, " ").trim();
  return cleaned ? cleaned.slice(0, maxLength) : undefined;
}

function metadataDate(value) {
  if (!value) return undefined;
  const parsed = value instanceof Date ? value : new Date(value);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed.toISOString();
}

async function convert() {
  const warnings = [];
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    const ast = await officeParser.parseOffice(Buffer.from(workerData.bytes), {
      abortSignal: controller.signal,
      allowRemoteAssets: false,
      extractAttachments: true,
      ignoreComments: true,
      includeRawContent: false,
      ocr: false,
      decompressionLimits: LIMITS,
      pdfParserConfig: {
        detectColumns: true,
        maxAnnotations: 2000,
        maxImagePixels: 16000000,
        maxOperators: 50000,
        maxTextItems: 12000,
        maxTimeMs: 3000,
        processMemoryMb: 256,
        separateProcess: true,
        useTags: true,
      },
      onWarning: (issue) => {
        if (issue?.code) warnings.push(issue.code);
      },
    });

    if (ast.type !== workerData.parserType) {
      throw Object.assign(new Error("File type mismatch."), { code: "BUFFER_TYPE_MISMATCH" });
    }

    const [htmlResult, textResult] = await Promise.all([
      ast.to("html", {
        generateIds: false,
        includeCharts: false,
        includeFormatting: true,
        maxInlineImageBytes: 64 * 1024,
        renderMetadata: false,
        htmlConfig: {
          chartJsSrc: "",
          footnoteBackLinks: false,
          sourceAttributes: true,
          standalone: false,
        },
      }),
      ast.to("text", {
        includeImages: false,
        textConfig: { preserveLayout: false, renderNotes: false },
      }),
    ]);

    const html = String(htmlResult.value || "");
    if (html.length > MAX_GENERATED_HTML_LENGTH) {
      throw Object.assign(new Error("Generated output exceeded the limit."), { code: "OUTPUT_TOO_LARGE" });
    }
    for (const issue of [...(ast.warnings || []), ...(htmlResult.messages || []), ...(textResult.messages || [])]) {
      if (issue?.code) warnings.push(issue.code);
    }

    const metadata = ast.metadata || {};
    return {
      ok: true,
      html,
      text: String(textResult.value || ""),
      warningCodes: [...new Set(warnings)],
      documentMetadata: {
        ...(metadataString(metadata.title, 255) ? { title: metadataString(metadata.title, 255) } : {}),
        ...(metadataString(metadata.author, 120) ? { author: metadataString(metadata.author, 120) } : {}),
        ...(metadataString(metadata.lastModifiedBy, 120) ? { lastModifiedBy: metadataString(metadata.lastModifiedBy, 120) } : {}),
        ...(metadataString(metadata.subject, 255) ? { subject: metadataString(metadata.subject, 255) } : {}),
        ...(metadataString(metadata.description, 1000) ? { description: metadataString(metadata.description, 1000) } : {}),
        ...(metadataDate(metadata.created) ? { created: metadataDate(metadata.created) } : {}),
        ...(metadataDate(metadata.modified) ? { modified: metadataDate(metadata.modified) } : {}),
        ...(Number.isSafeInteger(metadata.pages) && metadata.pages > 0 ? { pages: metadata.pages } : {}),
        ...(metadataString(metadata.language, 35) ? { language: metadataString(metadata.language, 35) } : {}),
        ...(metadataString(metadata.keywords, 1000) ? { keywords: metadataString(metadata.keywords, 1000) } : {}),
      },
    };
  } finally {
    clearTimeout(timeout);
  }
}

convert()
  .then((result) => parentPort.postMessage(result))
  .catch((error) => {
    parentPort.postMessage({
      ok: false,
      code: error.officeIssue?.code || error.issue?.code || error.code || "DOCUMENT_PARSE_FAILED",
    });
  })
  .finally(() => parentPort.close());
