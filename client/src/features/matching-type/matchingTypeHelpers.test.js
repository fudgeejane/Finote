import assert from "node:assert/strict";
import { test } from "node:test";
import { buildMatchingPairs, createMatchingRound, getMatchingDisplayCards } from "./matchingTypeHelpers.js";

test("builds term-definition pairs from saved flashcards", () => {
    const pairs = buildMatchingPairs([
        { question: "What is Bus Topology?", answer: "Devices connect to one backbone cable." },
        { question: "Define LAN.", answer: "A local network over a limited area." },
        { question: "Data Analysis", answer: "The process of inspecting and interpreting data." },
        {
            question: "Give an example of a real-life application of Data Analysis in Social Media.",
            answer: "Analyzing engagement trends.",
        },
        {
            question: "What is the primary purpose of a criminal investigation?",
            answer: "To detect, prevent, and solve crimes.",
        },
        {
            question: "Which principle ensures investigators handle cases in a systematic and lawful manner?",
            answer: "Legality",
        },
    ]);

    assert.deepEqual(pairs, [
        { cardIndex: 0, term: "Bus Topology", definition: "Devices connect to one backbone cable." },
        { cardIndex: 1, term: "LAN", definition: "A local network over a limited area." },
        { cardIndex: 2, term: "Data Analysis", definition: "The process of inspecting and interpreting data." },
    ]);
});

test("shuffles both sides and avoids repeating the exact prior round", () => {
    const pairs = [
        { cardIndex: 0, term: "A", definition: "Definition A" },
        { cardIndex: 1, term: "B", definition: "Definition B" },
    ];
    const first = createMatchingRound(pairs, "", () => 0);
    const next = createMatchingRound(pairs, first.key, () => 0);

    assert.notDeepEqual(first.terms.map((item) => item.cardIndex), [0, 1]);
    assert.notDeepEqual(first.definitions.map((item) => item.cardIndex), first.terms.map((item) => item.cardIndex));
    assert.notEqual(next.key, first.key);
});

test("displays shuffled matching cards in alternating term-definition order", () => {
    const cards = getMatchingDisplayCards({
        terms: [{ cardIndex: 2, term: "Term C" }, { cardIndex: 0, term: "Term A" }],
        definitions: [{ cardIndex: 1, definition: "Definition B" }, { cardIndex: 3, definition: "Definition D" }],
    });

    assert.deepEqual(cards.map(({ cardType, cardIndex }) => [cardType, cardIndex]), [
        ["term", 2],
        ["definition", 1],
        ["term", 0],
        ["definition", 3],
    ]);
});

