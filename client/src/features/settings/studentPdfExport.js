const excludedFields = new Set([
  "_id",
  "__v",
  "id",
  "user",
  "passwordHash",
  "tokenVersion",
  "sourceNotebook",
]);

const PERFORMANCE_TOOLS = [
  { id: "flashcards", label: "Flashcards", color: [59, 130, 246] },
  { id: "mockExams", label: "Mock Exams", color: [139, 92, 246] },
  { id: "recallRush", label: "Recall Rush", color: [249, 115, 22] },
  { id: "matchingType", label: "Matching Type", color: [20, 184, 166] },
];
const HEAT_COLORS = [
  [241, 245, 249],
  [209, 250, 229],
  [110, 231, 183],
  [16, 185, 129],
  [4, 120, 87],
];

function decodeHtmlEntities(value) {
  const named = {
    amp: "&",
    apos: "'",
    gt: ">",
    lt: "<",
    nbsp: " ",
    quot: '"',
  };
  return value.replace(
    /&(?:#(\d+)|#x([\da-f]+)|([a-z]+));/gi,
    (entity, decimal, hexadecimal, name) => {
      if (name) return named[name.toLowerCase()] ?? entity;
      const codePoint = Number.parseInt(decimal || hexadecimal, decimal ? 10 : 16);
      return codePoint <= 0x10ffff ? String.fromCodePoint(codePoint) : entity;
    },
  );
}

function plainText(value) {
  return String(value ?? "")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(?:p|div|li|h[1-6]|pre|blockquote|section|tr)>/gi, "\n")
    .replace(/<[^>]*>/g, " ")
    .split("\n")
    .map((line) => decodeHtmlEntities(line).replace(/[ \t]+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}

function labelFor(key) {
  return key
    .replace(/([a-z\d])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/^\w/, (letter) => letter.toUpperCase());
}

function appendValue(lines, label, value) {
  if (value === null || value === undefined || value === "") return;
  if (Array.isArray(value)) {
    value.forEach((item, index) => appendValue(lines, `${label} ${index + 1}`, item));
    return;
  }
  if (typeof value === "object") {
    Object.entries(value).forEach(([key, child]) => {
      if (!excludedFields.has(key) && !/password|token|hash/i.test(key)) {
        appendValue(lines, label ? `${label} — ${labelFor(key)}` : labelFor(key), child);
      }
    });
    return;
  }
  const text = typeof value === "string" ? plainText(value) : String(value);
  if (text) lines.push(`${label}: ${text}`);
}

function createTextPdf(title, sections, PdfConstructor, appendContent) {
  const pdf = new PdfConstructor({
    unit: "pt",
    format: "a4",
    compress: false,
  });
  const margin = 48;
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const lineHeight = 15;
  let y = margin;

  pdf.setProperties({ title: `Finote data export — ${title}` });
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(20);
  pdf.text(title, margin, y);
  y += 30;
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9);
  pdf.text(`Exported from Finote on ${new Date().toLocaleDateString()}`, margin, y);
  y += 28;

  const writeLine = (text, { bold = false, size = 10, indent = 0 } = {}) => {
    pdf.setFont("helvetica", bold ? "bold" : "normal");
    pdf.setFontSize(size);
    const wrapped = pdf.splitTextToSize(
      String(text),
      pageWidth - margin * 2 - indent,
    );
    wrapped.forEach((line) => {
      if (y + lineHeight > pageHeight - margin) {
        pdf.addPage();
        y = margin;
      }
      pdf.text(line, margin + indent, y);
      y += lineHeight;
    });
  };

  for (const section of sections) {
    y += 10;
    writeLine(section.heading, { bold: true, size: 13 });
    for (const line of section.lines) {
      if (line) writeLine(line, { indent: 12 });
      else y += 5;
    }
  }

  appendContent?.(pdf, pageWidth, pageHeight);

  const pageCount = pdf.getNumberOfPages();
  for (let page = 1; page <= pageCount; page += 1) {
    pdf.setPage(page);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8);
    pdf.text(
      `Page ${page} of ${pageCount}`,
      pageWidth - margin,
      pageHeight - 20,
      { align: "right" },
    );
  }
  return pdf.output("arraybuffer");
}

