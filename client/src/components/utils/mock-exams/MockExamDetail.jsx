import { useMockExam } from "../../../features/mock-exams/useMockExam";
import {
    normalizeAnswer,
    parseEnumerationAnswer,
    parseMatchingAnswer,
} from "../../../features/mock-exams/mockExamHelpers";
import Styling from "../../theme/Styling";
import MockExamDialogs from "./MockExamDialogs";
import MockExamReadyScreen from "./MockExamReadyScreen";
import MockExamResults from "./MockExamResults";
import MockExamSidebar from "./MockExamSidebar";

function SkeletonLine({ className = "" }) {
    return <span aria-hidden="true" className={`block motion-safe:animate-pulse rounded bg-current/10 ${className}`} />;
}

function MockExamLoadingSkeleton({ styles, gridClass }) {
    return (
        <div className={gridClass} role="status" aria-busy="true" aria-label="Loading mock exam">
            <span className="sr-only">Loading mock exam…</span>
            <aside aria-hidden="true" className="order-1 space-y-2.5 lg:sticky lg:top-0">
                <section className={`rounded-lg border p-4 ${styles.border} ${styles.secondaryBg}`}>
                    <SkeletonLine className="h-4 w-28" />
                    <SkeletonLine className="mt-5 h-6 w-3/4" />
                    <SkeletonLine className="mt-4 h-2.5 w-20" />
                    <SkeletonLine className="mt-2 h-3 w-2/3" />
                    <SkeletonLine className="mt-3 h-3 w-full" />
                    <SkeletonLine className="mt-1 h-3 w-4/5" />
                </section>
            </aside>
            <main aria-hidden="true" className="order-2 min-w-0">
                <section className={`rounded-xl border p-5 sm:p-8 ${styles.border} ${styles.secondaryBg}`}>
                    <SkeletonLine className="h-12 w-12 rounded-xl" />
                    <SkeletonLine className="mt-5 h-8 w-2/3" />
                    <SkeletonLine className="mt-4 h-3 w-full" />
                    <SkeletonLine className="mt-2 h-3 w-4/5" />
                    <div className="mt-6 grid gap-3 sm:grid-cols-2">
                        <SkeletonLine className={`h-[58px] rounded-lg border ${styles.border} ${styles.primaryBg}`} />
                        <SkeletonLine className={`h-[58px] rounded-lg border ${styles.border} ${styles.primaryBg}`} />
                    </div>
                    <SkeletonLine className="mt-6 h-3 w-28" />
                    <div className="mt-3 flex flex-wrap gap-2">
                        <SkeletonLine className="h-5 w-20 rounded-full" />
                        <SkeletonLine className="h-5 w-16 rounded-full" />
                        <SkeletonLine className="h-5 w-24 rounded-full" />
                        <SkeletonLine className="h-5 w-20 rounded-full" />
                    </div>
                    <SkeletonLine className="mt-6 h-11 w-28 rounded-lg" />
                </section>
            </main>
        </div>
    );
}

