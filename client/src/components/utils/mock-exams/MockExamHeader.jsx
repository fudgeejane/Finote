import { useState } from "react";
import { Link } from "react-router-dom";

export default function MockExamHeader({ material, styles, updateExamDetails }) {
    const [editingDetails, setEditingDetails] = useState(false);
    const [savingDetails, setSavingDetails] = useState(false);
    const [detailsError, setDetailsError] = useState("");
    const [detailsDraft, setDetailsDraft] = useState({ title: "", description: "", instructions: "", difficulty: "Medium" });

    const editDetails = () => {
        setDetailsDraft({
            title: material.title || "",
            description: material.description || "",
            instructions: material.instructions || "",
            difficulty: material.difficulty || "Medium",
        });
        setDetailsError("");
        setEditingDetails(true);
    };

    const saveDetails = async (event) => {
        event.preventDefault();
        setSavingDetails(true);
        setDetailsError("");
        try {
            await updateExamDetails(detailsDraft);
            setEditingDetails(false);
        } catch (saveError) {
            setDetailsError(saveError.message || "Could not save exam details.");
        } finally {
            setSavingDetails(false);
        }
    };

    return (
        <header>
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h1 className="font-serif text-2xl font-semibold sm:text-3xl md:text-4xl">{material.title}</h1>
                    {material.description && <p className={`mt-2 text-sm ${styles.secondaryText}`}>{material.description}</p>}
                    <p className={`mt-2 text-xs ${styles.tertiaryText}`}>{material.difficulty || "Medium"} difficulty · {material.questions.length} questions</p>
                </div>
                <div className="flex flex-wrap gap-2">
                    <Link to="/mock-exams" className={`rounded-lg border px-3 py-2 text-sm ${styles.border} ${styles.buttonFrost}`}>Generate a new exam</Link>
                    <button type="button" onClick={editDetails} className={`rounded-lg border px-3 py-2 text-sm ${styles.border} ${styles.buttonFrost}`}>Edit exam details</button>
                </div>
            </div>
            {editingDetails && (
                <form onSubmit={saveDetails} className={`mt-4 grid gap-3 rounded-xl border p-4 sm:grid-cols-2 ${styles.border} ${styles.secondaryBg}`}>
                    <label className={`text-sm font-medium ${styles.primaryText}`}>Title
                        <input required maxLength={100} value={detailsDraft.title} onChange={(event) => setDetailsDraft((current) => ({ ...current, title: event.target.value }))} className={`mt-1.5 w-full rounded-lg border px-3 py-2 ${styles.studyInput}`} />
                    </label>
                    <label className={`text-sm font-medium ${styles.primaryText}`}>Difficulty
                        <select value={detailsDraft.difficulty} onChange={(event) => setDetailsDraft((current) => ({ ...current, difficulty: event.target.value }))} className={`mt-1.5 w-full rounded-lg border px-3 py-2 ${styles.studyInput}`}>
                            {["Easy", "Medium", "Hard"].map((level) => <option key={level}>{level}</option>)}
                        </select>
                    </label>
                    <label className={`text-sm font-medium ${styles.primaryText} sm:col-span-2`}>Description
                        <textarea maxLength={1000} rows={2} value={detailsDraft.description} onChange={(event) => setDetailsDraft((current) => ({ ...current, description: event.target.value }))} className={`mt-1.5 w-full rounded-lg border px-3 py-2 ${styles.studyInput}`} />
                    </label>
                    <label className={`text-sm font-medium ${styles.primaryText} sm:col-span-2`}>Instructions
                        <textarea maxLength={1000} rows={2} value={detailsDraft.instructions} onChange={(event) => setDetailsDraft((current) => ({ ...current, instructions: event.target.value }))} className={`mt-1.5 w-full rounded-lg border px-3 py-2 ${styles.studyInput}`} />
                    </label>
                    {detailsError && <p role="alert" className="text-sm text-red-600 sm:col-span-2">{detailsError}</p>}
                    <div className="flex gap-2 sm:col-span-2">
                        <button type="submit" disabled={savingDetails} className={`rounded-lg px-3 py-2 text-sm ${styles.buttonPrimary}`}>{savingDetails ? "Saving…" : "Save details"}</button>
                        <button type="button" disabled={savingDetails} onClick={() => setEditingDetails(false)} className={`rounded-lg px-3 py-2 text-sm ${styles.buttonFrost}`}>Cancel</button>
                    </div>
                </form>
            )}
            <p className={`mt-2 text-sm w-full max-w-lg ${styles.secondaryText}`}>
                Answer the questions to complete the mock exam. You can submit anytime and review your results afterward.
            </p>
        </header>
    );
}
