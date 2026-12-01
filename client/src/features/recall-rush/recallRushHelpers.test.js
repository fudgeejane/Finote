import assert from "node:assert/strict";
import { test } from "node:test";
import {
    formatRecallTime,
    getRecallChallenge,
    isRecallAnswerCorrect,
    normalizeRecallAnswer,
    shuffleQuestionIndices,
} from "./recallRushHelpers.js";

test("normalizes whitespace and casing for typed recall answers", () => {
    assert.equal(normalizeRecallAnswer("  The   Cell "), "the cell");
});

test("reshuffles an identical question order from the previous attempt", () => {
    const previous = [0, 1, 2, 3];
    const next = shuffleQuestionIndices(previous.length, previous);
    assert.equal(next.length, previous.length);
    assert.deepEqual([...next].sort(), previous);
    assert.notDeepEqual(next, previous);
});

test("formats a session countdown as minutes and seconds", () => {
    assert.equal(formatRecallTime(600), "10:00");
    assert.equal(formatRecallTime(61), "01:01");
});

test("turns definition-style flashcards into reverse-recall prompts", () => {
    assert.deepEqual(
        getRecallChallenge({
            question: "What are cells?",
            answer: "The basic units of life.",
        }),
        {
            prompt: "The basic units of life.",
            answer: "cells",
            explanation: "The basic units of life.",
            isReverse: true,
            promptCue: "",
        }
    );
});

test("adds a clear question cue when reversing an example flashcard", () => {
    assert.deepEqual(
        getRecallChallenge({
            question: "What is an example of computer networking in everyday life?",
            answer: "Students connecting their laptops to the school's Wi-Fi network to access the internet.",
        }),
        {
            prompt: "Students connecting their laptops to the school's Wi-Fi network to access the internet.",
            answer: "example of computer networking in everyday life",
            explanation: "Students connecting their laptops to the school's Wi-Fi network to access the internet.",
            isReverse: true,
            promptCue: "What is this an example of?",
        }
    );
});

test("extracts a concept from the generated study-note question pattern", () => {
    assert.equal(
        getRecallChallenge({
            question: "What does this note say about mitochondria?",
            answer: "They produce most of a cell's energy.",
        }).answer,
        "mitochondria"
    );
});

test("accepts an optional trailing 'analysis' without relaxing the rest of the answer", () => {
    const expected = "Descriptive, Diagnostic, Predictive, Prescriptive.";
    assert.equal(isRecallAnswerCorrect("Descriptive, Diagnostic, Predictive, Prescriptive analysis", expected), true);
    assert.equal(isRecallAnswerCorrect("Descriptive, Diagnostic, Predictive, Prescriptive analysis.", expected), true);
    assert.equal(isRecallAnswerCorrect("Descriptive, Diagnostic, Predictive analysis", expected), false);
});
