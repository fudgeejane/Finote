import { useState } from "react";
import { Clock3 } from "lucide-react";
import { Link } from "react-router-dom";
import Styling from "../../theme/Styling";
import StudyNotebookPicker from "../shared/StudyNotebookPicker";
import StudyToolListControls from "../shared/StudyToolListControls";
import StudyToolLoadingSkeleton from "../shared/StudyToolLoadingSkeleton";

export default function FocusSetup({
    notebooks,
    onSelectNotebook,
    onConfigureTime,
    loading,
    error
}) {
    const styles = Styling();
    const [searchQuery, setSearchQuery] = useState("");
    const configureButton = (
        <button
            type="button"
            onClick={onConfigureTime}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold ${styles.buttonPrimary}`}
        >
            <Clock3 className="h-4 w-4" aria-hidden="true" />
            Configure Time
        </button>
    );

    return (
        <div className="focus-session-scroll mx-auto max-h-[calc(100dvh-2rem)] w-full max-w-7xl overflow-x-hidden overflow-y-auto space-y-6">
            <header className={`border-b pb-6 ${styles.border}`}>
                <div>
                    <h1 className={`${styles.pageHeaderText}`}>
                        Focus session
                    </h1>
                    <p className={`${styles.pageSubheadText}`}>
                        Study distraction-free with customizable study and break durations.                    </p>
                </div>
            </header>
            {loading && (
                <StudyToolListControls
                    styles={styles}
                    query={searchQuery}
                    onQueryChange={setSearchQuery}
                    placeholder="Search subjects"
                    action={configureButton}
                />
            )}
            {loading && <StudyToolLoadingSkeleton styles={styles} tool="Focus Session" view="notebookCards" />}
            {!loading && error &&
                <p
                    role="alert" 
                    className={`rounded-lg border p-3 text-sm ${styles.studyDanger}`}
                >
                    {error}
                </p>
            }
            {!loading && !error && (
                <StudyNotebookPicker
                    notebooks={notebooks}
                    selectedNotebook={null}
                    notes={[]}
                    onSelectNotebook={(notebook) => onSelectNotebook(notebook.id)}
                    headerAction={configureButton}
                    emptyMessage={searchQuery.trim()
                        ? `No subjects match “${searchQuery.trim()}”.`
                        : "Create a subject and add notes before starting a focus session."}
                    emptyAction={
                        !searchQuery.trim() && (
                            <Link to="/dashboard" className={`${styles.blueText} text-sm hover:underline ${styles.studyFocusRing}`}>
                                Go to subjects
                            </Link>
                        )
                    }
                    notebookActionLabel="and review focus session settings"
                    searchQuery={searchQuery}
                    onSearchQueryChange={setSearchQuery}
                    styles={styles}
                />
            )}
        </div>
    );
}
