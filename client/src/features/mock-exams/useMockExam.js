import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useBlocker, useNavigate, useParams } from "react-router-dom";
import useDialogFocus from "../../components/utils/dialogs/useDialogFocus";
import { useAuth } from "../../auth/AuthContext";
import { isAnswerComplete, isAnswerCorrect, isAutomaticallyGradable } from "./mockExamHelpers";

const EMPTY_ANSWERS = {};

function completedAttemptState(materialId, durationMinutes, attempt) {
    const completedAtValue = new Date(attempt.completedAt).getTime();
    const completedAt = Number.isFinite(completedAtValue) ? completedAtValue : Date.now();
    const timeSpentSeconds = Number.isFinite(attempt.timeSpentSeconds)
        ? attempt.timeSpentSeconds
        : 0;
    const startedAt = completedAt - timeSpentSeconds * 1000;

    return {
        materialId,
        answers: attempt.answers || {},
        submitted: true,
        startedAt,
        expiresAt: startedAt + durationMinutes * 60 * 1000,
        submittedAt: completedAt,
        submissionId: attempt.submissionId || "",
        timeSpentSeconds,
        timezone: "UTC",
    };
}

export function useMockExam() {
    const { materialId } = useParams();
    const navigate = useNavigate();
    const { apiRequest } = useAuth();
    const [loadState, setLoadState] = useState(null);
    const [progress, setProgress] = useState({
        materialId: null,
        answers: {},
        submitted: false,
        startedAt: null,
        expiresAt: null,
        submittedAt: null,
    });
    const [leaveError, setLeaveError] = useState("");
    const [savingLeave, setSavingLeave] = useState(false);
    const [attempts, setAttempts] = useState([]);
    const [retakeMaterialId, setRetakeMaterialId] = useState(null);
    const [viewedAttemptKey, setViewedAttemptKey] = useState("");
    const [actionError, setActionError] = useState("");
    const leaveDialogRef = useRef(null);
    const submissionIdRef = useRef("");
    const [pendingSubmission, setPendingSubmission] = useState(null);
    const [clockNow, setClockNow] = useState(0);
    const submissionInFlightRef = useRef(false);
    const isCurrentMaterial = loadState?.materialId === materialId;
    const material = isCurrentMaterial ? loadState.material : null;
    const loading = !isCurrentMaterial || loadState.status === "loading";
    const error = isCurrentMaterial ? loadState.error : "";
    const answers = progress.materialId === materialId ? progress.answers : EMPTY_ANSWERS;
    const submitted = progress.materialId === materialId && progress.submitted;
    const hasStarted = progress.materialId === materialId && Boolean(progress.startedAt);
    const isRetakeInProgress = !submitted && (
        retakeMaterialId === materialId || (hasStarted && attempts.length > 0)
    );
    const expiresAt = progress.materialId === materialId
        ? (typeof progress.expiresAt === "number" ? progress.expiresAt : Date.parse(progress.expiresAt))
        : NaN;
    const startedAt = progress.materialId === materialId
        ? (typeof progress.startedAt === "number" ? progress.startedAt : Date.parse(progress.startedAt))
        : NaN;
    const submittedAt = progress.materialId === materialId
        ? (typeof progress.submittedAt === "number" ? progress.submittedAt : Date.parse(progress.submittedAt))
        : NaN;
    const durationMinutes = material?.durationMinutes || 60;
    const remainingSeconds = hasStarted && !submitted
        ? Math.max(0, Math.ceil(((Number.isFinite(expiresAt) ? expiresAt : clockNow) - clockNow) / 1000))
        : 0;
    const timeUsedSeconds = hasStarted
        ? Math.min(
            durationMinutes * 60,
            Math.max(0, Math.floor(((submitted && Number.isFinite(submittedAt) ? submittedAt : clockNow) - startedAt) / 1000))
        )
        : 0;
    const answeredCount = material
        ? material.questions.filter((question) =>
              isAnswerComplete(question, answers[question.id || question.prompt])
          ).length
        : 0;
    const blocker = useBlocker(
        Boolean(material && hasStarted && !submitted)
    );
    const gradableQuestions = useMemo(
        () => material?.questions.filter(isAutomaticallyGradable) || [],
        [material]
    );
    const correctCount = gradableQuestions.filter(
        (question) => isAnswerCorrect(question, answers[question.id || question.prompt])
    ).length;
    const isFullyGradable = Boolean(material && gradableQuestions.length > 0 && gradableQuestions.length === material.questions.length);
    const score = isFullyGradable
        ? Math.round((correctCount / gradableQuestions.length) * 100)
        : null;
    const viewedAttempt = attempts.find(
        (attempt, index) =>
            `${attempt.completedAt}-${index}` === viewedAttemptKey
    );
    const viewedAnswers = viewedAttempt?.answers || {};
    const viewedCorrectCount = gradableQuestions.filter((question) => {
        const key = question.id || question.prompt;
        return isAnswerCorrect(question, viewedAnswers[key]);
    }).length;
    const displayScore = viewedAttempt ? viewedAttempt.score : score;
    const displayCorrectCount = viewedAttempt
        ? viewedCorrectCount
        : correctCount;
    const displayTimeUsedSeconds = viewedAttempt
        ? viewedAttempt.timeSpentSeconds
        : timeUsedSeconds;

    useDialogFocus(
        leaveDialogRef,
        () => blocker.reset?.(),
        false,
        blocker.state === "blocked"
    );

    useEffect(() => {
        if (!material || submitted || (!hasStarted && answeredCount === 0)) return undefined;
        const warnBeforeUnload = (event) => {
            event.preventDefault();
            event.returnValue = "";
        };
        window.addEventListener("beforeunload", warnBeforeUnload);
        return () =>
            window.removeEventListener("beforeunload", warnBeforeUnload);
    }, [answeredCount, hasStarted, material, submitted]);

    useEffect(() => {
        let active = true;
        submissionIdRef.current = "";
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
                const saved = await apiRequest(
                    `/study-materials/${encodeURIComponent(materialId)}/progress`
                );
                if (!active) return;
                const savedAttempts = saved.attempts || [];
                const latestAttempt = savedAttempts[savedAttempts.length - 1];
                const savedAnswers = saved.state?.answers || {};
                const hasUnfinishedRetake = Boolean(
                    !saved.state?.submitted &&
                    savedAttempts.length > 0 &&
                    (saved.state?.startedAt || Object.keys(savedAnswers).length > 0)
                );
                const progressState = hasUnfinishedRetake
                    ? completedAttemptState(
                        materialId,
                        savedMaterial.durationMinutes || 60,
                        latestAttempt
                    )
                    : saved.state || {};
                let restoreError = "";
                if (hasUnfinishedRetake) {
                    try {
                        await apiRequest(
                            `/study-materials/${encodeURIComponent(materialId)}/progress`,
                            {
                                method: "PUT",
                                body: JSON.stringify({ state: progressState }),
                            }
                        );
                    } catch (saveError) {
                        restoreError = `Could not restore the latest completed result: ${saveError.message}`;
                    }
                    if (!active) return;
                }
                const progressAnswers = progressState.answers || {};
                const rawStartedAt = progressState.startedAt
                    || (Object.keys(progressAnswers).length ? Date.now() : null);
                const savedStartedAt = typeof rawStartedAt === "number"
                    ? rawStartedAt
                    : rawStartedAt ? Date.parse(rawStartedAt) : null;
                const rawExpiresAt = progressState.expiresAt;
                const parsedExpiresAt = typeof rawExpiresAt === "number"
                    ? rawExpiresAt
                    : rawExpiresAt ? Date.parse(rawExpiresAt) : NaN;
                const savedExpiresAt = Number.isFinite(parsedExpiresAt)
                    ? parsedExpiresAt
                    : savedStartedAt
                        ? savedStartedAt + (savedMaterial.durationMinutes || 60) * 60 * 1000
                        : null;
                setLoadState({
                    materialId,
                    status: "success",
                    material: savedMaterial,
                    error: "",
                });
                setProgress({
                    materialId,
                    answers: progressAnswers,
                    submitted: Boolean(progressState.submitted),
                    startedAt: savedStartedAt,
                    submittedAt: progressState.submittedAt || null,
                    expiresAt: savedExpiresAt,
                });
                setAttempts(savedAttempts);
                setClockNow(Date.now());
                setActionError(restoreError);
                setRetakeMaterialId(null);
                setViewedAttemptKey("");
                const savedSubmissionId = progressState.submissionId;
                const attemptWasSaved = savedAttempts.some(
                    (attempt) => attempt.submissionId === savedSubmissionId
                );
                if (progressState.submitted && savedSubmissionId && !attemptWasSaved) {
                    submissionIdRef.current = savedSubmissionId;
                    setPendingSubmission({
                        answers: progressAnswers,
                        submissionId: savedSubmissionId,
                        timeSpentSeconds: progressState.timeSpentSeconds,
                        timezone: progressState.timezone || "UTC",
                    });
                    setActionError("Your exam was submitted, but the result could not be recorded. Retry submitting.");
                } else {
                    setPendingSubmission(null);
                }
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
        if (!material || progress.materialId !== materialId || submitted || savingLeave)
            return;
        const timer = setTimeout(() => {
            apiRequest(
                `/study-materials/${encodeURIComponent(materialId)}/progress`,
                {
                    method: "PUT",
                    body: JSON.stringify({ state: progress }),
                }
            ).catch((saveError) => {
                setActionError(`Could not save your exam progress: ${saveError.message}`);
            });
        }, 400);
        return () => clearTimeout(timer);
    }, [apiRequest, material, materialId, progress, savingLeave, submitted]);

    const setAnswer = (question, value) => {
        const key = question.id || question.prompt;
        setProgress((current) => ({
            ...current,
            materialId,
            answers: {
                ...(current.materialId === materialId ? current.answers : {}),
                [key]: value,
            },
            submitted: false,
        }));
    };

    const submitExam = useCallback(async () => {
        if (
            !material ||
            answeredCount < material.questions.length ||
            submissionInFlightRef.current ||
            submitted
        ) return;
        submissionInFlightRef.current = true;
        const finishedAt = Date.now();
        const examStartedAt = Number.isFinite(startedAt) ? startedAt : finishedAt;
        const timeSpentSeconds = Math.min(
            durationMinutes * 60,
            Math.max(0, Math.floor((finishedAt - examStartedAt) / 1000))
        );
        const submissionId = submissionIdRef.current || crypto.randomUUID();
        submissionIdRef.current = submissionId;
        const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
        const payload = { answers, submissionId, timeSpentSeconds, timezone };
        const next = {
            ...progress,
            materialId,
            answers,
            submitted: true,
            submittedAt: finishedAt,
            submissionId,
            timeSpentSeconds,
            timezone,
        };
        setProgress(next);
        setPendingSubmission(payload);
        let progressSaveMessage = "";
        try {
            await apiRequest(`/study-materials/${encodeURIComponent(materialId)}/progress`, {
                method: "PUT",
                body: JSON.stringify({ state: next }),
            });
        } catch (saveError) {
            progressSaveMessage = `Exam submitted, but your progress could not be saved: ${saveError.message}`;
        }
        try {
            const { attempts: saved } = await apiRequest(`/study-materials/${encodeURIComponent(materialId)}/attempts`, { method: "POST", body: JSON.stringify(payload) });
            setAttempts(saved || []);
            setPendingSubmission(null);
            submissionIdRef.current = "";
            setActionError(progressSaveMessage);
        } catch (saveError) { setActionError(saveError.message); }
        finally {
            submissionInFlightRef.current = false;
        }
    }, [answers, answeredCount, apiRequest, durationMinutes, material, materialId, progress, setActionError, setAttempts, setPendingSubmission, startedAt, submitted]);

    const startExam = () => {
        if (!material || hasStarted || submitted) return;
        const startedAt = Date.now();
        const expiresAt = startedAt + (material.durationMinutes || 60) * 60 * 1000;
        const next = {
            materialId,
            answers: {},
            submitted: false,
            startedAt,
            expiresAt,
            submittedAt: null,
        };
        setRetakeMaterialId(attempts.length > 0 ? materialId : null);
        setViewedAttemptKey("");
        setProgress(next);
        setClockNow(startedAt);
        apiRequest(`/study-materials/${encodeURIComponent(materialId)}/progress`, {
            method: "PUT",
            body: JSON.stringify({ state: next }),
        }).catch((saveError) => {
            setActionError(`Could not save your exam start time: ${saveError.message}`);
        });
    };

    useEffect(() => {
        if (!material || !hasStarted || submitted) return undefined;
        const timer = window.setInterval(() => setClockNow(Date.now()), 1000);
        return () => window.clearInterval(timer);
    }, [hasStarted, material, submitted]);

    useEffect(() => {
        if (hasStarted && !submitted && remainingSeconds <= 0) {
            void submitExam();
        }
    }, [hasStarted, remainingSeconds, submitExam, submitted]);

    const requestSubmit = () => {
        if (material && answeredCount === material.questions.length) submitExam();
    };

    const retake = () => {
        setRetakeMaterialId(materialId);
        submissionIdRef.current = "";
        setPendingSubmission(null);
        setActionError("");
        setViewedAttemptKey("");
        submissionInFlightRef.current = false;
        setProgress({
            materialId,
            answers: {},
            submitted: false,
            startedAt: null,
            expiresAt: null,
            submittedAt: null,
        });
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
            const latestAttempt = attempts[attempts.length - 1];
            const shouldRestoreLatestResult = isRetakeInProgress && latestAttempt;
            const stateToSave = shouldRestoreLatestResult
                ? completedAttemptState(materialId, durationMinutes, latestAttempt)
                : progress;
            await apiRequest(
                `/study-materials/${encodeURIComponent(materialId)}/progress`,
                {
                    method: "PUT",
                    body: JSON.stringify({ state: stateToSave }),
                }
            );
            if (shouldRestoreLatestResult) {
                setProgress(stateToSave);
                setRetakeMaterialId(null);
                setViewedAttemptKey("");
            }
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

    return { actionError, answeredCount, answers, apiRequest, attempts, blocker, confirmLeave, displayCorrectCount, displayScore, displayTimeUsedSeconds, durationMinutes, error, expiresAt, gradableQuestions, hasStarted, isRetakeInProgress, leaveDialogRef, leaveError, loading, makeFlashcards, material, materialId, pendingSubmission, remainingSeconds, requestSubmit, retake, savingLeave, setActionError, setAnswer, setAttempts, setPendingSubmission, setViewedAttemptKey, startExam, submissionIdRef, submitted, timeUsedSeconds, viewedAnswers, viewedAttempt, viewedAttemptKey };
}
