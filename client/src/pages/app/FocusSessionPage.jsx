import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import toast from "../../components/utils/shared/toast.js";
import { useAuth } from "../../auth/AuthContext";
import { useBlocker } from "react-router-dom";
import Styling from "../../components/theme/Styling";
import FocusSetup from "../../components/utils/focus-session/FocusSetup";
import SessionConfirmationModal from "../../components/utils/focus-session/SessionConfirmationModal";
import DurationSettingsModal from "../../components/utils/focus-session/DurationSettingsModal";
import StudyWorkspace from "../../components/utils/focus-session/StudyWorkspace";
import BreakScreen from "../../components/utils/focus-session/BreakScreen";
import SessionExitModal from "../../components/utils/focus-session/SessionExitModal";
import useFocusSession, { useFocusSessionMode } from "../../features/focus-session/hooks/useFocusSession";
import useFocusTimer from "../../features/focus-session/hooks/useFocusTimer";
import { getActualStudySeconds, normalizeDurationParts, validateDurationParts } from "../../features/focus-session/utils/focusSessionUtils";

function makeSessionId() {
    if (typeof globalThis.crypto?.randomUUID === "function") {
        return globalThis.crypto.randomUUID();
    }

    return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

const STUDY_PHASE = "study";
const BREAK_PHASE = "break";
const DEFAULT_STUDY = { hours: 0, minutes: 25 };
const DEFAULT_BREAK = { hours: 0, minutes: 5 };

function durationPartsFromMinutes(minutes, fallback) {
    const safeMinutes = Number.isInteger(minutes) && minutes > 0
        ? minutes
        : fallback.hours * 60 + fallback.minutes;
    return {
        hours: Math.floor(safeMinutes / 60),
        minutes: safeMinutes % 60,
    };
}

function hasValidFocusSettings(settings) {
    if (
        !Number.isInteger(settings?.studyMinutes) ||
        !Number.isInteger(settings?.breakMinutes)
    ) {
        return false;
    }

    return validateDurationParts(
        durationPartsFromMinutes(settings.studyMinutes, DEFAULT_STUDY),
        durationPartsFromMinutes(settings.breakMinutes, DEFAULT_BREAK),
    ).valid;
}

function getFocusSettings(settings) {
    if (!hasValidFocusSettings(settings)) {
        return { study: DEFAULT_STUDY, breakTime: DEFAULT_BREAK };
    }

    const study = durationPartsFromMinutes(settings?.studyMinutes, DEFAULT_STUDY);
    const breakTime = durationPartsFromMinutes(settings?.breakMinutes, DEFAULT_BREAK);
    return { study, breakTime };
}

export default function FocusSessionPage() {
    const styles = Styling();
    const { apiRequest, user, setUser } = useAuth();
    const sessionData = useFocusSession(apiRequest);
    const { setActive } = useFocusSessionMode();

    const { study, breakTime } = getFocusSettings(user?.focusSessionSettings);
    const [timeConfigOpen, setTimeConfigOpen] = useState(false);
    const [settingsSaving, setSettingsSaving] = useState(false);
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [exitOpen, setExitOpen] = useState(false);
    const [activeSession, setActiveSession] = useState(null);
    const [phase, setPhase] = useState(STUDY_PHASE);
    const [cycle, setCycle] = useState(0);

    const finishRequestStartedRef = useRef(false);
    const navigationConfirmedRef = useRef(false);
    const validation = validateDurationParts(study, breakTime);
    const notebook = sessionData.selectedNotebook;
    const navigationBlocker = useBlocker(({ currentLocation, nextLocation }) =>
        Boolean(activeSession) &&
        !navigationConfirmedRef.current &&
        (
            currentLocation.pathname !== nextLocation.pathname ||
            currentLocation.search !== nextLocation.search ||
            currentLocation.hash !== nextLocation.hash
        )
    );

    useEffect(() => {
        setActive(Boolean(activeSession));
        return () => setActive(false);
    }, [activeSession, setActive]);

    const handleStudyComplete = useCallback(() => {
        setPhase(BREAK_PHASE);
    }, [setPhase]);

    const handleBreakComplete = useCallback(() => {
        setCycle((currentCycle) => currentCycle + 1);
        setPhase(STUDY_PHASE);
    }, [setCycle, setPhase]);

    const timer = useFocusTimer({
        durationSeconds: activeSession
            ? (phase === STUDY_PHASE
                ? activeSession.studyMinutes
                : activeSession.breakMinutes) * 60
            : 1,
        phaseKey: activeSession
            ? `${activeSession.id}-${phase}-${cycle}`
            : "inactive",
        autoStart: Boolean(activeSession),
        onComplete: phase === STUDY_PHASE
            ? handleStudyComplete
            : handleBreakComplete,
    });

    const configureNotebook = useCallback((notebookId) => {
        sessionData.setSelectedNotebookId(notebookId);
        setConfirmOpen(true);
    }, [sessionData, setConfirmOpen]);

    const saveTimeSettings = useCallback(async (nextStudy, nextBreakTime) => {
        const normalizedStudy = normalizeDurationParts(nextStudy);
        const normalizedBreak = normalizeDurationParts(nextBreakTime);
        const settings = {
            studyMinutes: normalizedStudy.hours * 60 + normalizedStudy.minutes,
            breakMinutes: normalizedBreak.hours * 60 + normalizedBreak.minutes,
        };

        setSettingsSaving(true);

        try {
            const response = await apiRequest("/users/focus-session-settings", {
                method: "PUT",
                body: JSON.stringify(settings),
            });
            if (!hasValidFocusSettings(response.settings)) {
                throw new Error("The server did not return the saved focus settings.");
            }

            setUser((currentUser) => currentUser
                ? { ...currentUser, focusSessionSettings: response.settings }
                : currentUser);
            setTimeConfigOpen(false);
            toast.success("Focus session settings saved.");
        } catch (error) {
            toast.error(error.message || "Could not save focus session settings.");
        } finally {
            setSettingsSaving(false);
        }
    }, [
        apiRequest,
        setSettingsSaving,
        setTimeConfigOpen,
        setUser,
    ]);

    const startSession = useCallback(() => {
        navigationConfirmedRef.current = false;
        setConfirmOpen(false);
        finishRequestStartedRef.current = false;
        setPhase(STUDY_PHASE);
        setCycle(0);
        setActiveSession({
            id: makeSessionId(),
            notebook,
            notes: sessionData.notes,
            studyMinutes: validation.studyMinutes,
            breakMinutes: validation.breakMinutes,
        });
    }, [
        notebook,
        sessionData.notes,
        setActiveSession,
        setConfirmOpen,
        setCycle,
        setPhase,
        validation.breakMinutes,
        validation.studyMinutes,
    ]);

    const finishSession = useCallback(async () => {
        if (!activeSession || finishRequestStartedRef.current) return;

        finishRequestStartedRef.current = true;
        const completedSession = activeSession;
        const studyDurationSeconds = completedSession.studyMinutes * 60;
        const actualStudySeconds = getActualStudySeconds({
            phase,
            completedBreaks: cycle,
            studyDurationSeconds,
            remainingSeconds: timer.remaining,
        });
        setExitOpen(false);
        setActiveSession(null);
        setPhase(STUDY_PHASE);
        setCycle(0);

        if (actualStudySeconds < 1) return;

        try {
            await apiRequest("/learning-activity/focus-session-completed", {
                method: "POST",
                body: JSON.stringify({
                    notebookId: completedSession.notebook.id || completedSession.notebook._id,
                    sessionId: completedSession.id,
                    durationSeconds: actualStudySeconds,
                    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
                }),
            });
        } catch (error) {
            toast.error(error.message || "The focus session ended, but its study time could not be recorded.");
        }
    }, [
        activeSession,
        apiRequest,
        cycle,
        phase,
        setActiveSession,
        setCycle,
        setExitOpen,
        setPhase,
        timer.remaining,
    ]);

    const openExitConfirmation = useCallback(() => {
        setExitOpen(true);
    }, [setExitOpen]);

    const closeExitConfirmation = useCallback(() => {
        setExitOpen(false);
    }, [setExitOpen]);

    const leaveSession = useCallback(() => {
        navigationBlocker.reset?.();
        finishRequestStartedRef.current = false;
        navigationConfirmedRef.current = false;
        setExitOpen(false);
        setActiveSession(null);
        setPhase(STUDY_PHASE);
        setCycle(0);
    }, [
        navigationBlocker,
        setActiveSession,
        setCycle,
        setExitOpen,
        setPhase,
    ]);

    useEffect(() => {
        const warnBeforeUnload = (event) => {
            if (!activeSession || navigationConfirmedRef.current) return;
            event.preventDefault();
            event.returnValue = "";
        };

        window.addEventListener("beforeunload", warnBeforeUnload);
        return () => window.removeEventListener("beforeunload", warnBeforeUnload);
    }, [activeSession]);

    const workspace = useMemo(() => {
        if (!activeSession) return null;

        if (phase === BREAK_PHASE) {
            return (
                <BreakScreen
                    timer={timer}
                />
            );
        }

        return (
            <StudyWorkspace
                apiRequest={apiRequest}
                notebook={activeSession.notebook}
                notes={activeSession.notes}
                timer={timer}
                phase={phase}
                studyMinutes={activeSession.studyMinutes}
                breakMinutes={activeSession.breakMinutes}
                onFinish={openExitConfirmation}
                sessionId={activeSession.id}
            />
        );
    }, [
        activeSession,
        apiRequest,
        openExitConfirmation,
        phase,
        timer,
    ]);

    if (activeSession) {
        return (
            <>
                {workspace}
                {(exitOpen || navigationBlocker.state === "blocked") && (
                    <SessionExitModal
                        onCancel={navigationBlocker.state === "blocked" ? navigationBlocker.reset : closeExitConfirmation}
                        onConfirm={navigationBlocker.state === "blocked" ? leaveSession : finishSession}
                        title={navigationBlocker.state === "blocked" ? "Leave this focus session?" : undefined}
                        description={navigationBlocker.state === "blocked" ? "Are you sure you want to go to another page? Your current focus session and temporary chat will end." : undefined}
                        confirmLabel={navigationBlocker.state === "blocked" ? "Leave session" : undefined}
                    />
                )}
            </>
        );
    }

    return (
        <>
            <div className={`mx-auto w-full ${styles.primaryText}`}>
                <FocusSetup
                    notebooks={sessionData.notebooks}
                    onSelectNotebook={configureNotebook}
                    onConfigureTime={() => {
                        setTimeConfigOpen(true);
                    }}
                    loading={sessionData.loading}
                    error={sessionData.error}
                />
            </div>

            {timeConfigOpen && (
                <DurationSettingsModal
                    study={study}
                    breakTime={breakTime}
                    saving={settingsSaving}
                    onCancel={() => setTimeConfigOpen(false)}
                    onSave={saveTimeSettings}
                />
            )}

            {confirmOpen && notebook && (
                <SessionConfirmationModal
                    notebook={notebook}
                    notesCount={sessionData.notes.length}
                    notesLoading={sessionData.notesLoading}
                    notesError={sessionData.notesError}
                    studyMinutes={validation.studyMinutes}
                    breakMinutes={validation.breakMinutes}
                    validation={validation}
                    onCancel={() => setConfirmOpen(false)}
                    onConfirm={startSession}
                />
            )}

        </>
    );
}
