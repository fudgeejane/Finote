import { Download, FileText, Trash2 } from "lucide-react";
import Styling from "../../theme/Styling";

export default function SettingsDataPrivacy({
  exportStatus,
  exportingData,
  onExportData,
  onDeleteAccount,
  onViewTermsOfService,
  onViewPrivacyPolicy,
}) {
  const styles = Styling();

  return (
    <div className={``}>
      <section className={`border p-6 rounded-lg mb-4 ${styles.border}`} aria-labelledby="export-data-heading">
        <div className={``}>
        <h3 className={`text-lg font-serif mb-4`} id="export-data-heading">
          Export my data
        </h3>
        <p className={`mb-8`}>
          Download a ZIP with one PDF combining your student profile, study
          activity heatmap, and performance chart, plus notes organized by
          subject or notebook.
        </p>
        <button
          type="button"
          onClick={onExportData}
          disabled={exportingData}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold ${styles.buttonPrimary}`}
        >
          <Download size={17} aria-hidden="true" />
          {exportingData ? "Preparing ZIP…" : "Export my data"}
        </button>
        {exportStatus && (
          <p
            className={exportStatus.type === "error" ? "text-sm text-red-500" : "text-sm"}
            role={exportStatus.type === "error" ? "alert" : "status"}
            aria-live={exportStatus.type === "error" ? "assertive" : "polite"}
            aria-atomic="true"
          >
            {exportStatus.message}
          </p>
        )}
        </div>
      </section>

      <section
        className={`border p-6 rounded-lg mb-4 ${styles.border}`}
        aria-labelledby="policies-heading"
      >
        <h3 className="text-lg font-serif mb-2" id="policies-heading">
          Finote policies
        </h3>
        <p className="mb-5 text-sm">
          Review the terms and privacy practices that apply to the current Finote workspace.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onViewTermsOfService}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold ${styles.buttonGhost}`}
          >
            <FileText size={17} aria-hidden="true" />
            Terms of Service
          </button>
          <button
            type="button"
            onClick={onViewPrivacyPolicy}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold ${styles.buttonGhost}`}
          >
            <FileText size={17} aria-hidden="true" />
            Privacy Policy
          </button>
        </div>
      </section>

      <section
        className={`border p-6 rounded-lg mb-4 ${styles.redBorder} bg-red-500/10`}
        aria-labelledby="delete-account-heading"
      >
        <p className={`text-xl font-serif mb-4 text-red-500`} >
          Danger zone
        </p>
        <h3 className={`text-lg mb-1`} id="delete-account-heading">
          Delete account
        </h3>
        <p className={`mb-8`}>
          Account deletion is permanent and cannot be undone. It removes your
          profile, notes, notebooks, study materials, schedules, learning
          progress, and associated account data.
        </p>
        <button
          id="settings-delete-account"
          type="button"
          onClick={onDeleteAccount}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold ${styles.buttonDanger}`}
        >
          <Trash2 size={17} aria-hidden="true" />
          Delete account
        </button>
      </section>
    </div>
  );
}
