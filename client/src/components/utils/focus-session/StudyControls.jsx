import { Brain, MessageCircle, Pause, Play, Square } from "lucide-react";
import Styling from "../../theme/Styling";

export default function StudyControls({
    phase,
    running,
    onPause,
    onResume,
    onFinish,
    onChat,
    onInsights,
    insightsOpen,
}) {
    const styles = Styling();
    const phaseLabel = phase === "study" ? "study" : "break";
    const timerLabel = running ? "Pause" : "Resume";

    return (
        <div className="flex flex-col items-start gap-2">
            <button
                type="button"
                onClick={running ? onPause : onResume}
                className={`inline-flex min-h-11 w-full items-center justify-start gap-2 rounded-lg px-3 py-2 text-sm font-semibold ${styles.buttonPrimary}`}
            >
                {running ? <Pause className="h-4 w-4 shrink-0" /> : <Play className="h-4 w-4 shrink-0" />}
                {timerLabel} {phaseLabel}
            </button>
            <button
                type="button"
                onClick={onFinish}
                className={`inline-flex min-h-11 w-full items-center justify-start gap-2 rounded-lg px-3 py-2 text-sm ${styles.buttonDanger}`}
            >
                <Square className="h-4 w-4 shrink-0" />
                Finish session
            </button>
            <button
                type="button"
                onClick={onChat}
                className={`inline-flex min-h-11 w-full items-center justify-start gap-2 rounded-lg px-3 py-2 text-sm font-semibold ${styles.buttonFrost}`}
            >
                <MessageCircle className="h-4 w-4 shrink-0 text-blue-500" />
                Chat with Finnie
            </button>
            <button
                type="button"
                onClick={onInsights}
                aria-expanded={insightsOpen}
                className={`inline-flex min-h-11 w-full items-center justify-start gap-2 rounded-lg px-3 py-2 text-sm font-semibold ${insightsOpen ? styles.studySelected : styles.buttonFrost}`}
            >
                <Brain className="h-4 w-4 shrink-0 text-violet-500" />
                Finnie Insights
            </button>
        </div>
    );
}
