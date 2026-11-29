import { useCallback, useEffect, useRef, useState } from "react";
import { useBlocker, useParams } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";
import { getRecallChallenge, shuffleQuestionIndices } from "./recallRushHelpers";

export function useRecallRush() {
    const { materialId } = useParams();
    const { apiRequest } = useAuth();
    const [materials, setMaterials] = useState([]);
    const [material, setMaterial] = useState(null);
    const [history, setHistory] = useState([]);
    const [session, setSession] = useState(null);
    const [loadError, setLoadError] = useState("");
    const [loading, setLoading] = useState(true);
    const [saveError, setSaveError] = useState("");
    const [saveState, setSaveState] = useState("idle");
    const [now, setNow] = useState(0);
    const [answerInput, setAnswerInput] = useState("");
    const [gradingAnswer, setGradingAnswer] = useState(false);
    const [gradingError, setGradingError] = useState("");
    const [leaveError, setLeaveError] = useState("");
    const previousOrderRef = useRef([]);
    const saveInFlightRef = useRef(false);
    const blocker = useBlocker(Boolean(session && !session.status));
    const active = Boolean(session && !session.status);
    const currentIndex = session?.questionIndices[session.currentIndex];
    const currentCard = Number.isInteger(currentIndex) ? material?.cards[currentIndex] : null;
    const currentChallenge = currentCard ? getRecallChallenge(currentCard) : null;
    const currentResponse = session?.responses.find((item) => item.cardIndex === currentIndex);
    const elapsedSeconds = session
        ? Math.min(
            session.questionIndices.length * 60,
            Math.floor((now - session.startedAt) / 1000)
        )
        : 0;
    const remainingSeconds = session
        ? Math.max(0, session.questionIndices.length * 60 - elapsedSeconds)
        : 0;
    const correctCount = session?.responses.filter((item) => item.isCorrect).length || 0;

    useEffect(() => {
        let mounted = true;
        const load = async () => {
            setLoading(true);
            setLoadError("");
            try {
                if (materialId) {
                    const [{ material: savedMaterial }, saved] = await Promise.all([
                        apiRequest(`/study-materials/${encodeURIComponent(materialId)}`),
                        apiRequest(`/study-materials/${encodeURIComponent(materialId)}/recall-rush-attempts`),
                    ]);
                    if (savedMaterial.type !== "flashcards") {
                        throw new Error("Recall Rush is available for flashcard sets only.");
                    }
                    if (mounted) {
                        setMaterial(savedMaterial);
                        setHistory(saved.attempts || []);
                    }
                } else {
                    const [deckResponse, historyResponse] = await Promise.all([
                        apiRequest("/study-materials?type=flashcards"),
                        apiRequest("/study-materials/recall-rush/history"),
                    ]);
                    if (mounted) {
                        setMaterials(deckResponse.materials || []);
                        setHistory(historyResponse.attempts || []);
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
    }, [apiRequest, materialId]);

    const persistAttempt = useCallback(async (attemptSession, status, deferFinalize = false) => {
        if (!material || saveInFlightRef.current) return false;
        saveInFlightRef.current = true;
        const timeUsedSeconds = Math.min(
            attemptSession.questionIndices.length * 60,
            Math.max(0, Math.floor((Date.now() - attemptSession.startedAt) / 1000))
        );
        const finalized = { ...attemptSession, status, timeUsedSeconds };
        if (!deferFinalize) setSession(finalized);
        setSaveState("saving");
        setSaveError("");
        const payload = {
            sessionId: attemptSession.sessionId,
            questionIndices: attemptSession.questionIndices,
            answers: attemptSession.responses.map(({ cardIndex, answer }) => ({ cardIndex, answer })),
            timeUsedSeconds,
            remainingLives: attemptSession.lives,
            status,
        };
        try {
            const { attempt } = await apiRequest(
                `/study-materials/${encodeURIComponent(material.id)}/recall-rush-attempts`,
                { method: "POST", body: JSON.stringify(payload) }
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
    }, [apiRequest, material]);

    useEffect(() => {
        if (!active) return undefined;
        const timer = window.setInterval(() => {
            const currentTime = Date.now();
            setNow(currentTime);
            if (!gradingAnswer && currentTime >= session.startedAt + session.questionIndices.length * 60_000) {
                void persistAttempt(session, "time-up");
            }
        }, 250);
        const warnBeforeUnload = (event) => {
            event.preventDefault();
            event.returnValue = "";
        };
        window.addEventListener("beforeunload", warnBeforeUnload);
        return () => {
            window.clearInterval(timer);
            window.removeEventListener("beforeunload", warnBeforeUnload);
        };
    }, [active, gradingAnswer, persistAttempt, session]);

    const startAttempt = useCallback((questionIndices) => {
        if (!material || !questionIndices.length) return;
        const orderPositions = shuffleQuestionIndices(questionIndices.length, previousOrderRef.current);
        const order = orderPositions.map((position) => questionIndices[position]);
        previousOrderRef.current = orderPositions;
        saveInFlightRef.current = false;
        setSaveError("");
        setSaveState("idle");
        setAnswerInput("");
        setGradingError("");
        setSession({
            sessionId: crypto.randomUUID(),
            questionIndices: order,
            currentIndex: 0,
            startedAt: Date.now(),
            lives: 10,
            responses: [],
            status: "",
        });
        setNow(Date.now());
        setLeaveError("");
    }, [material]);

    const startFullAttempt = useCallback(() => {
        if (material?.cards.length) startAttempt(material.cards.map((_, index) => index));
    }, [material, startAttempt]);

    const startRetry = useCallback((attempt) => {
        const missed = attempt.answers.filter((answer) => !answer.isCorrect).map((answer) => answer.cardIndex);
        if (missed.length) startAttempt(missed);
    }, [startAttempt]);

    const submitAnswer = async (event) => {
        event.preventDefault();
        if (!active || gradingAnswer || currentResponse || !currentChallenge || !answerInput.trim()) return;
        if (Date.now() >= session.startedAt + session.questionIndices.length * 60_000) return;
        const submittedAnswer = answerInput.trim();
        setGradingAnswer(true);
        setGradingError("");
        try {
            const { answer: gradedAnswer } = await apiRequest(
                `/study-materials/${encodeURIComponent(material.id)}/recall-rush-answer`,
                {
                    method: "POST",
                    body: JSON.stringify({
                        sessionId: session.sessionId,
                        questionIndices: session.questionIndices,
                        cardIndex: currentIndex,
                        answer: submittedAnswer,
                    }),
                }
            );
            const timeExpired = Date.now() >= session.startedAt + session.questionIndices.length * 60_000;
            const updated = {
                ...session,
                lives: gradedAnswer.isCorrect ? session.lives : session.lives - 1,
                responses: [
                    ...session.responses,
                    { cardIndex: currentIndex, answer: submittedAnswer, isCorrect: gradedAnswer.isCorrect },
                ],
            };
            setAnswerInput("");
            setSession(updated);
            if (updated.lives === 0) void persistAttempt(updated, "out-of-lives");
            else if (timeExpired) void persistAttempt(updated, "time-up");
        } catch (error) {
            setGradingError(error.message);
        } finally {
            setGradingAnswer(false);
        }
    };

    const nextQuestion = () => {
        if (!session || !currentResponse) return;
        if (session.currentIndex === session.questionIndices.length - 1) {
            void persistAttempt(session, "completed");
            return;
        }
        setSession({ ...session, currentIndex: session.currentIndex + 1 });
    };

    const retrySave = () => {
        if (session?.status) void persistAttempt(session, session.status);
    };

    const confirmLeave = async () => {
        if (!session) return;
        setLeaveError("");
        const saved = await persistAttempt(session, session.status || "abandoned", true);
        if (saved) blocker.proceed?.();
        else setLeaveError("Your attempt could not be saved. Stay on this page and try again.");
    };

    const cancelLeave = () => {
        setLeaveError("");
        blocker.reset?.();
    };

    return {
        active,
        answerInput,
        blocker,
        cancelLeave,
        confirmLeave,
        correctCount,
        currentChallenge,
        currentIndex,
        currentResponse,
        elapsedSeconds,
        gradingAnswer,
        gradingError,
        history,
        leaveError,
        loading,
        loadError,
        material,
        materials,
        remainingSeconds,
        retrySave,
        saveError,
        saveState,
        session,
        setAnswerInput,
        startFullAttempt,
        startRetry,
        submitAnswer,
        nextQuestion,
    };
}
