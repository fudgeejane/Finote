import { useEffect, useMemo, useRef, useState } from "react";
import { useBlocker, useNavigate, useParams } from "react-router-dom";
import useDialogFocus from "../../components/utils/dialogs/useDialogFocus";
import { useAuth } from "../../auth/AuthContext";
import { isAnswerComplete, isAutomaticallyGradable, normalizeAnswer } from "./mockExamHelpers";

export function useMockExam() {
    const { materialId } = useParams();
    const navigate = useNavigate();
    const { apiRequest } = useAuth();
    const [loadState, setLoadState] = useState(null);
    const [progress, setProgress] = useState({
        materialId: null,
        answers: {},
        submitted: false,
    });
    const [confirmSubmit, setConfirmSubmit] = useState(false);
    const [leaveError, setLeaveError] = useState("");
    const [savingLeave, setSavingLeave] = useState(false);
    const [attempts, setAttempts] = useState([]);
    const [viewedAttemptKey, setViewedAttemptKey] = useState("");
    const [actionError, setActionError] = useState("");
    const [activeQuestion, setActiveQuestion] = useState(0);
    const confirmDialogRef = useRef(null);
    const leaveDialogRef = useRef(null);
    const submissionIdRef = useRef("");
    const [pendingSubmission, setPendingSubmission] = useState(null);
    const isCurrentMaterial = loadState?.materialId === materialId;
    const material = isCurrentMaterial ? loadState.material : null;
    const loading = !isCurrentMaterial || loadState.status === "loading";
    const error = isCurrentMaterial ? loadState.error : "";
    const answers = progress.materialId === materialId ? progress.answers : {};
    const submitted = progress.materialId === materialId && progress.submitted;
    const answeredCount = material
        ? material.questions.filter((question) =>
              isAnswerComplete(question, answers[question.id || question.prompt])
          ).length
        : 0;
    const currentQuestion = material?.questions[activeQuestion];
    const currentQuestionKey = currentQuestion?.id || currentQuestion?.prompt;
    const isCurrentQuestionAnswered = currentQuestion
        ? isAnswerComplete(currentQuestion, answers[currentQuestionKey])
        : false;
    const blocker = useBlocker(
        Boolean(material && !submitted && answeredCount > 0)
    );
    const gradableQuestions = useMemo(
        () => material?.questions.filter(isAutomaticallyGradable) || [],
        [material]
    );
    const correctCount = gradableQuestions.filter(
        (question) =>
            normalizeAnswer(answers[question.id || question.prompt]) ===
            normalizeAnswer(question.answer)
    ).length;
    const score = gradableQuestions.length
        ? Math.round((correctCount / gradableQuestions.length) * 100)
        : null;
    const viewedAttempt = attempts.find(
        (attempt, index) =>
            `${attempt.completedAt}-${index}` === viewedAttemptKey
    );
    const viewedAnswers = viewedAttempt?.answers || {};
    const viewedCorrectCount = gradableQuestions.filter((question) => {
        const key = question.id || question.prompt;
        return (
            normalizeAnswer(viewedAnswers[key]) ===
            normalizeAnswer(question.answer)
        );
    }).length;
    const displayScore = viewedAttempt ? viewedAttempt.score : score;
    const displayCorrectCount = viewedAttempt
        ? viewedCorrectCount
        : correctCount;

    useDialogFocus(
        confirmDialogRef,
        () => setConfirmSubmit(false),
        false,
        confirmSubmit
    );
    useDialogFocus(
        leaveDialogRef,
        () => blocker.reset?.(),
        false,
        blocker.state === "blocked"
    );

    useEffect(() => {
        if (!material || submitted || answeredCount === 0) return undefined;
        const warnBeforeUnload = (event) => {
            event.preventDefault();
            event.returnValue = "";
        };
        window.addEventListener("beforeunload", warnBeforeUnload);
        return () =>
            window.removeEventListener("beforeunload", warnBeforeUnload);
    }, [answeredCount, material, submitted]);

    useEffect(() => {
        let active = true;
        apiRequest(`/study-materials/${encodeURIComponent(materialId)}`)
            .then(async ({ material: savedMaterial }) => {
                if (!active) return;
                if (savedMaterial.type !== "mock-exams") {
                    setLoadState({
                        materialId,
                        status: "error",
                        material: null,
                        error: "This saved item is not a mock exam.",
                    });
                    return;
                }
                setLoadState({
                    materialId,
                    status: "success",
                    material: savedMaterial,
                    error: "",
                });
                const saved = await apiRequest(
                    `/study-materials/${encodeURIComponent(materialId)}/progress`
                );
                setProgress({
                    materialId,
                    answers: saved.state?.answers || {},
                    submitted: Boolean(saved.state?.submitted),
                });
                setAttempts(saved.attempts || []);
            })
            .catch((loadError) => {
                if (active)
                    setLoadState({
                        materialId,
                        status: "error",
                        material: null,
                        error: loadError.message,
                    });
            });
        return () => {
            active = false;
        };
    }, [apiRequest, materialId]);

    useEffect(() => {
        if (!material || progress.materialId !== materialId || submitted)
            return;
        const timer = setTimeout(() => {
            apiRequest(
                `/study-materials/${encodeURIComponent(materialId)}/progress`,
                {
                    method: "PUT",
                    body: JSON.stringify({ state: progress }),
                }
            ).catch(() => {});
        }, 400);
        return () => clearTimeout(timer);
    }, [apiRequest, material, materialId, progress, submitted]);

    const setAnswer = (question, value) => {
        const key = question.id || question.prompt;
        setProgress((current) => ({
            materialId,
            answers: {
                ...(current.materialId === materialId ? current.answers : {}),
                [key]: value,
            },
            submitted: false,
        }));
    };

    const submitExam = async () => {
        const next = {
            materialId,
            answers,
            submitted: true,
        };
        setProgress(next);
        apiRequest(
            `/study-materials/${encodeURIComponent(materialId)}/progress`,
            {
                method: "PUT",
                body: JSON.stringify({ state: next }),
            }
        ).catch(() => {});
        const submissionId = submissionIdRef.current || crypto.randomUUID();
        submissionIdRef.current = submissionId;
        const payload = { answers, submissionId, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC" };
        setPendingSubmission(payload);
        try {
            const { attempts: saved } = await apiRequest(`/study-materials/${encodeURIComponent(materialId)}/attempts`, { method: "POST", body: JSON.stringify(payload) });
            setAttempts(saved || []);
            setPendingSubmission(null);
            submissionIdRef.current = "";
            setActionError("");
        } catch (saveError) { setActionError(saveError.message); }
        setConfirmSubmit(false);
    };

    const requestSubmit = () => {
        if (answeredCount < material.questions.length) setConfirmSubmit(true);
        else submitExam();
    };

    const goToQuestion = (index) => {
        setActiveQuestion(index);
    };

    const retake = () => {
        submissionIdRef.current = "";
        setActiveQuestion(0);
        setViewedAttemptKey("");
        setProgress({ materialId, answers: {}, submitted: false });
        window.scrollTo({
            top: 0,
            behavior: window.matchMedia("(prefers-reduced-motion: reduce)")
                .matches
                ? "auto"
                : "smooth",
        });
    };

    const confirmLeave = async () => {
        setLeaveError("");
        setSavingLeave(true);
        try {
            await apiRequest(
                `/study-materials/${encodeURIComponent(materialId)}/progress`,
                {
                    method: "PUT",
                    body: JSON.stringify({ state: progress }),
                }
            );
            blocker.proceed?.();
        } catch (saveError) {
            setLeaveError(`Could not save your answers: ${saveError.message}`);
        } finally {
            setSavingLeave(false);
        }
    };

    const makeFlashcards = async () => {
        setActionError("");
        try {
            const { material: cards } = await apiRequest(
                `/study-materials/${encodeURIComponent(materialId)}/missed-flashcards`,
                { method: "POST", body: JSON.stringify({ answers }) }
            );
            navigate(`/flashcards/${encodeURIComponent(cards.id)}`);
        } catch (requestError) {
            setActionError(requestError.message);
        }
    };

    const updateExamDetails = async (changes) => {
        const { material: updated } = await apiRequest(
            `/study-materials/${encodeURIComponent(materialId)}`,
            { method: "PATCH", body: JSON.stringify(changes) }
        );
        setLoadState((current) => current?.materialId === materialId
            ? { ...current, material: updated }
            : current);
        return updated;
    };


    return { actionError, activeQuestion, answeredCount, answers, apiRequest, attempts, blocker, confirmDialogRef, confirmLeave, confirmSubmit, displayCorrectCount, displayScore, error, goToQuestion, gradableQuestions, isCurrentQuestionAnswered, leaveDialogRef, leaveError, loading, makeFlashcards, material, materialId, pendingSubmission, requestSubmit, retake, savingLeave, setActionError, setAnswer, setAttempts, setConfirmSubmit, setPendingSubmission, setViewedAttemptKey, submissionIdRef, submitExam, submitted, updateExamDetails, viewedAnswers, viewedAttempt, viewedAttemptKey };
}
