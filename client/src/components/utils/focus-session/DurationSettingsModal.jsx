import { useRef, useState } from "react";
import Styling from "../../theme/Styling";
import DurationSettings from "./DurationSettings";
import useDialogFocus from "../study tools/useDialogFocus";
import { validateDurationParts } from "../../../features/focus-session/utils/focusSessionUtils";

export default function DurationSettingsModal({
    study,
    breakTime,
    saving = false,
    error = "",
    onCancel,
    onSave,
}) {
    const styles = Styling();
    const dialogRef = useRef(null);
    const [studyDraft, setStudyDraft] = useState(study);
    const [breakDraft, setBreakDraft] = useState(breakTime);
    const validation = validateDurationParts(studyDraft, breakDraft);
    useDialogFocus(dialogRef, onCancel, saving, true);

    const saveSettings = () => {
        if (!validation.valid || saving) return;
        onSave(studyDraft, breakDraft);
    };

    return (
        <div 
            className="modal-overlay" 
            role="presentation" 
            onMouseDown={(event) => {
                if (!saving && event.target === event.currentTarget) onCancel();
            }}
        >
            <section 
                ref={dialogRef} 
                tabIndex={-1} 
                role="dialog" 
                aria-modal="true" 
                aria-labelledby="focus-duration-title" 
                className={`my-auto w-full max-w-lg rounded-2xl border p-6 shadow-2xl  ${styles.modalBg}`}>
                    <div>
                        <h2 id="focus-duration-title" className={styles.modalHeaderText}>Configure focus time</h2>
                        <p className={styles.modalSubheadText}>These durations are saved to your account and used across your focus sessions.</p>
                    </div>
                   

                <div className={`mt-6`}>
                    <DurationSettings
                        study={studyDraft}
                        breakTime={breakDraft}
                        onStudyChange={setStudyDraft}
                        onBreakChange={setBreakDraft}
                        errors={validation.errors}
                        disabled={saving}
                    />
                </div>

                {error && (
                    <p role="alert" className={`mt-4 text-sm ${styles.studyDanger}`}>
                        {error}
                    </p>
                )}

                <div className="mt-8 flex items-center gap-2 justify-end">
                    <button 
                        type="button" 
                        onClick={onCancel} 
                        disabled={saving}
                        className={`font-semibold text-sm rounded-lg px-4 py-2 ${styles.buttonFrost} disabled:cursor-not-allowed disabled:opacity-50`}
                    >
                        Cancel
                    </button>
                    <button 
                        type="button" 
                        onClick={saveSettings} 
                        disabled={!validation.valid || saving} 
                        className={`min-w-24 font-semibold text-sm rounded-lg px-4 py-2 font-semibold ${styles.buttonPrimary} disabled:cursor-not-allowed disabled:opacity-50`}>
                        {saving ? "Saving..." : "Save"}
                    </button>
                </div>
            </section>
        </div>
    );
}
