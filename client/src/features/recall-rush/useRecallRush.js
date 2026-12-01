import { useCallback, useEffect, useRef, useState } from "react";
import { useBlocker, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import { useAuth } from "../../auth/AuthContext";

function mergeAttemptHistory(attempts, legacyAttempts) {
    return [
        ...attempts,
        ...legacyAttempts.map((attempt) => ({ ...attempt, sourceType: "legacy" })),
    ].sort((first, second) => new Date(second.completedAt) - new Date(first.completedAt));
}

export function useRecallRush() {
    const { noteId } = useParams();
    const { apiRequest } = useAuth();
    const [notes, setNotes] = useState([]);
    const [note, setNote] = useState(null);
    const [history, setHistory] = useState([]);
    const [session, setSession] = useState(null);
    const [preparedSession, setPreparedSession] = useState(null);
    const [loadError, setLoadError] = useState("");
    const [loading, setLoading] = useState(true);
    const [startingAttempt, setStartingAttempt] = useState(false);
    const [startCooldownSeconds, setStartCooldownSeconds] = useState(0);
    const [preparationProgress, setPreparationProgress] = useState(0);
    const [discardingSession, setDiscardingSession] = useState(false);
    const [saveError, setSaveError] = useState("");
    const [saveState, setSaveState] = useState("idle");
    const [now, setNow] = useState(0);
    const [answerInput, setAnswerInput] = useState("");
    const [gradingAnswer, setGradingAnswer] = useState(false);
    const [gradingError, setGradingError] = useState("");
    const [leaveError, setLeaveError] = useState("");
    const saveInFlightRef = useRef(false);
    const startInFlightRef = useRef(false);
    const submissionInFlightRef = useRef(false);
    const timeoutQuestionRef = useRef(null);
    const blocker = useBlocker(Boolean((session && !session.status) || preparedSession));
    const active = Boolean(session && !session.status);
    const questionIndex = session?.questionIndices[session.currentIndex];
    const currentQuestion = Number.isInteger(questionIndex) ? session?.questions?.[questionIndex] : null;
    const currentResponse = session?.responses.find((item) => item.questionIndex === questionIndex);
    const elapsedSeconds = session
        ? Math.min(
            session.questionIndices.length * 60,
            (session.timeUsedSeconds || 0) +
                (currentResponse
                    ? 0
                    : Math.min(60, Math.max(0, Math.floor((now - session.questionStartedAt) / 1000))))
        )
        : 0;
    const remainingSeconds = session
        ? Math.max(0, 60 - Math.floor((now - session.questionStartedAt) / 1000))
        : 0;
    const questionTimeExpired = remainingSeconds === 0;
    const correctCount = session?.responses.filter((item) => item.isCorrect).length || 0;

    useEffect(() => {
        if (startCooldownSeconds <= 0) return undefined;
        const timer = window.setTimeout(() => {
            setStartCooldownSeconds((remaining) => Math.max(0, remaining - 1));
        }, 1000);
        return () => window.clearTimeout(timer);
    }, [startCooldownSeconds]);

    useEffect(() => {
        let mounted = true;
        const load = async () => {
            setLoading(true);
            setLoadError("");
            if (!noteId) setNote(null);
            try {
                if (noteId) {
                    const [response, attemptHistory, legacyHistory] = await Promise.all([
                        apiRequest(`/recall-rush/notes/${encodeURIComponent(noteId)}`),
                        apiRequest("/recall-rush/history"),
                        apiRequest("/study-materials/recall-rush/history"),
                    ]);
                    if (mounted) {
                        setNote(response.note);
                        setHistory(mergeAttemptHistory(
                            attemptHistory.attempts || [],
                            legacyHistory.attempts || [],
                        ));
                    }
                } else {
                    const [response, legacyHistory] = await Promise.all([
                        apiRequest("/recall-rush/notes"),
                        apiRequest("/study-materials/recall-rush/history"),
                    ]);
                    if (mounted) {
                        setNotes(response.notes || []);
                        setHistory(mergeAttemptHistory(
                            response.attempts || [],
                            legacyHistory.attempts || [],
                        ));
                    }
                }
            } catch (error) {
                if (mounted) setLoadError(error.message);
            } finally {
                if (mounted) setLoading(false);
            }
        };
        load();
        return () => { mounted = false; };
    }, [apiRequest, noteId]);

    const persistAttempt = useCallback(async (attemptSession, status, deferFinalize = false, keepalive = false) => {
        if (!note || saveInFlightRef.current) return false;
        saveInFlightRef.current = true;
        const currentQuestionIndex = attemptSession.questionIndices[attemptSession.currentIndex];
        const currentQuestionAnswered = attemptSession.responses.some((item) => item.questionIndex === currentQuestionIndex);
        const currentQuestionSeconds = attemptSession.status || currentQuestionAnswered
            ? 0
            : Math.min(60, Math.max(0, Math.floor((Date.now() - attemptSession.questionStartedAt) / 1000)));
        const timeUsedSeconds = Math.min(
            attemptSession.questionIndices.length * 60,
            (attemptSession.timeUsedSeconds || 0) + currentQuestionSeconds
        );
        const finalized = { ...attemptSession, status, timeUsedSeconds };
        if (!deferFinalize) setSession(finalized);
        setSaveState("saving");
        setSaveError("");
        const payload = {
            sessionId: attemptSession.sessionId,
            questionIndices: attemptSession.questionIndices,
            timeUsedSeconds,
            remainingLives: attemptSession.lives,
            status,
        };
        try {
            const { attempt } = await apiRequest(
                `/recall-rush/notes/${encodeURIComponent(note.id)}/attempts`,
                { method: "POST", body: JSON.stringify(payload), keepalive }
            );
            setHistory((current) => [
                attempt,
                ...current.filter((item) => item.sessionId !== attempt.sessionId),
            ]);
            if (deferFinalize) setSession(finalized);
            setSaveState("saved");
            return true;
        } catch (error) {
            setSaveError(error.message);
            setSaveState("error");
            return false;
        } finally {
            saveInFlightRef.current = false;
        }
    }, [apiRequest, note]);

    const recordQuestionAnswer = useCallback(async (attemptSession, itemIndex, submittedAnswer, timedOut = false) => {
        if (submissionInFlightRef.current || attemptSession.responses.some((item) => item.questionIndex === itemIndex)) return;
        submissionInFlightRef.current = true;
        if (timedOut) timeoutQuestionRef.current = itemIndex;
        setGradingAnswer(true);
        setGradingError("");
        const questionSeconds = timedOut
            ? 60
            : Math.min(60, Math.max(0, Math.floor((Date.now() - attemptSession.questionStartedAt) / 1000)));
        try {
            const { answer: gradedAnswer } = await apiRequest(
                `/recall-rush/notes/${encodeURIComponent(note.id)}/sessions/${encodeURIComponent(attemptSession.sessionId)}/answer`,
                {
                    method: "POST",
                    body: JSON.stringify({ questionIndex: itemIndex, answer: submittedAnswer }),
                }
            );
            const response = {
                ...gradedAnswer,
                answer: gradedAnswer.submittedAnswer,
            };
            const updated = {
                ...attemptSession,
                lives: gradedAnswer.isCorrect ? attemptSession.lives : attemptSession.lives - 1,
                timeUsedSeconds: Math.min(
                    attemptSession.questionIndices.length * 60,
                    (attemptSession.timeUsedSeconds || 0) + questionSeconds
                ),
                responses: [...attemptSession.responses, response],
            };
            setAnswerInput("");
            setSession(updated);
            if (timedOut) timeoutQuestionRef.current = null;
            if (updated.lives === 0) {
                void persistAttempt(updated, "out-of-lives");
            } else if (timedOut && attemptSession.currentIndex === attemptSession.questionIndices.length - 1) {
                void persistAttempt(updated, "completed");
            } else if (timedOut) {
                setSession({
                    ...updated,
                    currentIndex: attemptSession.currentIndex + 1,
                    questionStartedAt: Date.now(),
                });
            }
        } catch (error) {
            setGradingError(error.message);
        } finally {
            submissionInFlightRef.current = false;
            setGradingAnswer(false);
        }
    }, [apiRequest, note, persistAttempt]);

    const discardSessionRequest = useCallback(async (targetSession, keepalive = false) => {
        if (!targetSession || !note) {
            throw new Error("The Recall Rush session could not be identified.");
        }
        await apiRequest(
            `/recall-rush/notes/${encodeURIComponent(note.id)}/sessions/${encodeURIComponent(targetSession.sessionId)}`,
            { method: "DELETE", keepalive }
        );
    }, [apiRequest, note]);

    useEffect(() => {
        if (!active) return undefined;
        const timer = window.setInterval(() => {
            const currentTime = Date.now();
            setNow(currentTime);
            if (
                !gradingAnswer &&
                !currentResponse &&
                currentTime >= session.questionStartedAt + 60_000 &&
                timeoutQuestionRef.current !== questionIndex
            ) {
                void recordQuestionAnswer(session, questionIndex, "", true);
            }
        }, 250);
        const warnBeforeUnload = (event) => {
            event.preventDefault();
            event.returnValue = "";
        };
        const discardUnfinishedSession = () => {
            if (saveInFlightRef.current) return;
            void discardSessionRequest(session, true).catch((error) => {
                console.error("Could not discard unfinished Recall Rush session on page exit:", error.message);
            });
        };
        window.addEventListener("beforeunload", warnBeforeUnload);
        window.addEventListener("pagehide", discardUnfinishedSession);
        return () => {
            window.clearInterval(timer);
            window.removeEventListener("beforeunload", warnBeforeUnload);
            window.removeEventListener("pagehide", discardUnfinishedSession);
        };
    }, [active, currentResponse, discardSessionRequest, gradingAnswer, questionIndex, recordQuestionAnswer, session]);

    const startAttempt = useCallback(async () => {
        if (!note || startInFlightRef.current || startCooldownSeconds > 0) return;
        startInFlightRef.current = true;
        setStartingAttempt(true);
        setPreparationProgress(5);
        setLoadError("");
        const progressTimer = window.setInterval(() => {
            setPreparationProgress((progress) => Math.min(
                92,
                progress + (progress < 45 ? 4 : progress < 75 ? 2 : 1)
            ));
        }, 300);
        try {
            const { session: savedSession } = await apiRequest(
                `/recall-rush/notes/${encodeURIComponent(note.id)}/sessions`,
                {
                    method: "POST",
                    body: JSON.stringify({}),
                }
            );
            saveInFlightRef.current = false;
            setSaveError("");
            setSaveState("idle");
            setAnswerInput("");
            setGradingError("");
            setPreparedSession({
                ...savedSession,
                responses: savedSession.responses || [],
                status: "",
            });
            setPreparationProgress(100);
        } catch (error) {
            const retryAfterSeconds = Math.max(0, Math.ceil(Number(error.retryAfterSeconds) || 0));
            if (retryAfterSeconds > 0) setStartCooldownSeconds(retryAfterSeconds);
            toast.error(error.message || "Could not prepare Recall Rush. Please try again.");
            setPreparationProgress(0);
        } finally {
            window.clearInterval(progressTimer);
            startInFlightRef.current = false;
            setStartingAttempt(false);
        }
    }, [apiRequest, note, startCooldownSeconds]);

    const continuePreparedSession = useCallback(() => {
        if (!preparedSession) return;
        const startedAt = Date.now();
        setSession({
            ...preparedSession,
            startedAt,
            questionStartedAt: startedAt,
            timeUsedSeconds: 0,
            currentIndex: 0,
            lives: 10,
            responses: [],
            status: "",
        });
        setPreparedSession(null);
        setPreparationProgress(0);
        timeoutQuestionRef.current = null;
        setNow(startedAt);
        setLeaveError("");
    }, [preparedSession]);

    const cancelPreparedSession = useCallback(async () => {
        if (!preparedSession || discardingSession) return false;
        setDiscardingSession(true);
        setLoadError("");
        try {
            await discardSessionRequest(preparedSession);
            setPreparedSession(null);
            setPreparationProgress(0);
            return true;
        } catch (error) {
            setLoadError(error.message);
            return false;
        } finally {
            setDiscardingSession(false);
        }
    }, [discardSessionRequest, discardingSession, preparedSession]);

    const startFullAttempt = useCallback(() => startAttempt(), [startAttempt]);

    const submitAnswer = (event) => {
        event.preventDefault();
        if (!active || gradingAnswer || submissionInFlightRef.current || currentResponse || !currentQuestion || !answerInput.trim()) return;
        if (Date.now() >= session.questionStartedAt + 60_000) return;
        void recordQuestionAnswer(session, questionIndex, answerInput.trim());
    };

    const nextQuestion = () => {
        if (!session || !currentResponse) return;
        if (session.currentIndex === session.questionIndices.length - 1) {
            void persistAttempt(session, "completed");
            return;
        }
        setGradingError("");
        setSession({
            ...session,
            currentIndex: session.currentIndex + 1,
            questionStartedAt: Date.now(),
        });
    };

    const retryTimedOutQuestion = () => {
        if (session && Number.isInteger(questionIndex)) {
            void recordQuestionAnswer(session, questionIndex, "", true);
        }
    };

    const retrySave = () => {
        if (session?.status) void persistAttempt(session, session.status);
    };

    const confirmLeave = async () => {
        if (preparedSession) {
            setLeaveError("");
            const discarded = await cancelPreparedSession();
            if (discarded) blocker.proceed?.();
            else setLeaveError("The prepared questions could not be discarded. Stay on this page and try again.");
            return;
        }
        if (!session) return;
        setLeaveError("");
        setDiscardingSession(true);
        try {
            await discardSessionRequest(session);
            setSession(null);
            blocker.proceed?.();
        } catch (error) {
            setLeaveError(`Your unfinished challenge could not be discarded: ${error.message}`);
        } finally {
            setDiscardingSession(false);
        }
    };

    const cancelLeave = () => {
        setLeaveError("");
        blocker.reset?.();
    };

    return {
        active,
        answerInput,
        blocker,
        questionTimeExpired,
        cancelLeave,
        confirmLeave,
        correctCount,
        currentQuestion,
        currentResponse,
        cancelPreparedSession,
        continuePreparedSession,
        discardingSession,
        elapsedSeconds,
        gradingAnswer,
        gradingError,
        history,
        leaveError,
        loading,
        loadError,
        note,
        notes,
        preparationProgress,
        preparedSession,
        remainingSeconds,
        retrySave,
        retryTimedOutQuestion,
        saveError,
        saveState,
        session,
        setAnswerInput,
        startingAttempt,
        startCooldownSeconds,
        startFullAttempt,
        submitAnswer,
        nextQuestion,
    };
}
