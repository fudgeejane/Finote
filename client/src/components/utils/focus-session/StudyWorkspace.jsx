import { useCallback, useState } from "react";
import Styling from "../../theme/Styling";
import FocusTimer from "./FocusTimer";
import FocusInsightsModal from "./FocusInsightsModal";
import FinnieFocusChat from "./FinnieFocusChat";
import MotivationalQuote from "./MotivationalQuote";
import StudyControls from "./StudyControls";
import StudyMaterials from "./StudyMaterials";

export default function StudyWorkspace({
    apiRequest,
    notebook,
    notes,
    timer,
    phase,
    studyMinutes,
    breakMinutes,
    onFinish,
    sessionId,
}) {
    const styles = Styling();
    const [insightsOpen, setInsightsOpen] = useState(false);
    const [chatOpen, setChatOpen] = useState(false);
    const [insightsCache, setInsightsCache] = useState({});
    const cacheStudyGuide = useCallback((noteId, studyGuide) => {
        setInsightsCache((currentCache) => ({ ...currentCache, [noteId]: studyGuide }));
    }, []);

    return (
        <div className={`mx-auto flex min-h-dvh w-full max-w-7xl flex-col overflow-x-hidden p-2 sm:p-4 lg:h-dvh lg:max-h-dvh lg:min-h-0 lg:overflow-hidden ${styles.primaryText}`}>
            <section className="mx-auto grid min-h-0 w-full max-w-[1500px] gap-3 lg:h-full lg:flex-1 lg:grid-cols-[18rem_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)] lg:overflow-hidden">
                <aside
                    className={`min-w-0 w-full rounded-2xl border p-2 ${styles.border} ${styles.secondaryBg} lg:h-full lg:min-h-0 lg:overflow-hidden`}
                    aria-label="Pomodoro timer and controls"
                >
                    <div className="focus-session-scroll p-2 lg:h-full lg:min-h-0 lg:overflow-x-hidden lg:overflow-y-auto">
                        <div className={`mb-3 border-b pb-3 ${styles.border}`}>
                            <h2 className="truncate text-lg font-semibold">{notebook.name}</h2>
                            <p className={`mt-1 text-sm ${styles.secondaryText}`}>
                                {notes.length} {notes.length === 1 ? "note" : "notes"} in this focus session
                            </p>
                        </div>

                        <FocusTimer
                            remaining={timer.remaining}
                            progress={timer.progress}
                            phase={phase}
                            studyMinutes={studyMinutes}
                            breakMinutes={breakMinutes}
                        />

                        <div className="mt-3">
                            <StudyControls
                                phase={phase}
                                running={timer.running}
                                onPause={timer.pause}
                                onResume={timer.resume}
                                onFinish={onFinish}
                                onChat={() => setChatOpen(true)}
                                onInsights={() => setInsightsOpen((open) => !open)}
                                insightsOpen={insightsOpen}
                            />
                        </div>

                        <div className="mt-4 px-1 pb-2">
                            <MotivationalQuote sessionId={sessionId} />
                        </div>
                    </div>
                </aside>

                <section
                    className={`min-h-[40dvh] min-w-0 w-full rounded-2xl border p-2 ${styles.border} ${styles.secondaryBg} lg:h-full lg:min-h-0 lg:overflow-hidden`}
                    aria-label="Study materials"
                >
                    <div className="focus-session-scroll rounded-xl px-1 lg:h-full lg:min-h-0 lg:overflow-x-hidden lg:overflow-y-auto">
                        <StudyMaterials notes={notes} />
                    </div>
                </section>
            </section>

            {insightsOpen && (
                <FocusInsightsModal
                    apiRequest={apiRequest}
                    notebookName={notebook.name}
                    notes={notes}
                    insightsCache={insightsCache}
                    onInsightGenerated={cacheStudyGuide}
                    onClose={() => setInsightsOpen(false)}
                />
            )}

            <FinnieFocusChat
                key={sessionId}
                apiRequest={apiRequest}
                notebookId={notebook.id || notebook._id}
                notes={notes}
                open={chatOpen}
                onClose={() => setChatOpen(false)}
            />
        </div>
    );
}
