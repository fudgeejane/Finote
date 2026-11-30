const assert = require("node:assert/strict");
const os = require("node:os");
const path = require("node:path");
const { test } = require("node:test");
const { strToU8, zipSync } = require("fflate");
const officeParser = require("officeparser");
const {
  extractDocument,
  MAX_BYTES,
  sanitizeDocumentHtml,
  validateUpload,
} = require("../services/DocumentTextExtractor");

async function officeDocument(type, html) {
  const source = await officeParser.parseOffice(Buffer.from(html), {
    allowRemoteAssets: false,
    fileType: "html",
  });
  const generated = await source.to(type);
  return Buffer.from(generated.value);
}

function pdfDocument({ imageOnly = false, contentText } = {}) {
  const content = Buffer.from(
    contentText ||
      (imageOnly
        ? "q 200 0 0 200 72 500 cm /Im0 Do Q"
        : "BT /F1 18 Tf 72 720 Td (Readable PDF text) Tj ET")
  );
  const image = Buffer.from([255, 0, 0]);
  const objects = [
    Buffer.from("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n"),
    Buffer.from("2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n"),
    Buffer.from("3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> /XObject << /Im0 6 0 R >> >> /Contents 5 0 R >>\nendobj\n"),
    Buffer.from("4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n"),
    Buffer.concat([
      Buffer.from(`5 0 obj\n<< /Length ${content.length} >>\nstream\n`),
      content,
      Buffer.from("\nendstream\nendobj\n"),
    ]),
    Buffer.concat([
      Buffer.from(`6 0 obj\n<< /Type /XObject /Subtype /Image /Width 1 /Height 1 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Length ${image.length} >>\nstream\n`),
      image,
      Buffer.from("\nendstream\nendobj\n"),
    ]),
  ];
  const parts = [Buffer.from("%PDF-1.4\n")];
  const offsets = [0];
  let length = parts[0].length;
  for (const object of objects) {
    offsets.push(length);
    parts.push(object);
    length += object.length;
  }
  const xrefOffset = length;
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let index = 1; index < offsets.length; index += 1) {
    xref += `${String(offsets[index]).padStart(10, "0")} 00000 n \n`;
  }
  parts.push(Buffer.from(`${xref}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`));
  return Buffer.concat(parts);
}

function officeMathDocx(paddingLength = 0) {
  const padding = " ".repeat(paddingLength);
  const parts = {
    "[Content_Types].xml": `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`,
    "_rels/.rels": `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`,
    "word/document.xml": `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"><w:body><w:p><w:r><w:t>Inline </w:t></w:r><m:oMath><m:f><m:num><m:r><m:t>a</m:t></m:r></m:num><m:den><m:r><m:t>b</m:t></m:r></m:den></m:f></m:oMath></w:p><w:p><m:oMathPara><m:oMath><m:sSup><m:e><m:r><m:t>x</m:t></m:r></m:e><m:sup><m:r><m:t>2</m:t></m:r></m:sup></m:sSup></m:oMath></m:oMathPara></w:p>${padding}<w:sectPr/></w:body></w:document>`,
  };
  const zipEntries = Object.fromEntries(
    Object.entries(parts).map(([name, content]) => [name, strToU8(content)])
  );
  return Buffer.from(zipSync(zipEntries, { level: 9 }));
}

test("TXT imports preserve plain text as escaped editable paragraphs", async () => {
  const document = await extractDocument({
    originalname: "lesson.txt",
    mimetype: "text/plain",
    buffer: Buffer.from("First line\n\nSecond <line>"),
  });

  assert.equal(document.html, "<p>First line</p><p><br></p><p>Second &lt;line&gt;</p>");
  assert.equal(document.text, "First line\n\nSecond <line>");
  assert.deepEqual(document.warnings, []);
});

test("upload validation checks MIME type, signature, encoding, and size", async () => {
  assert.throws(() => validateUpload({
    originalname: "lesson.txt",
    mimetype: "application/pdf",
    buffer: Buffer.from("Valid text"),
  }), /extension and MIME type do not match/i);

  assert.throws(() => validateUpload({
    originalname: "lesson.pdf",
    mimetype: "application/pdf",
    buffer: Buffer.from("not a PDF"),
  }), /contents do not match/i);

  assert.throws(() => validateUpload({
    originalname: "lesson.txt",
    mimetype: "text/plain",
    buffer: Buffer.alloc(MAX_BYTES + 1),
  }), /between 1 byte and 8 MB/i);

  await assert.rejects(extractDocument({
    originalname: "lesson.txt",
    mimetype: "text/plain",
    buffer: Buffer.from([0xc3, 0x28]),
  }), /not valid UTF-8/i);
});

