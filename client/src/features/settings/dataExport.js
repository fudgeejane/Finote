import { createStudentPdfExportZip } from "./studentPdfExport.js";

export async function downloadUserData({
  apiRequest,
  onStatus,
  documentRef = globalThis.document,
  urlApi = globalThis.URL,
  BlobConstructor = globalThis.Blob,
  createZip = createStudentPdfExportZip,
  now = new Date(),
}) {
  onStatus({ type: "loading", message: "Preparing your PDF export…" });

  try {
    const data = await apiRequest("/users/export");
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    const progressQuery = new URLSearchParams({
      year: String(now.getFullYear()),
      range: "all",
      tool: "all",
      includeFailed: "true",
      historyLimit: "1",
      timezone,
    });
    const performance = await apiRequest(
      `/learning-activity/progress?${progressQuery.toString()}`,
    );
    const archive = await createZip({ ...data, performance });
    const blob = new BlobConstructor([archive], { type: "application/zip" });
    const objectUrl = urlApi.createObjectURL(blob);
    const link = documentRef.createElement("a");
    link.href = objectUrl;
    link.download = `finote-data-export-${now.toISOString().slice(0, 10)}.zip`;
    documentRef.body.appendChild(link);
    try {
      link.click();
    } finally {
      link.remove();
      urlApi.revokeObjectURL(objectUrl);
    }

    onStatus({ type: "success", message: "Your ZIP of PDF exports has downloaded." });
  } catch (error) {
    onStatus({
      type: "error",
      message: error?.message || "Could not export your data. Please try again.",
    });
  }
}
