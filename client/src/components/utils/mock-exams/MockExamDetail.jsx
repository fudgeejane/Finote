import { useMockExam } from "../../../features/mock-exams/useMockExam";
import { CheckCircle2, ChevronLeft, ChevronRight } from "lucide-react";
import Styling from "../../theme/Styling";
import { normalizeAnswer, parseMatchingAnswer } from "../../../features/mock-exams/mockExamHelpers";
import MockExamHeader from "./MockExamHeader";
import MockExamSidebar from "./MockExamSidebar";
import MockExamDialogs from "./MockExamDialogs";

export default function MockExamDetail() {
    const styles = Styling();
    const { actionError, activeQuestion, answeredCount, answers, apiRequest, attempts, blocker, confirmDialogRef, confirmLeave, confirmSubmit, displayCorrectCount, displayScore, error, goToQuestion, gradableQuestions, isCurrentQuestionAnswered, leaveDialogRef, leaveError, loading, makeFlashcards, material, materialId, pendingSubmission, requestSubmit, retake, savingLeave, setActionError, setAnswer, setAttempts, setConfirmSubmit, setPendingSubmission, setViewedAttemptKey, submissionIdRef, submitExam, submitted, updateExamDetails, viewedAnswers, viewedAttempt, viewedAttemptKey } = useMockExam();
    return (
        <div
            className={`study-tools-motion mx-auto w-full max-w-7xl space-y-6 ${styles.primaryText}`}
        >
            {loading && <p role="status" className={styles.secondaryText}>Loading mock exam…</p>}
            {error && <div role="alert" className={`rounded-lg border p-4 text-sm ${styles.studyDanger}`}>{error}</div>}
            {material && (
                <>
                    <MockExamHeader material={material} styles={styles} updateExamDetails={updateExamDetails} />

                    <div className="grid items-start gap-2.5 lg:grid-cols-[17rem_minmax(0,1fr)]">
                        <MockExamSidebar
                            material={material}
                            styles={styles}
                            answeredCount={answeredCount}
                            answers={answers}
                            activeQuestion={activeQuestion}
                            isCurrentQuestionAnswered={isCurrentQuestionAnswered}
                            goToQuestion={goToQuestion}
                            attempts={attempts}
                            viewedAttemptKey={viewedAttemptKey}
                            setViewedAttemptKey={setViewedAttemptKey}
                            submitted={submitted}
                            viewedAttempt={viewedAttempt}
                            displayScore={displayScore}
                            displayCorrectCount={displayCorrectCount}
                            gradableQuestions={gradableQuestions}
                            retake={retake}
                            makeFlashcards={makeFlashcards}
                        />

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

            <MockExamDialogs
                styles={styles}
                material={material}
                confirmSubmit={confirmSubmit}
                answeredCount={answeredCount}
                confirmDialogRef={confirmDialogRef}
                setConfirmSubmit={setConfirmSubmit}
                submitExam={submitExam}
                blocker={blocker}
                leaveDialogRef={leaveDialogRef}
                leaveError={leaveError}
                savingLeave={savingLeave}
                confirmLeave={confirmLeave}
            />
        </div>
    );
}