test("structured HTML sanitization keeps editor features and removes active content", () => {
  const result = sanitizeDocumentHtml(`
    <h2 onclick="alert(1)">Heading <strong>bold</strong></h2>
    <p><a href="javascript:alert(1)">unsafe link</a> <span style="color:#ff0000;background-image:url(https://evil.test)">red</span></p>
    <img src="https://evil.test/image.png" alt="External image">
    <script>alert(1)</script><iframe src="https://evil.test"></iframe>
    <table><tbody><tr><th colspan="2">Table</th></tr><tr><td rowspan="2">Cell</td><td>Other</td></tr></tbody></table>
    <div class="math math-block" data-math="\\frac{a}{b}">\\frac{a}{b}</div>
    <section class="slide" data-slide-num="2"><h1>Slide title</h1></section>
    <section class="page" data-page-num="3"><p>Page text</p></section>
  `);

  assert.match(result.html, /<h2>Heading <strong>bold<\/strong><\/h2>/);
  assert.match(result.html, /<a>unsafe link<\/a>/);
  assert.doesNotMatch(result.html, /onclick|javascript:|<script|<iframe|background-image|https:\/\/evil\.test/);
  assert.match(result.html, /style="color:#ff0000"/);
  assert.match(result.html, /colspan="2"/);
  assert.match(result.html, /rowspan="2"/);
  assert.match(result.html, /data-note-equation="true"/);
  assert.match(result.html, /data-latex="\\frac\{a\}\{b\}"/);
  assert.match(result.html, /class="imported-slide" data-slide-num="2"/);
  assert.match(result.html, /class="imported-page" data-page-num="3"/);
});

test("imported table colors are removed while semantic table headers remain", () => {
  const result = sanitizeDocumentHtml(`
    <p style="color:#ff0000;background-color:#eeeeee">Colored paragraph</p>
    <table style="background-color:#111111">
      <thead><tr style="background-color:#222222">
        <th scope="col" style="background-color:#333333;color:#ffffff;text-align:center">Heading</th>
      </tr></thead>
      <tbody><tr><td style="background-color:#444444;color:#ffffff">Value</td></tr></tbody>
    </table>
  `);

  assert.match(result.html, /<th scope="col" style="text-align:center">Heading<\/th>/);
  assert.match(result.html, /<td>Value<\/td>/);
  assert.match(result.html, /<p style="[^"]*color:#ff0000[^"]*background-color:#eeeeee[^"]*">Colored paragraph<\/p>/);
  assert.doesNotMatch(result.html, /<(?:table|thead|tbody|tr|th|td)[^>]*style="[^"]*(?:background-color|color):/);
});