export default function MockExamDetail() {
    const styles = Styling();
    const {
        actionError,
        answeredCount,
        answers,
        apiRequest,
        attempts,
        blocker,
        confirmLeave,
        displayCorrectCount,
        displayScore,
        displayTimeUsedSeconds,
        error,
        gradableQuestions,
        hasStarted,
        isRetakeInProgress,
        leaveDialogRef,
        leaveError,
        loading,
        makeFlashcards,
        material,
        materialId,
        pendingSubmission,
        remainingSeconds,
        requestSubmit,
        retake,
        savingLeave,
        setActionError,
        setAnswer,
        setAttempts,
        setPendingSubmission,
        setViewedAttemptKey,
        startExam,
        submissionIdRef,
        submitted,
        viewedAnswers,
        viewedAttempt,
        viewedAttemptKey,
    } = useMockExam();

    const isReady = !hasStarted && !submitted && !viewedAttempt;
    const gridClass = "grid items-start gap-2.5 lg:grid-cols-[minmax(320px,0.48fr)_minmax(0,1fr)]";
    const questionGroups = material?.questions.reduce((groups, question, index) => {
        let group = groups.find(({ type }) => type === question.type);
        if (!group) {
            group = { type: question.type, questions: [] };
            groups.push(group);
        }
        group.questions.push({ question, index });
        return groups;
    }, []) || [];

    const retrySubmission = async () => {
        const payload = pendingSubmission;
        if (!payload) return;
        try {
            const { attempts: saved } = await apiRequest(
                `/study-materials/${encodeURIComponent(materialId)}/attempts`,
                { method: "POST", body: JSON.stringify(payload) }
            );
            setAttempts(saved || []);
            setPendingSubmission(null);
            submissionIdRef.current = "";
            setActionError("");
        } catch (saveError) {
            setActionError(saveError.message);
        }
    };

    const sidebar = (
        <MockExamSidebar
            material={material}
            styles={styles}
            answeredCount={answeredCount}
            answers={answers}
            viewedAnswers={viewedAnswers}
            attempts={attempts}
            viewedAttemptKey={viewedAttemptKey}
            setViewedAttemptKey={setViewedAttemptKey}
            submitted={submitted}
            viewedAttempt={viewedAttempt}
            isRetakeInProgress={isRetakeInProgress}
            onBackToExam={viewedAttempt ? () => setViewedAttemptKey("") : undefined}
            displayScore={displayScore}
            displayCorrectCount={displayCorrectCount}
            gradableQuestions={gradableQuestions}
            hasStarted={hasStarted}
            remainingSeconds={remainingSeconds}
            timeUsedSeconds={displayTimeUsedSeconds}
            retake={retake}
        />
    );

    return (
        <div className={`study-tools-motion mx-auto w-full max-w-7xl space-y-6 ${styles.primaryText}`}>
            {loading && !material && <MockExamLoadingSkeleton styles={styles} gridClass={gridClass} />}
            {error && <div role="alert" className={`rounded-lg border p-4 text-sm ${styles.studyDanger}`}>{error}</div>}
            {material && (
                <>
                    <div className={gridClass}>
                        {sidebar}
                        <main className="order-2 min-w-0 space-y-4">
                            {isReady ? (
                                <MockExamReadyScreen material={material} styles={styles} onStart={startExam} />
                            ) : viewedAttempt || submitted ? (
                                <MockExamResults
                                    material={material}
                                    answers={viewedAttempt ? viewedAnswers : answers}
                                    styles={styles}
                                    onMakeFlashcards={makeFlashcards}
                                    canMakeFlashcards={submitted && !viewedAttempt}
                                    isPreviousAttempt={Boolean(viewedAttempt)}
                                    actionError={viewedAttempt ? "" : actionError}
                                    pendingSubmission={viewedAttempt ? null : pendingSubmission}
                                    onRetrySubmission={retrySubmission}
                                />
                            ) : (
                                <>
                                    {actionError && (
                                        <p role="alert" className={`rounded-lg px-4 py-3 text-sm ${styles.studyDanger}`}>
                                            {actionError}
                                        </p>
                                    )}
                                    <form
                                        onSubmit={(event) => {
                                            event.preventDefault();
                                            requestSubmit();
                                        }}
                                        className="space-y-4"
                                    >
                                        <div className={`overflow-hidden rounded-xl border ${styles.border} ${styles.secondaryBg}`}>
                                            {questionGroups.map(({ type, questions }, groupIndex) => (
                                                <section
                                                    key={type}
                                                    className={groupIndex > 0 ? `border-t ${styles.border}` : ""}
                                                >
                                                    <div className="flex items-center gap-3 p-6">
                                                        <h2 className={`text-sm font-bold uppercase tracking-wide ${styles.blueText}`}>
                                                            {type}
                                                        </h2>
                                                    </div>
                                                    {questions.map(({ question, index }) => {
                                                const key = question.id || question.prompt;
                                                const userAnswer = answers[key] || "";
                                                const matchingValues = parseMatchingAnswer(userAnswer);
                                                const enumerationValues = parseEnumerationAnswer(userAnswer);

                                                return (
                                                    <div key={key}>
                                                        <fieldset
                                                            id={`exam-question-${index}`}
                                                            className="relative flex scroll-mt-44 flex-col px-6 py-4"
                                                        >

                                                            <div className='flex items-start gap-3'>
                                                                <p>{String(index + 1).padStart(2, "0")}.</p>
                                                                <p>{question.prompt}</p>
                                                            </div>
                                                            
                                                           

                                                            {question.type === "Matching Type" ? (
                                                                <div className="mt-4 space-y-2">
                                                                    {(question.matchingTerms || []).map((term, termIndex) => {
                                                                        const position = String(termIndex + 1);
                                                                        return (
                                                                            <label
                                                                                key={`${key}-${position}`}
                                                                                className={`grid items-center gap-2 rounded-lg border p-3 text-sm sm:grid-cols-[1fr_1fr] ${styles.primaryText} ${styles.border}`}
                                                                            >
                                                                                <span>{position}. {term}</span>
                                                                                <select
                                                                                    aria-label={`Match for ${term}`}
                                                                                    value={matchingValues[position] || ""}
                                                                                    onChange={(event) => setAnswer(question, JSON.stringify({
                                                                                        ...matchingValues,
                                                                                        [position]: event.target.value,
                                                                                    }))}
                                                                                    className={`w-full rounded-lg border px-4`}
                                                                                >
                                                                                    <option value="">Choose a definition</option>
                                                                                    {(question.matchingOptions || []).map((option) => (
                                                                                        <option
                                                                                            key={option}
                                                                                            value={option}
                                                                                            disabled={Object.entries(matchingValues).some(
                                                                                                ([otherPosition, value]) => otherPosition !== position && value === option
                                                                                            )}
                                                                                        >
                                                                                            {option}
                                                                                        </option>
                                                                                    ))}
                                                                                </select>
                                                                            </label>
                                                                        );
                                                                    })}
                                                                </div>
                                                            ) : question.type === "Enumeration" ? (
                                                                <div className="mt-4 space-y-3">
                                                                    {(question.answerItems || []).map((_, itemIndex) => {
                                                                        return (
                                                                            <label key={`${key}-item-${itemIndex}`} className={`block text-sm ${styles.primaryText}`}>
                                                                                <input
                                                                                    type="text"
                                                                                    value={enumerationValues[itemIndex] || ""}
                                                                                    onChange={(event) => {
                                                                                        const next = [...enumerationValues];
                                                                                        next[itemIndex] = event.target.value;
                                                                                        setAnswer(question, JSON.stringify(next));
                                                                                    }}
                                                                                    placeholder={`Write your answer...`}
                                                                                    aria-label={`Write your answer...`}
                                                                                    className={`mt-1.5 ml-8 w-[calc(100%-2rem)] min-w-0 max-w-full rounded-lg border px-3 py-2.5 text-sm ${styles.studyInput} ${styles.studyPlaceholder}`}
                                                                                />
                                                                            </label>
                                                                        );
                                                                    })}
                                                                </div>
                                                            ) : question.options ? (
                                                                <div className="mt-4 pl-8 grid grid-cols-1 gap-2 sm:grid-cols-2" role="radiogroup" aria-label={`Answers for question ${index + 1}`}>
                                                                    {question.options.map((option) => {
                                                                        const selected = normalizeAnswer(userAnswer) === normalizeAnswer(option);
                                                                        return (
                                                                            <label
                                                                                key={option}
                                                                                className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm transition-colors ${selected ? `${styles.blueBg2} ${styles.blueBorder}` : `${styles.border} ${styles.secondaryBgHover}`} ${styles.studyFocusRing}`}
                                                                            >
                                                                                <input
                                                                                    type="radio"
                                                                                    name={`question-${index}`}
                                                                                    value={option}
                                                                                    checked={selected}
                                                                                    onChange={() => setAnswer(question, option)}
                                                                                    className={`mt-0.5 h-4 w-4 shrink-0 ${styles.studyAccent} ${styles.studyFocusRing}`}
                                                                                />
                                                                                <span className="min-w-0 flex-1">{option}</span>
                                                                            </label>
                                                                        );
                                                                    })}
                                                                </div>
                                                            ) : (
                                                                <textarea
                                                                    value={userAnswer}
                                                                    onChange={(event) => setAnswer(question, event.target.value)}
                                                                    rows={question.type === "Essay" || question.type === "Problem Solving" ? 6 : 3}
                                                                    placeholder="Write your answer…"
                                                                    aria-label={`Your answer to question ${index + 1}`}
                                                                    className={`mt-4 ml-8 w-[calc(100%-2rem)] min-w-0 max-w-full resize-y rounded-lg border px-3 py-2 text-sm ${styles.input}`}
                                                                />
                                                            )}
                                                        </fieldset>
                                                    </div>
                                                );
                                                    })}
                                                </section>
                                            ))}

                                            <footer className={`flex flex-col gap-3 border-t p-5 sm:flex-row sm:items-center sm:justify-between ${styles.border}`}>
                                                <p role="status" aria-live="polite" className={`text-sm ${styles.secondaryText}`}>
                                                    Complete all questions to submit.
                                                </p>
                                                <button
                                                    type="submit"
                                                    disabled={answeredCount < material.questions.length}
                                                    className={`inline-flex min-h-11 items-center justify-center rounded-lg px-5 text-sm font-semibold ${styles.buttonPrimary} disabled:cursor-not-allowed disabled:opacity-50`}
                                                >
                                                    Submit Exam
                                                </button>
                                            </footer>
                                        </div>
                                    </form>
                                </>
                            )}
                        </main>
                    </div>
                </>
            )}

            <MockExamDialogs
                styles={styles}
                material={material}
                blocker={blocker}
                leaveDialogRef={leaveDialogRef}
                leaveError={leaveError}
                savingLeave={savingLeave}
                isRetakeInProgress={isRetakeInProgress}
                confirmLeave={confirmLeave}
            />
        </div>
    );
}
