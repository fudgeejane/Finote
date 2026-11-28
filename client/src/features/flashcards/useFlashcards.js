import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";
import { shuffledIndices } from "./flashcardHelpers";

export function useFlashcards() {
    const { materialId } = useParams();
    const { apiRequest } = useAuth();
    const [loadState, setLoadState] = useState(null);
    const [notebookName, setNotebookName] = useState({ materialId: null, name: "" });
    const [progress, setProgress] = useState({ materialId: null, cardIndex: 0, showAnswer: false, complete: false });
    const [ratings, setRatings] = useState({ materialId: null, byCard: {} });
    const [cardOrder, setCardOrder] = useState({ materialId: null, indices: [] });
    const [reviewOnly, setReviewOnly] = useState(false);
    const [flipStarted, setFlipStarted] = useState(false);
    const [activityError, setActivityError] = useState("");
    const completionEventRef = useRef("");
    const isCurrentMaterial = loadState?.materialId === materialId;
    const material = isCurrentMaterial ? loadState.material : null;
    const loading = !isCurrentMaterial || loadState.status === "loading";
    const error = isCurrentMaterial ? loadState.error : "";
    const cardIndex = progress.materialId === materialId ? progress.cardIndex : 0;
    const showAnswer = progress.materialId === materialId && progress.showAnswer;
    const complete = progress.materialId === materialId && progress.complete;
    const allIndices = cardOrder.materialId === materialId
        ? cardOrder.indices
        : material?.cards.map((_, index) => index) || [];
    const cardIndices = reviewOnly ? allIndices.filter((index) => ratings.materialId === materialId && ratings.byCard[index] === "review-again") : allIndices;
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


    useEffect(() => {
        let active = true;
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
                setCardOrder({ materialId, indices: saved.state?.indices?.length === savedMaterial.cards.length ? saved.state.indices : savedMaterial.cards.map((_, index) => index) });
                setProgress({ materialId, cardIndex: saved.state?.cardIndex || 0, showAnswer: Boolean(saved.state?.showAnswer), complete: Boolean(saved.state?.complete) });
                if (saved.state?.complete && saved.state?.sessionId) completionEventRef.current = saved.state.sessionId;
                setFlipStarted(false);
                setRatings({ materialId, byCard: saved.state?.ratings || {} });
                setReviewOnly(Boolean(saved.state?.reviewOnly));
            })
            .catch((loadError) => {
                if (active) setLoadState({ materialId, status: "error", material: null, error: loadError.message });
            });
        return () => {
            active = false;
        };
    }, [apiRequest, materialId]);

    useEffect(() => {
        const handleKeyDown = (event) => {
            if (!material?.cards.length || complete || event.altKey || event.ctrlKey || event.metaKey) return;
            const target = event.target;
            if (target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))) return;
            const onFlipControl = target instanceof HTMLElement && target.closest("button[aria-label='Reveal answer'], button[aria-label='Show question']");
            if (event.key === "ArrowLeft") {
                event.preventDefault();
                setProgress((current) => ({
                    materialId,
                    cardIndex: Math.max(0, (current.materialId === materialId ? current.cardIndex : 0) - 1),
                    showAnswer: false,
                    complete: false,
                }));
            } else if (event.key === "ArrowRight") {
                event.preventDefault();
                setProgress((current) => ({
                    materialId,
                    cardIndex: Math.min(cardIndices.length - 1, (current.materialId === materialId ? current.cardIndex : 0) + 1),
                    showAnswer: false,
                    complete: false,
                }));
            } else if ((event.key === " " || event.key === "Enter") && !onFlipControl) {
                event.preventDefault();
                setFlipStarted(true);
                setProgress((current) => ({ ...current, materialId, showAnswer: !current.showAnswer, complete: false }));
            }
        };
        document.addEventListener("keydown", handleKeyDown);
        return () => document.removeEventListener("keydown", handleKeyDown);
    }, [apiRequest, cardIndices.length, complete, material, materialId]);

    const moveTo = (nextIndex) => setProgress({
        materialId,
        cardIndex: nextIndex,
        showAnswer: false,
        complete: false,
    });

    const completeRound = async () => {
        if (cardIndices.some((index) => !["got-it", "review-again"].includes(ratings.byCard[index]))) {
            setActivityError("Rate every card in this round before completing it.");
            return;
        }
        const eventId = completionEventRef.current || crypto.randomUUID();
        completionEventRef.current = eventId;
        setProgress({ materialId, cardIndex, showAnswer: false, complete: true, sessionId: eventId });
        try {
            await apiRequest(`/study-materials/${encodeURIComponent(materialId)}/sessions`, { method: "POST", body: JSON.stringify({ sessionId: eventId, indices: cardIndices, ratings: ratings.byCard, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC" }) });
            setActivityError("");
        } catch (error) { setActivityError(error.message); }
    };

    const rateCard = (rating) => {
        setRatings((current) => ({
            materialId,
            byCard: {
                ...(current.materialId === materialId ? current.byCard : {}),
                [sourceIndex]: rating,
            },
        }));
    };

    const restart = () => {
        completionEventRef.current = "";
        setReviewOnly(false);
        moveTo(0);
        setRatings({ materialId, byCard: {} });
    };

    const shuffle = () => {
        if (!material) return;
        completionEventRef.current = "";
        setCardOrder({ materialId, indices: shuffledIndices(material.cards.length) });
        moveTo(0);
    };

    const reviewMissed = () => {
        if (!allIndices.some((index) => ratings.byCard[index] === "review-again")) return;
        completionEventRef.current = "";
        setReviewOnly(true);
        setProgress({ materialId, cardIndex: 0, showAnswer: false, complete: false });
    };

    useEffect(() => {
        if (!material || progress.materialId !== materialId) return;
        const timer = setTimeout(() => apiRequest(`/study-materials/${encodeURIComponent(materialId)}/progress`, { method: "PUT", body: JSON.stringify({ state: { ...progress, ratings: ratings.byCard, indices: cardOrder.indices, reviewOnly } }) }).catch(() => {}), 300);
        return () => clearTimeout(timer);
    }, [apiRequest, material, materialId, progress, ratings, cardOrder, reviewOnly]);


    return { activityError, cardIndex, cardIndices, cardRating, complete, completeRound, currentCard, error, flipStarted, gotItCount, loading, material, materialId, moveTo, notebookName, progress, rateCard, ratedCount, restart, reviewCount, reviewMissed, reviewOnly, setFlipStarted, setProgress, showAnswer, shuffle };
}