test("structured HTML caps embedded image data and reports omissions", () => {
  const image = Buffer.alloc(110 * 1024).toString("base64");
  const dataUrl = `data:image/png;base64,${image}`;
  const result = sanitizeDocumentHtml(
    `<img src="${dataUrl}" alt="first"><img src="${dataUrl}" alt="second">`
  );

  assert.equal((result.html.match(/src="data:image\/png;base64,/g) || []).length, 1);
  assert.match(result.html, /alt="second"/);
  assert.equal(result.warnings.length, 1);
});

test("DOCX imports preserve headings, lists, and tables", async () => {
  const buffer = await officeDocument(
    "docx",
    "<h1>Cell Biology</h1><p>Cells are living units.</p><ol><li>Membrane</li><li>Nucleus</li></ol><table><tr><th>Part</th><th>Role</th></tr><tr><td>Nucleus</td><td>Control</td></tr></table>"
  );
  const document = await extractDocument({
    originalname: "lesson.docx",
    mimetype: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    buffer,
  });

  assert.match(document.html, /<h1>Cell Biology<\/h1>/);
  assert.match(document.html, /<ol>/);
  assert.match(document.html, /<li[^>]*>Membrane<\/li>/);
  assert.match(document.html, /<table>/);
  assert.match(document.html, /<th><p>Part<\/p>/);
});

test("PPTX imports separate slide sections and retain their structured content", async () => {
  const buffer = await officeDocument(
    "pptx",
    "<h1>First slide</h1><p>Opening content</p><ul><li>First point</li><li>Second point</li></ul><table><tr><th>Part</th><th>Role</th></tr><tr><td>Cell</td><td>Structure</td></tr></table><h2>Second slide</h2><p>Closing content</p>"
  );
  const document = await extractDocument({
    originalname: "lesson.pptx",
    mimetype: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    buffer,
  });

  assert.equal((document.html.match(/class="imported-slide"/g) || []).length, 3);
  assert.match(document.html, /data-slide-num="1"/);
  assert.match(document.html, /<ul>/);
  assert.match(document.html, /First point/);
  assert.match(document.html, /<table>/);
  assert.match(document.html, /Second slide/);

  await assert.rejects(extractDocument({
    originalname: "misnamed.docx",
    mimetype: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    buffer,
  }), /contents do not match (its )?file extension/i);
});

test("DOCX OfficeMath equations use Finote's inline and block placeholders", async () => {
  const document = await extractDocument({
    originalname: "equations.docx",
    mimetype: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    buffer: officeMathDocx(),
  });

  assert.match(document.html, /data-latex="\\frac\{a\}\{b\}" data-display-mode="inline"/);
  assert.match(document.html, /data-latex="x\^2" data-display-mode="block"/);
  assert.equal((document.html.match(/data-note-equation="true"/g) || []).length, 2);
});

test("DOCX decompression limits reject compressed expansion bombs", async () => {
  const buffer = officeMathDocx(16 * 1024 * 1024);
  assert.ok(buffer.length < MAX_BYTES);
  await assert.rejects(extractDocument({
    originalname: "expanded.docx",
    mimetype: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    buffer,
  }), /safe processing limits/i);
});

test("legacy DOC and PPT imports require an available LibreOffice converter", async () => {
  const previousPath = process.env.LIBREOFFICE_PATH;
  process.env.LIBREOFFICE_PATH = path.join(os.tmpdir(), `missing-soffice-${process.pid}`);
  try {
    for (const [filename, mimetype] of [
      ["legacy.doc", "application/msword"],
      ["legacy.ppt", "application/vnd.ms-powerpoint"],
    ]) {
      await assert.rejects(extractDocument({
        originalname: filename,
        mimetype,
        buffer: Buffer.from("d0cf11e0a1b11ae1", "hex"),
      }), /require LibreOffice/i);
    }
  } finally {
    if (previousPath === undefined) delete process.env.LIBREOFFICE_PATH;
    else process.env.LIBREOFFICE_PATH = previousPath;
  }
});

test("PDF imports selectable text and rejects image-only scans with an OCR message", async () => {
  const document = await extractDocument({
    originalname: "lesson.pdf",
    mimetype: "application/pdf",
    buffer: pdfDocument(),
  });
  assert.match(document.html, /Readable PDF text/);
  assert.equal(document.documentMetadata.pages, 1);

  await assert.rejects(extractDocument({
    originalname: "scan.pdf",
    mimetype: "application/pdf",
    buffer: pdfDocument({ imageOnly: true }),
  }), /scanned PDFs require OCR/i);
});

test("PDF reading order recovers text from both columns", async () => {
  const document = await extractDocument({
    originalname: "columns.pdf",
    mimetype: "application/pdf",
    buffer: pdfDocument({
      contentText: "BT /F1 14 Tf 72 700 Td (Left column one) Tj 0 -18 Td (Left column two) Tj ET BT /F1 14 Tf 320 700 Td (Right column one) Tj 0 -18 Td (Right column two) Tj ET",
    }),
  });
  const leftOne = document.html.indexOf("Left column one");
  const leftTwo = document.html.indexOf("Left column two");
  const rightOne = document.html.indexOf("Right column one");
  const rightTwo = document.html.indexOf("Right column two");

  assert.ok(leftOne >= 0 && leftTwo > leftOne);
  assert.ok(rightOne > leftTwo && rightTwo > rightOne);
});

test("PDF table recovery preserves a merged header cell", async () => {
  const document = await extractDocument({
    originalname: "merged-table.pdf",
    mimetype: "application/pdf",
    buffer: pdfDocument({
      contentText: "0.5 w 72 700 m 500 700 l S 72 660 m 500 660 l S 72 620 m 500 620 l S 72 700 m 72 620 l S 500 700 m 500 620 l S 280 660 m 280 620 l S BT /F1 14 Tf 80 675 Td (Merged heading) Tj ET BT /F1 14 Tf 80 635 Td (Part A) Tj ET BT /F1 14 Tf 300 635 Td (Part B) Tj ET",
    }),
  });

  assert.match(document.html, /<table>/);
  assert.match(document.html, /colspan="2"/);
  assert.match(document.html, /Merged heading/);
  assert.match(document.html, /Part A/);
  assert.match(document.html, /Part B/);
});
