import { getRecallChallenge } from "../recall-rush/recallRushHelpers.js";

const PROMPT_PREFIX = /^(?:what|why|how|when|where|who|which|give|provide|explain|describe|list|name|identify|state|compare|discuss|summarize|calculate|show)\b/i;
const SENTENCE_VERB = /\b(?:is|are|was|were|does|do|did|can|could|should|would|will|has|have|had|helps|uses|provide|gives)\b/i;
const GENERIC_PHRASE = /^(?:(?:the\s+)?(?:primary|main|key|major|central)\s+)?(?:purpose|goal|function|importance|significance|role|benefit|advantage|example|application|type|kind|way|method|process)\s+of\b/i;
const PAIRS_PER_SECTION = 5;

export function currentTimestamp() {
    return Date.now();
}

export function createAttemptId() {
    return globalThis.crypto?.randomUUID?.() || `${currentTimestamp()}-${Math.random().toString(36).slice(2)}`;
}

export function formatElapsedTime(seconds) {
    return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

export function getCompletedMatchingPairs(pairs, cardIndices) {
    const pairByCardIndex = new Map(pairs.map((pair) => [pair.cardIndex, pair]));
    return [...cardIndices]
        .sort((first, second) => first - second)
        .map((cardIndex) => {
            const pair = pairByCardIndex.get(cardIndex);
            if (!pair) throw new Error(`Matching pair ${cardIndex} was not found.`);
            return { cardIndex, term: pair.term, definition: pair.definition };
        });
}

export function createPlayableRound(pairs, previousArrangement = "") {
    return pairs.length < 2 ? null : createMatchingRound(pairs, previousArrangement);
}

function readStandaloneTerm(value) {
    const term = String(value || "").trim().replace(/[.:]+$/, "");
    const words = term.split(/\s+/);
    if (
        !term ||
        term.length > 120 ||
        words.length > 8 ||
        /[?!]/.test(term) ||
        PROMPT_PREFIX.test(term) ||
        SENTENCE_VERB.test(term) ||
        GENERIC_PHRASE.test(term) ||
        /^(?:the|a|an)\s+(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)\b/i.test(term)
    ) return "";
    return term;
}

export function buildMatchingPairs(cards) {
    return cards.flatMap((card, cardIndex) => {
        const challenge = getRecallChallenge(card);
        const term = readStandaloneTerm(challenge.isReverse ? challenge.answer : card.question);
        const definition = challenge.isReverse ? challenge.prompt : String(card.answer || "").trim();
        return term && definition ? [{ cardIndex, term, definition }] : [];
    });
}

function shuffle(items, random) {
    const result = [...items];
    for (let index = result.length - 1; index > 0; index -= 1) {
        const other = Math.floor(random() * (index + 1));
        [result[index], result[other]] = [result[other], result[index]];
    }
    if (result.length > 1 && result.every((item, index) => item.cardIndex === items[index].cardIndex)) {
        result.push(result.shift());
    }
    return result;
}

function rotate(items) {
    return items.length > 1 ? [...items.slice(1), items[0]] : items;
}

function arrangementKey(terms, definitions) {
    return `${terms.map((item) => item.cardIndex).join(",")}|${definitions.map((item) => item.cardIndex).join(",")}`;
}

export function createMatchingRound(pairs, previousArrangement = "", random = Math.random) {
    let terms = shuffle(pairs, random);
    let definitions = shuffle(pairs, random);
    if (terms.length > 1 && terms.every((term, index) => term.cardIndex === definitions[index].cardIndex)) {
        definitions = rotate(definitions);
    }
    let key = arrangementKey(terms, definitions);
    if (key === previousArrangement && terms.length > 1) {
        terms = rotate(terms);
        if (terms.every((term, index) => term.cardIndex === definitions[index].cardIndex)) {
            definitions = rotate(definitions);
        }
        key = arrangementKey(terms, definitions);
    }
    return { terms, definitions, key };
}

export function getMatchingDisplayCards(round) {
    return round.terms.flatMap((term, index) => [
        { ...term, cardType: "term" },
        { ...round.definitions[index], cardType: "definition" },
    ]);
}

export function getMatchingSection(round, sectionIndex) {
    const sectionCount = Math.ceil(round.terms.length / PAIRS_PER_SECTION);
    const index = Math.max(0, Math.min(sectionIndex, sectionCount - 1));
    const pairsPerSection = Math.floor(round.terms.length / sectionCount);
    const largerSections = round.terms.length % sectionCount;
    const sectionSizes = Array.from(
        { length: sectionCount },
        (_, section) => pairsPerSection + (section < largerSections ? 1 : 0),
    );
    const start = sectionSizes.slice(0, index).reduce((total, size) => total + size, 0);
    const terms = round.terms.slice(start, start + sectionSizes[index]);
    const sectionPairIds = new Set(terms.map(({ cardIndex }) => cardIndex));
    const definitionByPairId = new Map(
        round.definitions
            .filter(({ cardIndex }) => sectionPairIds.has(cardIndex))
            .map((definition) => [definition.cardIndex, definition]),
    );
    const alignedDefinitions = terms.map(({ cardIndex }) => definitionByPairId.get(cardIndex));
    const definitions = alignedDefinitions.length > 2
        ? [...alignedDefinitions.slice(2), ...alignedDefinitions.slice(0, 2)]
        : [...alignedDefinitions].reverse();
    const cards = terms.length === 2
        ? [
            { ...terms[0], cardType: "term" },
            { ...definitions[0], cardType: "definition" },
            { ...definitions[1], cardType: "definition" },
            { ...terms[1], cardType: "term" },
        ]
        : getMatchingDisplayCards({ terms, definitions });

    return {
        index,
        count: sectionCount,
        terms,
        cards,
    };
}
