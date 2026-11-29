const officeParser = require("officeparser");

const TYPES = new Map([
  [".pdf", "application/pdf"],
  [".docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
  [".pptx", "application/vnd.openxmlformats-officedocument.presentationml.presentation"],
  [".txt", "text/plain"],
]);
const MAX_BYTES = 8 * 1024 * 1024;

function detectType(buffer, extension) {
  const head = buffer.subarray(0, 8);
  if (extension === ".pdf" && head.subarray(0, 5).toString() === "%PDF-") return true;
  if (extension === ".txt") return !head.includes(0);
  if ([".docx", ".pptx"].includes(extension) && buffer.length >= 4 && head.readUInt32LE(0) === 0x04034b50) return true;
  return false;
}

async function extractDocument(file) {
  const filename = String(file.originalname || "").replace(/[\\/\x00-\x1f]/g, "_").trim();
  const extension = filename.slice(filename.lastIndexOf(".")).toLowerCase();
  const mimeType = TYPES.get(extension);
  if (!mimeType) throw Object.assign(new Error("Choose a PDF, DOCX, PPTX, or TXT file."), { statusCode: 400 });
  if (!file.buffer?.length || file.buffer.length > MAX_BYTES) throw Object.assign(new Error("Files must be between 1 byte and 8 MB."), { statusCode: 400 });
  if (!detectType(file.buffer, extension)) throw Object.assign(new Error("The file contents do not match its file type."), { statusCode: 400 });
  let text;
  try {
    if (extension === ".txt") text = new TextDecoder("utf-8", { fatal: true }).decode(file.buffer);
    else {
      const ast = await officeParser.parseOffice(file.buffer, { fileType: extension.slice(1) });
      text = (await ast.to("text")).value;
    }
  } catch {
    throw Object.assign(new Error("This document could not be read. Check that it is not corrupt or password protected."), { statusCode: 400 });
  }
  text = String(text || "").replace(/\u0000/g, "").trim();
  if (!text) throw Object.assign(new Error("No readable text was found in this document."), { statusCode: 400 });
  if (text.length > 750000) throw Object.assign(new Error("Extracted text exceeds the 750,000 character note limit."), { statusCode: 400 });
  return { filename, mimeType, text };
}

module.exports = { extractDocument, MAX_BYTES };