function safePathSegment(value, fallback) {
  const safe = Array.from(String(value || fallback), (character) =>
    /[<>:"/\\|?*]/.test(character) || character.charCodeAt(0) < 32
      ? " "
      : character,
  )
    .join("")
    .replace(/\s+/g, " ")
    .replace(/[. ]+$/g, "")
    .trim()
    .slice(0, 100);
  if (!safe || safe === "." || safe === "..") return fallback;
  if (/^(con|prn|aux|nul|com\d|lpt\d)$/i.test(safe)) return `${safe} ${fallback}`;
  return safe;
}

function getNotebookId(note) {
  return String(note.notebook?._id || note.notebook || "");
}

function addStudentProfile(zip, profile, performance, PdfConstructor) {
  const lines = [];
  appendValue(lines, "Full name", [
    profile.firstName,
    profile.middleName,
    profile.lastName,
  ].filter(Boolean).join(" "));
  Object.entries(profile).forEach(([key, value]) => {
    if (
      !["firstName", "middleName", "lastName", "profilePictureUrl"].includes(key) &&
      !excludedFields.has(key)
    ) {
      appendValue(lines, labelFor(key), value);
    }
  });
  const pdf = createTextPdf(
    "Student Profile",
    [{ heading: "Student information", lines }],
    PdfConstructor,
    (document, pageWidth, pageHeight) =>
      appendPerformancePages(document, performance, pageWidth, pageHeight),
  );
  zip.file("Profile/Student Profile and Performance.pdf", pdf);
}

function addNotes(zip, notes = [], notebooks = [], PdfConstructor) {
  const notebookNames = new Map(
    notebooks.map((notebook) => [String(notebook._id), notebook.name]),
  );
  const usedPaths = new Set();
  for (const note of notes) {
    const folder = safePathSegment(
      notebookNames.get(getNotebookId(note)),
      "Other notes",
    );
    const title = safePathSegment(note.title, "Untitled note");
    const basePath = `Notes/${folder}/${title}`;
    let path = basePath;
    let duplicate = 2;
    while (usedPaths.has(path)) {
      path = `${basePath} (${duplicate})`;
      duplicate += 1;
    }
    usedPaths.add(path);

    const body = plainText(note.content) || "This note is empty.";
    const lines = [
      note.updatedAt
        ? `Last updated: ${new Date(note.updatedAt).toLocaleString()}`
        : "Last updated: Not available",
      "",
      ...body.split("\n"),
    ];
    zip.file(
      `${path}.pdf`,
      createTextPdf(
        title,
        [{ heading: `Subject / notebook: ${folder}`, lines }],
        PdfConstructor,
      ),
    );
  }

  if (!notes.length) {
    zip.file(
      "Notes/No notes.pdf",
      createTextPdf(
        "Notes",
        [{ heading: "Your notes", lines: ["No saved notes were found."] }],
        PdfConstructor,
      ),
    );
  }
}

function dateIndex(value, year) {
  const [dateYear, month, day] = String(value).split("-").map(Number);
  if (dateYear !== year || !month || !day) return -1;
  return Math.floor(
    (Date.UTC(year, month - 1, day) - Date.UTC(year, 0, 1)) / 86_400_000,
  );
}

function drawHeatmap(pdf, progress) {
  const margin = 42;
  const year = Number(progress?.year) || new Date().getFullYear();
  const days = progress?.heatmapDays || [];
  const firstDay = new Date(Date.UTC(year, 0, 1)).getUTCDay();
  const mondayOffset = (firstDay + 6) % 7;
  const cellSize = 7.5;
  const gap = 2;
  const cellStep = cellSize + gap;
  const gridX = margin + 34;
  const gridY = 156;

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(13);
  pdf.text(`Study activity heatmap — ${year}`, margin, 116);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8);

  for (const weekday of [
    { index: 0, label: "Mon" },
    { index: 2, label: "Wed" },
    { index: 4, label: "Fri" },
  ]) {
    pdf.text(weekday.label, margin, gridY + weekday.index * cellStep + 6);
  }

  let monthShown = -1;
  days.forEach((day) => {
    const index = dateIndex(day.date, year);
    if (index < 0) return;
    const date = new Date(Date.UTC(year, 0, 1 + index));
    const weekday = (date.getUTCDay() + 6) % 7;
    const week = Math.floor((index + mondayOffset) / 7);
    const x = gridX + week * cellStep;
    const y = gridY + weekday * cellStep;
    const count = Number(day.count) || 0;
    const level = count === 0 ? 0 : count === 1 ? 1 : count === 2 ? 2 : count === 3 ? 3 : 4;
    const color = HEAT_COLORS[level];
    pdf.setFillColor(...color);
    pdf.rect(x, y, cellSize, cellSize, "F");

    if (date.getUTCDate() === 1 && date.getUTCMonth() !== monthShown) {
      monthShown = date.getUTCMonth();
      pdf.setTextColor(71, 85, 105);
      pdf.text(
        date.toLocaleString("en", { month: "short", timeZone: "UTC" }),
        x,
        gridY - 7,
      );
    }
  });

  const legendY = gridY + 7 * cellStep + 17;
  pdf.setTextColor(71, 85, 105);
  pdf.setFontSize(8);
  pdf.text("Less", gridX, legendY + 6);
  HEAT_COLORS.forEach((color, index) => {
    pdf.setFillColor(...color);
    pdf.rect(gridX + 28 + index * 12, legendY, 8, 8, "F");
  });
  pdf.text("More", gridX + 92, legendY + 6);

  const sessions = days.reduce((total, day) => total + (Number(day.count) || 0), 0);
  const activeDays = days.filter((day) => Number(day.count) > 0).length;
  pdf.setTextColor(15, 23, 42);
  pdf.setFontSize(10);
  pdf.text(
    `${sessions} study sessions across ${activeDays} active days`,
    margin,
    legendY + 34,
  );
  pdf.setTextColor(0, 0, 0);
}

