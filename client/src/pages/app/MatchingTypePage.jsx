import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { CircleHelp, MessageCircle, RotateCcw } from "lucide-react";
import Styling from "../../components/theme/Styling";
import FlashcardStudyNav from "../../components/utils/study tools/FlashcardStudyNav";
import { useAuth } from "../../auth/AuthContext";
import { buildMatchingPairs, createMatchingRound, getMatchingDisplayCards } from "../../features/matching-type/matchingTypeHelpers";

function nextRound(pairs, previousArrangementRef) {
    if (pairs.length < 2) return null;
    const round = createMatchingRound(pairs, previousArrangementRef.current);
    previousArrangementRef.current = round.key;
    return round;
}

function formatTime(seconds) {
    const minutes = Math.floor(seconds / 60);
    const remainder = seconds % 60;
    return `${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
}

export default function MatchingTypePage() {
    const styles = Styling();
    const { materialId } = useParams();
    const { apiRequest } = useAuth();
    const navigate = useNavigate();
    const [materials, setMaterials] = useState([]);
    const [material, setMaterial] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [round, setRound] = useState(null);
    const [matchedPairs, setMatchedPairs] = useState(() => new Set());
    const [selectedTerm, setSelectedTerm] = useState(null);
    const [selectedDefinition, setSelectedDefinition] = useState(null);
    const [wrongPair, setWrongPair] = useState(null);
    const [feedback, setFeedback] = useState("");
    const [attempts, setAttempts] = useState(0);
    const [startedAt, setStartedAt] = useState(0);
    const [now, setNow] = useState(0);
    const previousArrangementRef = useRef("");
    const wrongTimerRef = useRef(null);

    useEffect(() => {
        let mounted = true;
        const load = async () => {
            setLoading(true);
            setError("");
            setMaterial(null);
            try {
                if (materialId) {
                    const { material: savedMaterial } = await apiRequest(`/study-materials/${encodeURIComponent(materialId)}`);
                    if (savedMaterial.type !== "flashcards") {
                        throw new Error("Matching Type is available for flashcard decks only.");
                    }
                    if (mounted) {
                        const pairs = buildMatchingPairs(savedMaterial.cards || []);
                        const initialRound = nextRound(pairs, previousArrangementRef);
                        const started = initialRound ? Date.now() : 0;
                        setMaterial(savedMaterial);
                        setRound(initialRound);
                        setMatchedPairs(new Set());
                        setSelectedTerm(null);
                        setSelectedDefinition(null);
                        setWrongPair(null);
                        setFeedback("Choose a term and its matching definition.");
                        setAttempts(0);
                        setStartedAt(started);
                        setNow(started || Date.now());
                    }
                } else {
                    const { materials: decks } = await apiRequest("/study-materials?type=flashcards");
                    if (mounted) setMaterials(decks || []);
                }
            } catch (loadError) {
                if (mounted) setError(loadError.message);
            } finally {
                if (mounted) setLoading(false);
            }
        };
        load();
        return () => { mounted = false; };
    }, [apiRequest, materialId]);

    const pairs = useMemo(() => material ? buildMatchingPairs(material.cards || []) : [], [material]);
    const startRound = useCallback(() => {
        if (wrongTimerRef.current) window.clearTimeout(wrongTimerRef.current);
        setRound(nextRound(pairs, previousArrangementRef));
        setMatchedPairs(new Set());
        setSelectedTerm(null);
        setSelectedDefinition(null);
        setWrongPair(null);
        setFeedback("Choose a term and its matching definition.");
        setAttempts(0);
        setStartedAt(Date.now());
        setNow(Date.now());
    }, [pairs]);

    const roundComplete = Boolean(round && matchedPairs.size === round.terms.length);
    const elapsedSeconds = startedAt ? Math.floor((now - startedAt) / 1000) : 0;
    const displayCards = round ? getMatchingDisplayCards(round) : [];

    useEffect(() => {
        if (!startedAt || roundComplete) return undefined;
        const timer = window.setInterval(() => setNow(Date.now()), 1000);
        return () => window.clearInterval(timer);
    }, [roundComplete, startedAt]);

    useEffect(() => () => {
        if (wrongTimerRef.current) window.clearTimeout(wrongTimerRef.current);
    }, []);

    const checkPair = (termIndex, definitionIndex) => {
        setAttempts((count) => count + 1);
        setSelectedTerm(null);
        setSelectedDefinition(null);
        if (termIndex === definitionIndex) {
            setMatchedPairs((current) => new Set([...current, termIndex]));
            setFeedback("Correct match!");
            return;
        }
        setWrongPair({ termIndex, definitionIndex });
        setFeedback("Not a match. Try another pair.");
        wrongTimerRef.current = window.setTimeout(() => {
            setWrongPair(null);
            setSelectedTerm(null);
            setSelectedDefinition(null);
        }, 800);
    };

    const chooseTerm = (cardIndex) => {
        if (matchedPairs.has(cardIndex) || wrongPair) return;
        if (selectedDefinition !== null) {
            checkPair(cardIndex, selectedDefinition);
            return;
        }
        setSelectedTerm((current) => current === cardIndex ? null : cardIndex);
    };

    const chooseDefinition = (cardIndex) => {
        if (matchedPairs.has(cardIndex) || wrongPair) return;
        if (selectedTerm !== null) {
            checkPair(selectedTerm, cardIndex);
            return;
        }
        setSelectedDefinition((current) => current === cardIndex ? null : cardIndex);
    };

    const cardClassName = (cardIndex, side) => {
        const matched = matchedPairs.has(cardIndex);
        const incorrect = wrongPair?.[side === "term" ? "termIndex" : "definitionIndex"] === cardIndex;
        const selected = side === "term" ? selectedTerm === cardIndex : selectedDefinition === cardIndex;
        if (matched) return `${styles.greenBorder} bg-green-500/10`;
        if (incorrect) return `${styles.redBorder} bg-red-500/10`;
        if (selected) return `${styles.blueBorder} bg-blue-500/10`;
        return `${styles.border} ${styles.secondaryBgHover}`;
    };

    return (
        <div className={`study-tools-motion mx-auto w-full max-w-5xl space-y-6 ${styles.primaryText}`}>
            <header className="space-y-4">
                <div className={`flex flex-wrap items-start justify-between gap-3 border-b pb-5 ${styles.border}`}>
                    <div>
                        <h1 className="font-serif text-2xl font-semibold sm:text-3xl md:text-4xl">Matching Type</h1>
                        <p className={`mt-2 max-w-2xl text-sm ${styles.secondaryText}`}>
                            Match each term from your flashcards with its saved definition.
                        </p>
                    </div>
                    <Link to="/study-tools?tab=flashcards" className={`rounded-lg border px-3 py-2 text-sm ${styles.border} ${styles.buttonFrost}`}>
                        Study Tools
                    </Link>
                </div>
                <FlashcardStudyNav activeMode="matching-type" materialId={material?.id || materialId} styles={styles} />
            </header>

            {loading && <p role="status" className={styles.secondaryText}>Loading flashcards...</p>}
            {error && <p role="alert" className={`rounded-lg border p-4 text-sm ${styles.studyDanger}`}>{error}</p>}

            {!materialId && !loading && !error && (
                <section className={`rounded-xl border p-4 sm:p-5 ${styles.border} ${styles.secondaryBg}`} aria-labelledby="matching-decks-heading">
                    <h2 id="matching-decks-heading" className="text-lg font-semibold">Choose a flashcard deck</h2>
                    {materials.length ? (
                        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                            {materials.map((deck) => {
                                const available = buildMatchingPairs(deck.cards || []).length;
                                return (
                                    <li key={deck.id} className={`flex items-center justify-between gap-3 rounded-lg border p-3 ${styles.border}`}>
                                        <div className="min-w-0">
                                            <h3 className="truncate text-sm font-semibold">{deck.title}</h3>
                                            <p className={`mt-1 text-xs ${styles.secondaryText}`}>{available} matching pairs</p>
                                        </div>
                                        <button
                                            type="button"
                                            disabled={available < 2}
                                            onClick={() => navigate(`/matching-type/${encodeURIComponent(deck.id)}`)}
                                            className={`min-h-10 shrink-0 rounded-lg px-3 text-sm ${styles.buttonPrimary} disabled:opacity-50`}
                                        >
                                            Open
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>
                    ) : (
                        <p className={`mt-3 text-sm ${styles.secondaryText}`}>
                            Create a flashcard deck in <Link to="/study-tools?tab=flashcards" className={styles.blueText}>Study Tools</Link> to get started.
                        </p>
                    )}
                </section>
            )}

            {material && (
                <section className={`rounded-2xl border p-4 sm:p-6 ${styles.border} ${styles.secondaryBg}`} aria-label="Matching exercise">
                    <h2 className="text-lg font-semibold">{material.title}</h2>
                    {round ? (
                        <>
                            <div className={`mt-4 grid grid-cols-3 gap-2 rounded-xl border p-3 text-center sm:gap-4 sm:p-4 ${styles.border}`}>
                                <div>
                                    <p className={`text-xs ${styles.secondaryText}`}>Score</p>
                                    <p className="mt-1 text-lg font-semibold">{matchedPairs.size}/{round.terms.length}</p>
                                </div>
                                <div>
                                    <p className={`text-xs ${styles.secondaryText}`}>Time</p>
                                    <p className="mt-1 text-lg font-semibold">{formatTime(elapsedSeconds)}</p>
                                </div>
                                <div>
                                    <p className={`text-xs ${styles.secondaryText}`}>Attempts</p>
                                    <p className="mt-1 text-lg font-semibold">{attempts}</p>
                                </div>
                            </div>
                            <div className="mt-4 flex items-center justify-between gap-3">
                                <p className={`text-sm ${styles.secondaryText}`}>Select one term and one definition to check a match.</p>
                                <button
                                    type="button"
                                    onClick={startRound}
                                    aria-label="Shuffle and restart matching"
                                    title="Shuffle and restart"
                                    className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border ${styles.border} ${styles.buttonFrost}`}
                                >
                                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                                </button>
                            </div>
                            <p role="status" aria-live="polite" className={`mt-2 text-sm ${styles.secondaryText}`}>
                                {roundComplete ? "All terms matched!" : feedback}
                            </p>
                            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Shuffled terms and definitions">
                                {displayCards.map((card) => {
                                    const isTerm = card.cardType === "term";
                                    const side = isTerm ? "term" : "definition";
                                    const selected = isTerm ? selectedTerm === card.cardIndex : selectedDefinition === card.cardIndex;
                                    return (
                                        <button
                                            key={`${card.cardType}-${card.cardIndex}`}
                                            type="button"
                                            onClick={() => isTerm ? chooseTerm(card.cardIndex) : chooseDefinition(card.cardIndex)}
                                            disabled={matchedPairs.has(card.cardIndex) || Boolean(wrongPair) || roundComplete}
                                            aria-pressed={selected}
                                            aria-label={`${isTerm ? "Term" : "Definition"}: ${isTerm ? card.term : card.definition}`}
                                            className={`flex aspect-square w-full min-w-0 flex-col items-center justify-between overflow-hidden rounded-xl border p-3 text-center transition-colors sm:p-4 ${cardClassName(card.cardIndex, side)} disabled:cursor-default disabled:opacity-90`}
                                        >
                                            <span className={`text-[10px] font-semibold uppercase tracking-wider ${styles.studyMutedText}`}>{isTerm ? "Term" : "Definition"}</span>
                                            <span className={`flex min-h-0 w-full flex-1 items-center justify-center overflow-y-auto py-2 text-sm leading-relaxed ${isTerm ? "font-semibold" : ""}`}>
                                                {isTerm ? card.term : card.definition}
                                            </span>
                                            {isTerm
                                                ? <CircleHelp className={`h-5 w-5 shrink-0 ${styles.studyMutedText}`} aria-hidden="true" />
                                                : <MessageCircle className={`h-5 w-5 shrink-0 ${styles.studyMutedText}`} aria-hidden="true" />}
                                        </button>
                                    );
                                })}
                            </div>
                            {roundComplete && (
                                <div className={`mt-4 rounded-xl border p-4 text-center ${styles.greenBorder} bg-green-500/10`}>
                                    <p className="font-semibold">You matched all {round.terms.length} pairs in {attempts} attempts.</p>
                                    <button type="button" onClick={startRound} className={`mt-3 min-h-10 rounded-lg px-4 text-sm ${styles.buttonPrimary}`}>
                                        Shuffle and play again
                                    </button>
                                </div>
                            )}
                        </>
                    ) : (
                        <p className={`mt-2 text-sm ${styles.secondaryText}`}>
                            This deck needs at least two term-definition flashcards. Open-ended prompts are not used as matching terms.
                        </p>
                    )}
                </section>
            )}
        </div>
    );
}
