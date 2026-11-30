import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { useAuth } from "../../auth/AuthContext";
import Styling from "../../components/theme/Styling";

function plainText(html) {
    return String(html || "")
        .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
        .replace(/<\s*br\s*\/?>|<\/(p|div|li|h[1-6]|tr|blockquote)>/gi, "\n")
        .replace(/<[^>]*>/g, " ")
        .replace(/&nbsp;|&#160;/gi, " ")
        .replace(/&amp;/gi, "&")
        .replace(/&lt;/gi, "<")
        .replace(/&gt;/gi, ">")
        .replace(/&quot;/gi, '"')
        .replace(/&#39;|&apos;/gi, "'")
        .replace(/[ \t]+\n/g, "\n")
        .trim();
}

export default function FocusSessionPage() {
    const styles = Styling();
    const { apiRequest } = useAuth();
    const [notes, setNotes] = useState([]);
    const [selectedNoteId, setSelectedNoteId] = useState("");
    const [sourceType, setSourceType] = useState("full");
    const [guide, setGuide] = useState(null);
    const [guideLoading, setGuideLoading] = useState(false);
    const [guideError, setGuideError] = useState("");
    const [duration, setDuration] = useState(25);
    const [remaining, setRemaining] = useState(25 * 60);
    const [running, setRunning] = useState(false);
    const [completed, setCompleted] = useState(false);
    const [saveMessage, setSaveMessage] = useState("");
    const [saveError, setSaveError] = useState("");
    const sessionId = useRef("");
    const completionSaved = useRef(false);
    const selectedNote = notes.find((note) => note.id === selectedNoteId);

    useEffect(() => {
        let active = true;
        apiRequest("/notes").then(({ notes: savedNotes }) => {
            if (active) {
                setNotes(savedNotes || []);
                setSelectedNoteId(savedNotes?.[0]?.id || "");
            }
        }).catch((error) => active && setGuideError(error.message));
        return () => { active = false; };
    }, [apiRequest]);

    useEffect(() => {
        if (sourceType === "full" || !selectedNote) {
            setGuide(null);
            return undefined;
        }
        let active = true;
        setGuideLoading(true);
        setGuideError("");
        apiRequest(`/study-materials/study-guide/${encodeURIComponent(selectedNote.id)}`)
            .then(({ studyGuide }) => { if (active) setGuide(studyGuide); })
            .catch((error) => { if (active) setGuideError(error.message); })
            .finally(() => { if (active) setGuideLoading(false); });
        return () => { active = false; };
    }, [apiRequest, selectedNote?.id, sourceType]);

    useEffect(() => {
        if (!running) return undefined;
        const timer = window.setInterval(() => {
            setRemaining((current) => {
                if (current <= 1) {
                    setRunning(false);
                    setCompleted(true);
                    return 0;
                }
                return current - 1;
            });
        }, 1000);
        return () => window.clearInterval(timer);
    }, [running]);

    useEffect(() => {
        if (!completed || completionSaved.current || !selectedNoteId) return;
        completionSaved.current = true;
        apiRequest("/learning-activity/focus-session-completed", {
            method: "POST",
            body: JSON.stringify({
                noteId: selectedNoteId,
                sessionId: sessionId.current,
                durationMinutes: duration,
                timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
            }),
        }).then(() => setSaveMessage("Session saved to your learning activity."))
            .catch((error) => setSaveError(error.message || "Could not save this session."));
    }, [apiRequest, completed, duration, selectedNoteId]);

    const reset = () => {
        setRunning(false);
        setCompleted(false);
        completionSaved.current = false;
        sessionId.current = "";
        setRemaining(duration * 60);
        setSaveMessage("");
        setSaveError("");
    };

    const start = () => {
        if (!selectedNoteId || completed) return;
        if (!sessionId.current) sessionId.current = crypto.randomUUID();
        setRunning(true);
        setSaveError("");
    };

    const setSessionDuration = (value) => {
        const next = Math.min(120, Math.max(1, Number(value) || 1));
        setDuration(next);
        setRemaining(next * 60);
    };

    const content = sourceType === "full"
        ? selectedNote?.content
        : sourceType === "glossary" ? guide?.glossary : guide?.keyConcepts;

    return (
        <div className={`mx-auto w-full max-w-5xl space-y-6 ${styles.primaryText}`}>
            <header>
                <h1 className="font-serif text-3xl font-semibold sm:text-4xl">Focus session</h1>
                <p className={`mt-2 max-w-2xl text-sm ${styles.secondaryText}`}>Choose a note or generated study guide, set a focus duration, and keep your study session on track.</p>
            </header>

            <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
                <section className={`space-y-4 rounded-2xl border p-5 ${styles.border} ${styles.secondaryBg}`}>
                    <label className={`block text-sm font-medium ${styles.primaryText}`}>Study note
                        <select value={selectedNoteId} onChange={(event) => setSelectedNoteId(event.target.value)} className={`mt-1.5 w-full rounded-lg border px-3 py-2.5 ${styles.studyInput}`}>
                            {notes.length ? notes.map((note) => <option key={note.id} value={note.id}>{note.title}</option>) : <option value="">Create a note first</option>}
                        </select>
                    </label>
                    <label className={`block text-sm font-medium ${styles.primaryText}`}>Study material
                        <select value={sourceType} onChange={(event) => setSourceType(event.target.value)} className={`mt-1.5 w-full rounded-lg border px-3 py-2.5 ${styles.studyInput}`}>
                            <option value="full">Full note</option>
                            <option value="glossary">Glossary</option>
                            <option value="concepts">Key concepts</option>
                        </select>
                    </label>
                    {guideLoading ? <p role="status" className={`text-sm ${styles.secondaryText}`}>Preparing source-grounded study guide…</p>
                        : guideError ? <p role="alert" className={`rounded-lg border p-3 text-sm ${styles.studyDanger}`}>{guideError}</p>
                            : content && <article className={`max-h-[28rem] overflow-y-auto rounded-xl border p-4 text-sm leading-6 ${styles.border}`}>
                                {sourceType === "full" ? <div className="whitespace-pre-wrap">{plainText(content)}</div>
                                    : sourceType === "glossary" ? <dl className="space-y-3">{content.map((entry) => <div key={entry.term}><dt className="font-semibold">{entry.term}</dt><dd className={styles.secondaryText}>{entry.definition}</dd></div>)}</dl>
                                        : <ul className="space-y-3">{content.map((entry) => <li key={entry.title}><h2 className="font-semibold">{entry.title}</h2><p className={styles.secondaryText}>{entry.detail}</p></li>)}</ul>}
                            </article>}
                </section>

                <section className={`flex flex-col items-center justify-center rounded-2xl border p-6 text-center ${styles.border} ${styles.secondaryBg}`} aria-label="Focus session timer">
                    <label className={`text-sm font-medium ${styles.secondaryText}`}>Focus duration in minutes
                        <input type="number" min="1" max="120" value={duration} disabled={running || completed} onChange={(event) => setSessionDuration(event.target.value)} className={`mt-2 block w-24 rounded-lg border px-3 py-2 text-center ${styles.studyInput}`} />
                    </label>
                    <p className="mt-6 font-mono text-6xl font-semibold tabular-nums" aria-live="polite">{String(Math.floor(remaining / 60)).padStart(2, "0")}:{String(remaining % 60).padStart(2, "0")}</p>
                    <p className={`mt-2 text-sm ${styles.secondaryText}`}>{completed ? "Focus session complete" : running ? "Focus time" : "Ready when you are"}</p>
                    <div className="mt-6 flex gap-2">
                        {running ? <button type="button" onClick={() => setRunning(false)} className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 ${styles.buttonFrost}`}><Pause className="h-4 w-4" />Pause</button>
                            : <button type="button" disabled={!selectedNoteId || completed} onClick={start} className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 ${styles.buttonPrimary}`}><Play className="h-4 w-4" />Start</button>}
                        <button type="button" onClick={reset} className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 ${styles.buttonFrost}`}><RotateCcw className="h-4 w-4" />Reset</button>
                    </div>
                    {saveMessage && <p role="status" className="mt-4 text-sm text-green-600">{saveMessage}</p>}
                    {saveError && <p role="alert" className="mt-4 text-sm text-red-600">{saveError}</p>}
                </section>
            </div>
        </div>
    );
}
