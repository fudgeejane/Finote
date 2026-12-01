import Styling from "../../theme/Styling";
import { sortNotesChronologically } from "../../../features/focus-session/utils/focusSessionUtils";
import StudyNote from "./StudyNote";

export default function StudyMaterials({ notes }) {
    const styles = Styling();
    const sortedNotes = sortNotesChronologically(notes);
    return (
        <section 
            aria-labelledby="study-materials-title" 
            className={`min-h-0 min-w-0 rounded-2xl px-3 sm:px-4 ${styles.secondaryBg}`}
        >
           
            {!sortedNotes.length ? 
                <div className={`py-12 text-center text-sm ${styles.secondaryText}`}>
                    No notes are available in this notebook.
                </div> 
            : 
                <div className="divide-y divide-black/10 dark:divide-white/10">
                    {sortedNotes.map((note) => 
                        <StudyNote 
                            key={note.id} 
                            note={note} 
                        />
                    )}
                </div>
            }
        </section>
    );
}