function drawPerformanceChart(pdf, progress, pageWidth) {
  pdf.addPage();
  const margin = 52;
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(18);
  pdf.text("Performance over time", margin, 52);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9);
  pdf.text("Daily scores from your completed study activities", margin, 70);

  const legendY = 100;
  PERFORMANCE_TOOLS.forEach((tool, index) => {
    const x = margin + (index % 2) * 210;
    const y = legendY + Math.floor(index / 2) * 16;
    pdf.setFillColor(...tool.color);
    pdf.circle(x + 4, y - 2, 3, "F");
    pdf.setTextColor(51, 65, 85);
    pdf.text(tool.label, x + 12, y + 1);
  });

  const plot = {
    left: margin + 34,
    top: 150,
    width: pageWidth - margin * 2 - 42,
    height: 330,
  };
  const bottom = plot.top + plot.height;
  pdf.setDrawColor(203, 213, 225);
  for (let score = 0; score <= 100; score += 25) {
    const y = bottom - (score / 100) * plot.height;
    pdf.line(plot.left, y, plot.left + plot.width, y);
    pdf.setTextColor(71, 85, 105);
    pdf.setFontSize(8);
    pdf.text(String(score), margin + 5, y + 3);
  }
  pdf.setDrawColor(100, 116, 139);
  pdf.line(plot.left, plot.top, plot.left, bottom);
  pdf.line(plot.left, bottom, plot.left + plot.width, bottom);

  const trend = (progress?.trend || []).filter((day) => day.date);
  const plottedTools = [];
  PERFORMANCE_TOOLS.forEach((tool) => {
    const points = trend
      .map((day, index) => ({
        index,
        score: day.scores?.[tool.id],
        date: day.date,
      }))
      .filter(({ score }) => Number.isFinite(score));
    if (!points.length) return;

    plottedTools.push(tool.label);
    const sampled =
      points.length <= 120
        ? points
        : Array.from({ length: 120 }, (_, index) =>
            points[Math.round((index * (points.length - 1)) / 119)],
          );
    const xFor = (index) =>
      plot.left +
      (trend.length <= 1 ? 0 : (index / (trend.length - 1)) * plot.width);
    const yFor = (score) => bottom - (score / 100) * plot.height;
    pdf.setDrawColor(...tool.color);
    pdf.setLineWidth(1.4);
    sampled.forEach((point, index) => {
      const x = xFor(point.index);
      const y = yFor(point.score);
      if (index > 0) {
        const previous = sampled[index - 1];
        pdf.line(xFor(previous.index), yFor(previous.score), x, y);
      }
      pdf.setFillColor(...tool.color);
      pdf.circle(x, y, 2.2, "F");
    });
  });

  if (trend.length) {
    const first = new Date(`${trend[0].date}T00:00:00Z`);
    const last = new Date(`${trend[trend.length - 1].date}T00:00:00Z`);
    pdf.setFontSize(8);
    pdf.setTextColor(71, 85, 105);
    pdf.text(
      first.toLocaleDateString("en", { month: "short", year: "numeric", timeZone: "UTC" }),
      plot.left,
      bottom + 18,
    );
    pdf.text(
      last.toLocaleDateString("en", { month: "short", year: "numeric", timeZone: "UTC" }),
      plot.left + plot.width,
      bottom + 18,
      { align: "right" },
    );
  }

  if (!plottedTools.length) {
    pdf.setFontSize(11);
    pdf.setTextColor(71, 85, 105);
    pdf.text(
      "No scored sessions yet. Complete a study activity to start your chart.",
      plot.left + 12,
      plot.top + 34,
    );
  }

  pdf.setFontSize(9);
  pdf.setTextColor(71, 85, 105);
  pdf.text("Score (%)", margin, plot.top - 10);
  pdf.setTextColor(0, 0, 0);
}

function appendPerformancePages(pdf, progress, pageWidth, pageHeight) {
  const heatmapPage = pdf.getNumberOfPages() + 1;
  pdf.addPage();
  pdf.setProperties({ title: "Finote student profile and performance" });
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(20);
  pdf.text("Study Activity & Performance", 42, 52);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9);
  pdf.text("Your learning activity over the year and performance over time", 42, 72);
  drawHeatmap(pdf, progress);
  drawPerformanceChart(pdf, progress, pageWidth);
  const chartPage = heatmapPage + 1;
  pdf.setPage(heatmapPage);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8);
  pdf.text(
    "Study sessions per day; darker squares indicate more activity.",
    42,
    pageHeight - 28,
  );
  pdf.setPage(chartPage);
}

export async function createStudentPdfExportZip(data, options = {}) {
  const [zipModule, pdfModule] = await Promise.all([
    import("jszip"),
    import("jspdf"),
  ]);
  const ZipConstructor = options.ZipConstructor || zipModule.default;
  const PdfConstructor = options.PdfConstructor || pdfModule.jsPDF;
  const zip = new ZipConstructor();
  addStudentProfile(zip, data.profile || {}, data.performance, PdfConstructor);
  addNotes(zip, data.notes || [], data.notebooks || [], PdfConstructor);
  return zip.generateAsync({
    type: options.outputType || "blob",
    mimeType: "application/zip",
    compression: "DEFLATE",
  });
}
