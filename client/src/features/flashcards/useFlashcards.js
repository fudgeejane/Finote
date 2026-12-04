import { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";
import { shuffledIndices } from "./flashcardHelpers";
import showStudyToast from "../../components/utils/shared/studyToast.js";

const MIN_STUDY_LOADING_MS = 2000;

export function useFlashcards() {
    const { materialId } = useParams();
    const { apiRequest } = useAuth();
    const [loadState, setLoadState] = useState(null);
    const [minimumLoadingState, setMinimumLoadingState] = useState({ materialId: null, elapsed: false });
    const [notebookName, setNotebookName] = useState({ materialId: null, name: "" });
    const [progress, setProgress] = useState({ materialId: null, cardIndex: 0, showAnswer: false, complete: false });
    const [ratings, setRatings] = useState({ materialId: null, byCard: {} });
    const [cardOrder, setCardOrder] = useState({ materialId: null, indices: [] });
    const [sessionHistory, setSessionHistory] = useState({ materialId: null, sessions: [] });
    const [reviewOnly, setReviewOnly] = useState(false);
    const [reviewIndices, setReviewIndices] = useState({ materialId: null, indices: [] });
    const [flipStarted, setFlipStarted] = useState(false);
    const [saveStatus, setSaveStatus] = useState("saved");
    const [saveRetry, setSaveRetry] = useState(0);
    const completionEventRef = useRef("");
    const saveRequestRef = useRef(0);
    const isCurrentMaterial = loadState?.materialId === materialId;
    const material = isCurrentMaterial ? loadState.material : null;
    const minimumLoadingElapsed = minimumLoadingState.materialId === materialId && minimumLoadingState.elapsed;
    const loading = !minimumLoadingElapsed || !isCurrentMaterial || loadState.status === "loading";
    const error = isCurrentMaterial ? loadState.error : "";
    const cardIndex = progress.materialId === materialId ? progress.cardIndex : 0;
    const showAnswer = progress.materialId === materialId && progress.showAnswer;
    const complete = progress.materialId === materialId && progress.complete;
    const allIndices = cardOrder.materialId === materialId
        ? cardOrder.indices
        : material?.cards.map((_, index) => index) || [];
    const missedIndices = allIndices.filter((index) => ratings.materialId === materialId && ratings.byCard[index] === "review-again");
    const cardIndices = reviewOnly
        ? (reviewIndices.materialId === materialId ? reviewIndices.indices : missedIndices)
        : allIndices;
    const history = sessionHistory.materialId === materialId ? sessionHistory.sessions : [];
    const sourceIndex = cardIndices[cardIndex];
    const currentCard = material && Number.isInteger(sourceIndex) ? material.cards[sourceIndex] : null;
    const cardRating = ratings.materialId === materialId ? ratings.byCard[sourceIndex] : undefined;
    const ratedCount = ratings.materialId === materialId
        ? Object.keys(ratings.byCard).length
        : 0;
    const gotItCount = ratings.materialId === materialId
        ? Object.values(ratings.byCard).filter((rating) => rating === "got-it").length
        : 0;
    const reviewCount = ratings.materialId === materialId
        ? Object.values(ratings.byCard).filter((rating) => rating === "review-again").length
        : 0;
    const roundPointsEarned = cardIndices.filter(
        (index) => ratings.materialId === materialId && ratings.byCard[index] === "got-it"
    ).length;
    const roundReviewCount = cardIndices.filter(
        (index) => ratings.materialId === materialId && ratings.byCard[index] === "review-again"
    ).length;
    const skippedCount = Math.max(0, cardIndices.length - roundPointsEarned - roundReviewCount);
    const scorePercent = cardIndices.length ? Math.round((roundPointsEarned / cardIndices.length) * 100) : 0;


    useEffect(() => {
        let active = true;
        let minimumLoadingTimer;
        const loadingStartedAt = Date.now();
        apiRequest(`/study-materials/${encodeURIComponent(materialId)}`)
            .then(async ({ material: savedMaterial }) => {
                if (!active) return;
                if (savedMaterial.type !== "flashcards") {
                    setLoadState({
                        materialId,
                        status: "error",
                        material: null,
                        error: "This saved item is not a flashcard set.",
                    });
                    return;
                }
                setLoadState({ materialId, status: "success", material: savedMaterial, error: "" });
                apiRequest(`/notebooks/${encodeURIComponent(savedMaterial.sourceNotebookId)}`)
                    .then(({ notebook }) => { if (active) setNotebookName({ materialId, name: notebook?.name || "" }); })
                    .catch(() => {});
                const saved = await apiRequest(`/study-materials/${encodeURIComponent(materialId)}/progress`);
                const indices = saved.state?.indices?.length === savedMaterial.cards.length
                    ? saved.state.indices
                    : savedMaterial.cards.map((_, index) => index);
                const savedRatings = saved.state?.ratings || {};
                const flashcardSessions = Array.isArray(saved.flashcardSessions) ? saved.flashcardSessions : [];
                const isReviewOnly = Boolean(saved.state?.reviewOnly);
                setCardOrder({ materialId, indices });
                setSessionHistory({
                    materialId,
                    sessions: flashcardSessions.slice().sort(
                        (left, right) => new Date(right.completedAt) - new Date(left.completedAt)
                    ),
                });
                setProgress({ materialId, cardIndex: saved.state?.cardIndex || 0, showAnswer: Boolean(saved.state?.showAnswer), complete: Boolean(saved.state?.complete) });
                if (saved.state?.complete && saved.state?.sessionId) completionEventRef.current = saved.state.sessionId;
                setFlipStarted(false);
                setRatings({ materialId, byCard: savedRatings });
                setReviewOnly(isReviewOnly);
                setSaveStatus("pending");
                setReviewIndices({
                    materialId,
                    indices: isReviewOnly
                        ? (Array.isArray(saved.state?.reviewIndices)
                            ? saved.state.reviewIndices
                            : indices.filter((index) => savedRatings[index] === "review-again"))
                        : [],
                });
            })
            .catch((loadError) => {
                if (active) setLoadState({ materialId, status: "error", material: null, error: loadError.message });
            })
            .finally(() => {
                if (!active) return;
                const remainingLoadingTime = MIN_STUDY_LOADING_MS - (Date.now() - loadingStartedAt);
                if (remainingLoadingTime > 0) {
                    minimumLoadingTimer = window.setTimeout(() => {
                        if (active) setMinimumLoadingState({ materialId, elapsed: true });
                    }, remainingLoadingTime);
                } else {
                    setMinimumLoadingState({ materialId, elapsed: true });
                }
            });
        return () => {
            active = false;
            if (minimumLoadingTimer) window.clearTimeout(minimumLoadingTimer);
        };
    }, [apiRequest, materialId]);

    useEffect(() => {
        const handleKeyDown = (event) => {
            if (!material?.cards.length || complete || event.altKey || event.ctrlKey || event.metaKey) return;
            const target = event.target;
            if (target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))) return;
            const onFlipControl = target instanceof HTMLElement && target.closest("button[aria-label='Reveal answer'], button[aria-label='Show question']");
            const onInteractiveControl = target instanceof HTMLElement && target.closest("button, a, input, textarea, select");
            if (event.key === "ArrowLeft") {
                event.preventDefault();
                setSaveStatus("pending");
                setProgress((current) => ({
                    materialId,
                    cardIndex: Math.max(0, (current.materialId === materialId ? current.cardIndex : 0) - 1),
                    showAnswer: false,
                    complete: false,
                }));
            } else if (event.key === "ArrowRight") {
                event.preventDefault();
                setSaveStatus("pending");
                setProgress((current) => ({
                    materialId,
                    cardIndex: Math.min(cardIndices.length - 1, (current.materialId === materialId ? current.cardIndex : 0) + 1),
                    showAnswer: false,
                    complete: false,
                }));
            } else if ((event.key === " " || event.key === "Enter") && !onFlipControl && !onInteractiveControl) {
                event.preventDefault();
                setFlipStarted(true);
                setSaveStatus("pending");
                setProgress((current) => ({ ...current, materialId, showAnswer: !current.showAnswer, complete: false }));
            }
        };
        document.addEventListener("keydown", handleKeyDown);
        return () => document.removeEventListener("keydown", handleKeyDown);
    }, [apiRequest, cardIndices.length, complete, material, materialId]);

    const moveTo = (nextIndex) => {
        setSaveStatus("pending");
        setProgress({
            materialId,
            cardIndex: nextIndex,
            showAnswer: false,
            complete: false,
        });
    };

    const completeRound = async () => {
        const eventId = completionEventRef.current || crypto.randomUUID();
        completionEventRef.current = eventId;
        setSaveStatus("pending");
        setProgress({ materialId, cardIndex, showAnswer: false, complete: true, sessionId: eventId });
        try {
            const { session } = await apiRequest(`/study-materials/${encodeURIComponent(materialId)}/sessions`, {
                method: "POST",
                body: JSON.stringify({
                    sessionId: eventId,
                    indices: cardIndices,
                    ratings: ratings.byCard,
                    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
                }),
            });
            if (session) {
                setSessionHistory((current) => ({
                    materialId,
                    sessions: [
                        session,
                        ...(current.materialId === materialId
                            ? current.sessions.filter((item) => item.sessionId !== session.sessionId)
                            : []),
                    ],
                }));
            }
        } catch (error) {
            showStudyToast(error.message || "Study activity could not be recorded.", { kind: "error", actionLabel: "Retry", onAction: () => void completeRound() });
        }
    };

    const rateCard = (rating) => {
        setSaveStatus("pending");
        setRatings((current) => ({
            materialId,
            byCard: {
                ...(current.materialId === materialId ? current.byCard : {}),
                [sourceIndex]: rating,
            },
        }));
    };

    const restart = () => {
        if (!material) return;
        completionEventRef.current = "";
        setReviewOnly(false);
        setReviewIndices({ materialId, indices: [] });
        setCardOrder({ materialId, indices: shuffledIndices(material.cards.length) });
        moveTo(0);
        setRatings({ materialId, byCard: {} });
    };

    const reviewMissed = () => {
        if (!allIndices.some((index) => ratings.byCard[index] === "review-again")) return;
        completionEventRef.current = "";
        setReviewOnly(true);
        setReviewIndices({
            materialId,
            indices: allIndices.filter((index) => ratings.byCard[index] === "review-again"),
        });
        setSaveStatus("pending");
        setProgress({ materialId, cardIndex: 0, showAnswer: false, complete: false });
    };

    const retrySave = useCallback(() => {
        setSaveStatus("pending");
        setSaveRetry((current) => current + 1);
    }, []);

    useEffect(() => {
        if (!material || progress.materialId !== materialId) return;
        const requestId = ++saveRequestRef.current;
        const timer = setTimeout(async () => {
            setSaveStatus("saving");
            try {
                await apiRequest(`/study-materials/${encodeURIComponent(materialId)}/progress`, {
                    method: "PUT",
                    body: JSON.stringify({
                        state: {
                            ...progress,
                            ratings: ratings.byCard,
                            indices: cardOrder.indices,
                            reviewOnly,
                            reviewIndices: reviewIndices.indices,
                        },
                    }),
                });
                if (saveRequestRef.current === requestId) setSaveStatus("saved");
            } catch (error) {
                if (saveRequestRef.current === requestId) {
                    setSaveStatus("error");
                    showStudyToast(`Progress could not be saved: ${error.message || "Please try again."}`, {
                        kind: "error",
                        actionLabel: "Retry save",
                        onAction: retrySave,
                    });
                }
            }
        }, 300);
        return () => {
            clearTimeout(timer);
            if (saveRequestRef.current === requestId) saveRequestRef.current += 1;
        };
    }, [apiRequest, material, materialId, progress, ratings, cardOrder, reviewOnly, reviewIndices, saveRetry, retrySave]);

    const updateProgress = (nextProgress) => {
        setSaveStatus("pending");
        setProgress(nextProgress);
    };

    return { cardIndex, cardIndices, cardRating, complete, completeRound, currentCard, error, flipStarted, gotItCount, history, loading, material, materialId, moveTo, notebookName, progress, rateCard, ratedCount, restart, reviewCount, reviewMissed, reviewOnly, roundPointsEarned, roundReviewCount, saveStatus, scorePercent, setFlipStarted, setProgress: updateProgress, showAnswer, skippedCount };
}
