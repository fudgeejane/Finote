import { getRecallChallenge } from "../recall-rush/recallRushHelpers.js";

const PROMPT_PREFIX = /^(?:what|why|how|when|where|who|which|give|provide|explain|describe|list|name|identify|state|compare|discuss|summarize|calculate|show)\b/i;
const SENTENCE_VERB = /\b(?:is|are|was|were|does|do|did|can|could|should|would|will|has|have|had|helps|uses|provide|gives)\b/i;
const GENERIC_PHRASE = /^(?:(?:the\s+)?(?:primary|main|key|major|central)\s+)?(?:purpose|goal|function|importance|significance|role|benefit|advantage|example|application|type|kind|way|method|process)\s+of\b/i;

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
