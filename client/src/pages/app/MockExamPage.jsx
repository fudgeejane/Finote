import { useState } from "react";
import { Link } from "react-router-dom";
import { useMockExam } from "../../features/mock-exams/useMockExam";
import { CheckCircle2, ChevronLeft, ChevronRight } from "lucide-react";
import Styling from "../../components/theme/Styling";
import { formatAttemptDate, isAnswerComplete, normalizeAnswer, parseMatchingAnswer } from "../../features/mock-exams/mockExamHelpers";

export default function MockExamPage() {
    const styles = Styling();
    const { actionError, activeQuestion, answeredCount, answers, apiRequest, attempts, blocker, confirmDialogRef, confirmLeave, confirmSubmit, displayCorrectCount, displayScore, error, goToQuestion, gradableQuestions, isCurrentQuestionAnswered, leaveDialogRef, leaveError, loading, makeFlashcards, material, materialId, pendingSubmission, requestSubmit, retake, savingLeave, setActionError, setAnswer, setAttempts, setConfirmSubmit, setPendingSubmission, setViewedAttemptKey, submissionIdRef, submitExam, submitted, updateExamDetails, viewedAnswers, viewedAttempt, viewedAttemptKey } = useMockExam();
    const [editingDetails, setEditingDetails] = useState(false);
    const [savingDetails, setSavingDetails] = useState(false);
    const [detailsError, setDetailsError] = useState("");
    const [detailsDraft, setDetailsDraft] = useState({ title: "", description: "", instructions: "", difficulty: "Medium" });
    const editDetails = () => {
        setDetailsDraft({
            title: material.title || "",
            description: material.description || "",
            instructions: material.instructions || "",
            difficulty: material.difficulty || "Medium",
        });
        setDetailsError("");
        setEditingDetails(true);
    };
    const saveDetails = async (event) => {
        event.preventDefault();
        setSavingDetails(true);
        setDetailsError("");
        try {
            await updateExamDetails(detailsDraft);
            setEditingDetails(false);
        } catch (saveError) {
            setDetailsError(saveError.message || "Could not save exam details.");
        } finally {
            setSavingDetails(false);
        }
    };
    return (
        <div
            className={`study-tools-motion mx-auto w-full max-w-7xl space-y-6 ${styles.primaryText}`}
        >
            {loading && <p role="status" className={styles.secondaryText}>Loading mock exam…</p>}
            {error && <div role="alert" className={`rounded-lg border p-4 text-sm ${styles.studyDanger}`}>{error}</div>}
            {material && (
                <>
                    <header className={``}>
                        <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                                <h1 className="font-serif text-2xl font-semibold sm:text-3xl md:text-4xl">{material.title}</h1>
                                {material.description && <p className={`mt-2 text-sm ${styles.secondaryText}`}>{material.description}</p>}
                                <p className={`mt-2 text-xs ${styles.tertiaryText}`}>{material.difficulty || "Medium"} difficulty · {material.questions.length} questions</p>
                            </div>
                            <div className="flex flex-wrap gap-2">
                                <Link to="/study-tools?tab=mock-exams" className={`rounded-lg border px-3 py-2 text-sm ${styles.border} ${styles.buttonFrost}`}>Generate a new exam</Link>
                                <button type="button" onClick={editDetails} className={`rounded-lg border px-3 py-2 text-sm ${styles.border} ${styles.buttonFrost}`}>Edit exam details</button>
                            </div>
                        </div>
                        {editingDetails && (
                            <form onSubmit={saveDetails} className={`mt-4 grid gap-3 rounded-xl border p-4 sm:grid-cols-2 ${styles.border} ${styles.secondaryBg}`}>
                                <label className={`text-sm font-medium ${styles.primaryText}`}>Title
                                    <input required maxLength={100} value={detailsDraft.title} onChange={(event) => setDetailsDraft((current) => ({ ...current, title: event.target.value }))} className={`mt-1.5 w-full rounded-lg border px-3 py-2 ${styles.studyInput}`} />
                                </label>
                                <label className={`text-sm font-medium ${styles.primaryText}`}>Difficulty
                                    <select value={detailsDraft.difficulty} onChange={(event) => setDetailsDraft((current) => ({ ...current, difficulty: event.target.value }))} className={`mt-1.5 w-full rounded-lg border px-3 py-2 ${styles.studyInput}`}>
                                        {["Easy", "Medium", "Hard"].map((level) => <option key={level}>{level}</option>)}
                                    </select>
                                </label>
                                <label className={`text-sm font-medium ${styles.primaryText} sm:col-span-2`}>Description
                                    <textarea maxLength={1000} rows={2} value={detailsDraft.description} onChange={(event) => setDetailsDraft((current) => ({ ...current, description: event.target.value }))} className={`mt-1.5 w-full rounded-lg border px-3 py-2 ${styles.studyInput}`} />
                                </label>
                                <label className={`text-sm font-medium ${styles.primaryText} sm:col-span-2`}>Instructions
                                    <textarea maxLength={1000} rows={2} value={detailsDraft.instructions} onChange={(event) => setDetailsDraft((current) => ({ ...current, instructions: event.target.value }))} className={`mt-1.5 w-full rounded-lg border px-3 py-2 ${styles.studyInput}`} />
                                </label>
                                {detailsError && <p role="alert" className="text-sm text-red-600 sm:col-span-2">{detailsError}</p>}
                                <div className="flex gap-2 sm:col-span-2">
                                    <button type="submit" disabled={savingDetails} className={`rounded-lg px-3 py-2 text-sm ${styles.buttonPrimary}`}>{savingDetails ? "Saving…" : "Save details"}</button>
                                    <button type="button" disabled={savingDetails} onClick={() => setEditingDetails(false)} className={`rounded-lg px-3 py-2 text-sm ${styles.buttonFrost}`}>Cancel</button>
                                </div>
                            </form>
                        )}
                        <p
                            className={`mt-2 text-sm w-full max-w-lg ${styles.secondaryText}`}
                        >
                            Answer the questions to complete the mock exam. You can submit anytime and review your results afterward.
                        </p>
                    </header>

                    <div className="grid items-start gap-2.5 lg:grid-cols-[17rem_minmax(0,1fr)]">
                        <aside
                            className="order-2 space-y-2.5 lg:sticky lg:top-20 lg:order-1"
                            aria-label="Exam overview"
                        >
                            <section
                                className={`rounded-lg border p-4 ${styles.border} ${styles.secondaryBg}`}
                                aria-label="Question progress"
                            >
                                <div className="flex items-center justify-between text-sm">
                                    <span
                                        className={`font-medium ${styles.blueText}`}
                                    >
                                        Questions
                                    </span>
                                    <span className={styles.studyMutedText}>
                                        {answeredCount}/
                                        {material.questions.length} answered
                                    </span>
                                </div>
                                <div
                                    role="progressbar"
                                    aria-label="Exam completion"
                                    aria-valuemin={0}
                                    aria-valuemax={material.questions.length}
                                    aria-valuenow={answeredCount}
                                    className={`mt-3 h-1.5 overflow-hidden rounded-full ${styles.stepTrack}`}
                                >
                                    <div
                                        className={`h-full rounded-full transition-[width] duration-150 motion-reduce:transition-none ${styles.stepProgress}`}
                                        style={{
                                            width: `${
                                                material.questions.length
                                                    ? (answeredCount /
                                                          material.questions
                                                              .length) *
                                                      100
                                                    : 0
                                            }%`,
                                        }}
                                    />
                                </div>
                                <nav
                                    className="mt-4 grid grid-cols-5 gap-1 sm:grid-cols-6"
                                    aria-label="Question navigator"
                                >
                                    {material.questions.map(
                                        (question, index) => {
                                            const key =
                                                question.id || question.prompt;
                                            const isAnswered = isAnswerComplete(question, answers[key]);
                                            const isCurrent =
                                                activeQuestion === index;
                                            const blockedAhead =
                                                index > activeQuestion &&
                                                !isCurrentQuestionAnswered;

                                            return (
                                                <button
                                                    key={key}
                                                    type="button"
                                                    disabled={blockedAhead}
                                                    aria-current={
                                                        isCurrent
                                                            ? "step"
                                                            : undefined
                                                    }
                                                    aria-label={`Go to question ${index + 1}, ${isAnswered ? "answered" : "not answered"}${blockedAhead ? ", answer the current question first" : ""}`}
                                                    onClick={() =>
                                                        goToQuestion(index)
                                                    }
                                                    className={`flex h-10 items-center justify-center rounded-lg border text-sm font-semibold ${isCurrent ? styles.studySelected : isAnswered ? styles.studySuccess : `${styles.border} ${styles.secondaryText} ${styles.secondaryBgHover}`} ${styles.studyFocusRing} disabled:cursor-not-allowed disabled:opacity-40`}
                                                >
                                                    {index + 1}
                                                </button>
                                            );
                                        }
                                    )}
                                </nav>

                                {attempts.length > 0 && (
                                    <details className="mt-4">
                                        <summary className="cursor-pointer text-xs font-medium hover:text-blue-500 hover:underline">
                                            Past attempts ({attempts.length})
                                        </summary>
                                        <ol className="mt-2 space-y-2 text-sm">
                                            {[...attempts]
                                                .reverse()
                                                .map((attempt, index) => {
                                                    const attemptIndex =
                                                        attempts.length -
                                                        index -
                                                        1;
                                                    const attemptKey = `${attempt.completedAt}-${attemptIndex}`;
                                                    const isSelected =
                                                        viewedAttemptKey ===
                                                        attemptKey;
                                                    return (
                                                        <li key={attemptKey}>
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    setViewedAttemptKey(
                                                                        attemptKey
                                                                    )
                                                                }
                                                                aria-pressed={
                                                                    isSelected
                                                                }
                                                                className={`w-full rounded-lg border p-2 text-left ${styles.border} ${isSelected ? styles.studySelected : styles.secondaryBgHover} ${styles.studyFocusRing}`}
                                                            >
                                                                <span className="block">
                                                                    {formatAttemptDate(
                                                                        attempt.completedAt
                                                                    )}
                                                                </span>
                                                                <span
                                                                    className={`mt-1 block text-xs ${styles.studyMutedText}`}
                                                                >
                                                                    {attempt.score ===
                                                                    null
                                                                        ? "Self-review"
                                                                        : `${attempt.score}%`}{" "}
                                                                    · View
                                                                    answers
                                                                </span>
                                                            </button>
                                                        </li>
                                                    );
                                                })}
                                        </ol>
                                    </details>
                                )}
                            </section>

                            {(submitted || viewedAttempt) && (
                                <section
                                    className={`rounded-lg border p-4 ${styles.border} ${styles.secondaryBg}`}
                                    aria-labelledby="sidebar-exam-results"
                                >
                                    <h2
                                        id="sidebar-exam-results"
                                        className={`font-semibold ${styles.blueText}`}
                                    >
                                        Exam results
                                    </h2>
                                    <p className="mt-2 text-xl font-semibold">
                                        {displayScore === null
                                            ? "Self-review"
                                            : `${displayScore}%`}
                                    </p>
                                    {displayScore !== null && (
                                        <p
                                            className={`mt-1 text-sm ${styles.secondaryText}`}
                                        >
                                            {displayCorrectCount} of{" "}
                                            {gradableQuestions.length} graded
                                            correct
                                        </p>
                                    )}

                                    <button
                                        type="button"
                                        onClick={retake}
                                        className={`mt-4 min-h-10 w-full rounded-lg px-3 text-sm font-medium ${styles.buttonFrost}`}
                                    >
                                        Retake exam
                                    </button>
                                    {submitted && !viewedAttempt && (
                                        <button
                                            type="button"
                                            onClick={makeFlashcards}
                                            className={`mt-2 min-h-10 w-full rounded-lg px-3 text-sm font-medium ${styles.studyGhostButton} ${styles.studyFocusRing}`}
                                        >
                                            Make flashcards from missed answers
                                        </button>
                                    )}
                                </section>
                            )}
                        </aside>

                        <div className="order-1 min-w-0 space-y-4 lg:order-2">
                            {actionError && (
                                <p
                                    role="alert"
                                    className={`rounded-lg px-4 py-3 text-sm ${styles.studyDanger}`}
                                >
                                    {actionError}
                                    {pendingSubmission && <button type="button" className="ml-3 underline" onClick={async () => { const payload = pendingSubmission; try { const { attempts: saved } = await apiRequest(`/study-materials/${encodeURIComponent(materialId)}/attempts`, { method: "POST", body: JSON.stringify(payload) }); setAttempts(saved || []); setPendingSubmission(null); submissionIdRef.current = ""; setActionError(""); } catch (error) { setActionError(error.message); } }}>Retry submission</button>}
                                </p>
                            )}
                            {viewedAttempt ? (
                                <section
                                    className="space-y-4"
                                    aria-labelledby="attempt-review-heading"
                                >
                                    {material.questions.map(
                                        (question, index) => {
                                            const key =
                                                question.id || question.prompt;
                                            const response =
                                                viewedAnswers[key] || "";
                                            const responseMap = parseMatchingAnswer(response);
                                            const correctMap = parseMatchingAnswer(question.answer);
                                            return (
                                                <article
                                                    key={key}
                                                    className={`rounded-lg border p-4 sm:p-6 ${styles.border} ${styles.secondaryBg}`}
                                                >
                                                    <p
                                                        className={`text-xs font-semibold uppercase tracking-wide ${styles.blueText}`}
                                                    >
                                                        Question{" "}
                                                        {String(
                                                            index + 1
                                                        ).padStart(2, "0")}{" "}
                                                        · {question.type}
                                                    </p>
                                                    <p className="mt-2 text-sm leading-6">
                                                        {question.prompt}
                                                    </p>
                                                    {question.type === "Matching Type" && (
                                                        <>
                                                            <dl className="mt-4 space-y-2">
                                                                {question.matchingTerms.map((term, termIndex) => {
                                                                    const position = String(termIndex + 1);
                                                                    const isCorrectMatch = normalizeAnswer(responseMap[position]) === normalizeAnswer(correctMap[position]);
                                                                    return <div key={`${question.id}-${position}`} className={`grid gap-2 rounded-lg border p-3 text-sm sm:grid-cols-[1fr_1fr] ${isCorrectMatch ? styles.greenBorder : styles.redBorder}`}><dt>{position}. {term}</dt><dd><span className={styles.studyMutedText}>Your match: </span>{responseMap[position] || "No answer"}<br /><span className={styles.studyMutedText}>Correct: </span>{correctMap[position]}</dd></div>;
                                                                })}
                                                            </dl>
                                                            {question.explanation && <p className={`mt-3 rounded-lg border p-3 text-sm ${styles.border} ${styles.secondaryBg}`}><strong>Explanation: </strong>{question.explanation}</p>}
                                                        </>
                                                    )}
                                                    {question.options && (
                                                        <ol
                                                            className="mt-4 space-y-2"
                                                            aria-label={`Choices for question ${index + 1}`}
                                                        >
                                                            {question.options.map(
                                                                (option) => {
                                                                    const isCorrectChoice =
                                                                        normalizeAnswer(
                                                                            option
                                                                        ) ===
                                                                        normalizeAnswer(
                                                                            question.answer
                                                                        );
                                                                    const isSelectedChoice =
                                                                        normalizeAnswer(
                                                                            option
                                                                        ) ===
                                                                        normalizeAnswer(
                                                                            response
                                                                        );
                                                                    const choiceStyle =
                                                                        isCorrectChoice
                                                                            ? `${styles.greenBg2} ${styles.greenBg2Hover} ${styles.greenBorder}`
                                                                            : isSelectedChoice
                                                                              ? `${styles.redBg2} ${styles.redBg2Hover} ${styles.redBorder}`
                                                                              : `${styles.border} ${styles.secondaryBg} border`;

                                                                    return (
                                                                        <li
                                                                            key={
                                                                                option
                                                                            }
                                                                            className={`flex min-h-10 items-center justify-between gap-3 rounded-lg  p-3 text-sm ${choiceStyle}`}
                                                                        >
                                                                            <span>
                                                                                {
                                                                                    option
                                                                                }
                                                                            </span>
                                                                            <span className="shrink-0 text-xs font-semibold">
                                                                                {isCorrectChoice
                                                                                    ? "Correct answer"
                                                                                    : isSelectedChoice
                                                                                      ? "Your answer"
                                                                                      : ""}
                                                                            </span>
                                                                        </li>
                                                                    );
                                                                }
                                                            )}
                                                        </ol>
                                                    )}
                                                </article>
                                            );
                                        }
                                    )}
                                </section>
                            ) : (
                                <form
                                    onSubmit={(event) => {
                                        event.preventDefault();
                                        if (!submitted) requestSubmit();
                                    }}
                                    className="space-y-4"
                                >
                                    {material.questions.map(
                                        (question, index) => {
                                            if (index !== activeQuestion)
                                                return null;
                                            const key =
                                                question.id || question.prompt;
                                            const userAnswer =
                                                answers[key] || "";
                                            const matchingValues = parseMatchingAnswer(userAnswer);
                                            const correctMap = parseMatchingAnswer(question.answer);
                                            return (
                                                <fieldset
                                                    key={key}
                                                    id={`exam-question-${index}`}
                                                    className={`relative flex flex-col scroll-mt-44 rounded-lg border p-4 sm:p-6 ${styles.border} ${styles.secondaryBg}`}
                                                >
                                                    <p
                                                        className={`text-xs uppercase font-bold text-blue-500 mb-4`}
                                                    >
                                                        Question{" "}
                                                        {String(
                                                            index + 1
                                                        ).padStart(2, "0")}
                                                    </p>
                                                    <p className="mt-1 text-sm leading-6">
                                                        {question.prompt}
                                                    </p>
                                                    {question.type === "Matching Type" ? (
                                                        <div className="mt-4 space-y-3">
                                                            {question.matchingTerms.map((term, termIndex) => {
                                                                const position = String(termIndex + 1);
                                                                const isCorrectMatch = normalizeAnswer(matchingValues[position]) === normalizeAnswer(correctMap[position]);
                                                                return <label key={`${question.id}-${position}`} className={`grid items-center gap-2 rounded-lg border p-3 text-sm sm:grid-cols-[1fr_1fr] ${styles.primaryText} ${submitted ? isCorrectMatch ? styles.greenBorder : styles.redBorder : styles.border}`}>
                                                                    <span>{position}. {term}</span>
                                                                    <select aria-label={`Match for ${term}`} value={matchingValues[position] || ""} disabled={submitted} onChange={(event) => {
                                                                        const next = { ...matchingValues, [position]: event.target.value };
                                                                        setAnswer(question, JSON.stringify(next));
                                                                    }} className={`w-full rounded-lg border px-3 py-2 ${styles.studyInput}`}>
                                                                        <option value="">Choose a definition</option>
                                                                        {question.matchingOptions.map((option) => <option key={option} value={option} disabled={Object.entries(matchingValues).some(([otherPosition, value]) => otherPosition !== position && value === option)}>{option}</option>)}
                                                                    </select>
                                                                    {submitted && <span className={`sm:col-span-2 text-xs ${styles.secondaryText}`}>Your match: {matchingValues[position] || "No answer"} · Correct: {correctMap[position]}</span>}
                                                                </label>;
                                                            })}
                                                            {submitted && question.explanation && <p className={`rounded-lg border p-3 text-sm ${styles.border} ${styles.secondaryBg}`}><strong>Explanation: </strong>{question.explanation}</p>}
                                                        </div>
                                                    ) : question.options ? (
                                                        <div
                                                            className="mt-3 space-y-1.5"
                                                            role="radiogroup"
                                                            aria-label={`Answers for question ${index + 1}`}
                                                        >
                                                            {question.options.map(
                                                                (option) => {
                                                                    const selected =
                                                                        userAnswer ===
                                                                        option;
                                                                    const answerStyle =
                                                                        submitted
                                                                            ? option ===
                                                                              question.answer
                                                                                ? `${styles.greenBg2} ${styles.greenBg2Hover} ${styles.greenBorder}`
                                                                                : selected
                                                                                  ? `${styles.redBg2} ${styles.redBg2Hover} ${styles.redBorder}`
                                                                                  : `${styles.border} ${styles.secondaryBg}`
                                                                            : selected
                                                                              ? `${styles.blueBg2} ${styles.blueBorder}`
                                                                              : `${styles.border} ${styles.secondaryBgHover}`;
                                                                    return (
                                                                        <label
                                                                            key={
                                                                                option
                                                                            }
                                                                            className={`flex min-h-10 items-start gap-3 rounded-lg border p-2.5 text-sm transition-colors 
                                                                                        duration-150 motion-reduce:transition-none ${submitted ? "cursor-default" : "cursor-pointer"}
                                                                                         ${answerStyle} ${styles.studyFocusRing}`}
                                                                        >
                                                                            <input
                                                                                type="radio"
                                                                                name={`question-${index}`}
                                                                                value={
                                                                                    option
                                                                                }
                                                                                checked={
                                                                                    selected
                                                                                }
                                                                                disabled={
                                                                                    submitted
                                                                                }
                                                                                onChange={() =>
                                                                                    setAnswer(
                                                                                        question,
                                                                                        option
                                                                                    )
                                                                                }
                                                                                className={`mt-0.5 h-4 w-4 shrink-0 ${styles.studyAccent} ${styles.studyFocusRing}`}
                                                                            />
                                                                            <span className="min-w-0 flex-1">
                                                                                {
                                                                                    option
                                                                                }
                                                                            </span>
                                                                        </label>
                                                                    );
                                                                }
                                                            )}
                                                        </div>
                                                    ) : (
                                                        <textarea
                                                            value={userAnswer}
                                                            onChange={(event) =>
                                                                setAnswer(
                                                                    question,
                                                                    event.target
                                                                        .value
                                                                )
                                                            }
                                                            disabled={submitted}
                                                            rows={
                                                                question.type ===
                                                                "Essay"
                                                                    ? 6
                                                                    : 3
                                                            }
                                                            placeholder="Write your answer…"
                                                            aria-label={`Your answer to question ${index + 1}`}
                                                            className={`mt-3 w-full rounded-lg border px-3 py-2 text-sm ${styles.studyInput} ${styles.studyPlaceholder}`}
                                                        />
                                                    )}

                                                    <footer
                                                        className={`mt-auto flex items-center justify-between gap-3 px-4 pt-8 pb-4 rounded-b-lg ${styles.secondaryBg} sm:-mx-6 sm:-mb-6 sm:px-6`}
                                                    >
                                                        <button
                                                            type="button"
                                                            aria-label={
                                                                isCurrentQuestionAnswered
                                                                    ? "Previous question"
                                                                    : "Answer this question before continuing"
                                                            }
                                                            title={
                                                                isCurrentQuestionAnswered
                                                                    ? "Previous question"
                                                                    : "Answer this question before continuing"
                                                            }
                                                            disabled={
                                                                activeQuestion ===
                                                                    0 ||
                                                                !isCurrentQuestionAnswered
                                                            }
                                                            onClick={() =>
                                                                goToQuestion(
                                                                    activeQuestion -
                                                                        1
                                                                )
                                                            }
                                                            className={`inline-flex h-10 w-10 items-center justify-center rounded-lg ${styles.blueBg2} ${styles.blueBg2hover} ${styles.studyFocusRing} disabled:cursor-not-allowed disabled:opacity-40`}
                                                        >
                                                            <ChevronLeft
                                                                className="h-5 w-5"
                                                                aria-hidden="true"
                                                            />
                                                        </button>
                                                        <span
                                                            className={`text-sm ${styles.studyMutedText}`}
                                                        >
                                                            Question{" "}
                                                            {activeQuestion + 1}{" "}
                                                            of{" "}
                                                            {
                                                                material
                                                                    .questions
                                                                    .length
                                                            }
                                                        </span>
                                                        {activeQuestion <
                                                        material.questions
                                                            .length -
                                                            1 ? (
                                                            <button
                                                                type="button"
                                                                disabled={
                                                                    !isCurrentQuestionAnswered
                                                                }
                                                                aria-label={
                                                                    isCurrentQuestionAnswered
                                                                        ? "Next question"
                                                                        : "Answer this question before continuing"
                                                                }
                                                                title={
                                                                    isCurrentQuestionAnswered
                                                                        ? "Next question"
                                                                        : "Answer this question before continuing"
                                                                }
                                                                onClick={() =>
                                                                    goToQuestion(
                                                                        activeQuestion +
                                                                            1
                                                                    )
                                                                }
                                                                className={`inline-flex h-10 w-10 items-center justify-center rounded-lg  ${styles.blueBg2} ${styles.blueBg2hover} ${styles.studyFocusRing} disabled:cursor-not-allowed disabled:opacity-40`}
                                                            >
                                                                <ChevronRight
                                                                    className="h-5 w-5"
                                                                    aria-hidden="true"
                                                                />
                                                            </button>
                                                        ) : !submitted ? (
                                                            <button
                                                                type="submit"
                                                                aria-label="Submit exam"
                                                                title="Submit exam"
                                                                className={`inline-flex h-10 w-10 items-center justify-center rounded-lg ${styles.greenBg2} ${styles.greenBg2Hover} ${styles.studyFocusRing}`}
                                                            >
                                                                <CheckCircle2
                                                                    className="h-5 w-5"
                                                                    aria-hidden="true"
                                                                />
                                                            </button>
                                                        ) : (
                                                            <span
                                                                className="h-10 w-10"
                                                                aria-hidden="true"
                                                            />
                                                        )}
                                                    </footer>
                                                </fieldset>
                                            );
                                        }
                                    )}
                                </form>
                            )}
                        </div>
                    </div>
                </>
            )}

            {confirmSubmit && (
                <div
                    className="modal-overlay"
                    style={styles.studyOverlayStyle}
                    role="presentation"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget)
                            setConfirmSubmit(false);
                    }}
                >
                    <div
                        ref={confirmDialogRef}
                        tabIndex={-1}
                        role="alertdialog"
                        aria-modal="true"
                        aria-labelledby="confirm-submit-title"
                        aria-describedby="confirm-submit-description"
                        className={`w-full max-w-sm rounded-lg border p-5 ${styles.border} ${styles.secondaryBg} ${styles.shadow}`}
                    >
                        <h2 id="confirm-submit-title" className="font-semibold">
                            Submit with unanswered questions?
                        </h2>
                        <p
                            id="confirm-submit-description"
                            className={`mt-2 text-sm ${styles.secondaryText}`}
                        >
                            {material.questions.length - answeredCount}{" "}
                            unanswered. Submit anyway?
                        </p>
                        <div className="mt-5 flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setConfirmSubmit(false)}
                                className={`min-h-10 px-4 text-sm ${styles.studyGhostButton} ${styles.studyFocusRing}`}
                            >
                                Keep working
                            </button>
                            <button
                                type="button"
                                onClick={submitExam}
                                className={`min-h-10 rounded-lg px-4 text-sm font-medium ${styles.studyPrimaryButton} ${styles.studyFocusRing}`}
                            >
                                Submit anyway
                            </button>
                        </div>
                    </div>
                </div>
            )}
            {blocker.state === "blocked" && (
                <div
                    className="modal-overlay"
                    style={styles.studyOverlayStyle}
                    role="presentation"
                >
                    <div
                        ref={leaveDialogRef}
                        tabIndex={-1}
                        role="alertdialog"
                        aria-modal="true"
                        aria-labelledby="leave-exam-title"
                        aria-describedby="leave-exam-description"
                        className={`w-full max-w-sm rounded-lg border p-5 ${styles.border} ${styles.secondaryBg} ${styles.shadow}`}
                    >
                        <h2 id="leave-exam-title" className="font-semibold">
                            Leave this exam?
                        </h2>
                        <p
                            id="leave-exam-description"
                            className={`mt-2 text-sm ${styles.secondaryText}`}
                        >
                            Your answers will be saved, so you can resume later
                            or retake the exam.
                        </p>
                        {leaveError && (
                            <p
                                role="alert"
                                className={`mt-3 text-sm ${styles.studyDanger}`}
                            >
                                {leaveError}
                            </p>
                        )}
                        <div className="mt-5 flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => blocker.reset?.()}
                                disabled={savingLeave}
                                className={`min-h-10 px-4 text-sm ${styles.studyGhostButton} ${styles.studyFocusRing}`}
                            >
                                Stay in exam
                            </button>
                            <button
                                type="button"
                                onClick={confirmLeave}
                                disabled={savingLeave}
                                className={`min-h-10 rounded-lg px-4 text-sm font-medium ${styles.studyPrimaryButton} ${styles.studyFocusRing}`}
                            >
                                {savingLeave ? "Saving…" : "Leave exam"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

