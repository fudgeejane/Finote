import { Clock3, FileQuestion, Play } from "lucide-react";

export default function MockExamReadyScreen({ material, styles, onStart }) {
    const durationMinutes = material.durationMinutes || 60;

    return (
        <section
            className={`rounded-xl border p-5 sm:p-8 ${styles.border} ${styles.secondaryBg}`}
            aria-labelledby="mock-exam-ready-title"
        >
           
            <h2 id="mock-exam-ready-title" className="mt-5 font-serif text-2xl font-semibold sm:text-3xl">
                Are you ready to take the exam?
            </h2>
            <p className={`mt-2 max-w-2xl text-sm leading-6 ${styles.secondaryText}`}>
                Your exam is ready. The timer will start only when you click Start Exam. You can move between questions and submit whenever you are finished.
            </p>

            <dl className="mt-6 grid gap-3 sm:grid-cols-2">
                <div className={`flex items-center gap-3 rounded-lg border p-4 ${styles.border} ${styles.primaryBg}`}>
                    <Clock3 className={`h-5 w-5 shrink-0 ${styles.blueText}`} aria-hidden="true" />
                    <div>
                        <dt className={`text-xs ${styles.studyMutedText}`}>Total time</dt>
                        <dd className="mt-0.5 text-sm font-semibold">{durationMinutes} minutes</dd>
                    </div>
                </div>
                <div className={`flex items-center gap-3 rounded-lg border p-4 ${styles.border} ${styles.primaryBg}`}>
                    <FileQuestion className={`h-5 w-5 shrink-0 ${styles.blueText}`} aria-hidden="true" />
                    <div>
                        <dt className={`text-xs ${styles.studyMutedText}`}>Questions</dt>
                        <dd className="mt-0.5 text-sm font-semibold">{material.questions.length}</dd>
                    </div>
                </div>
            </dl>

           

            {material.instructions && (
                <p className={`mt-5 rounded-lg border p-4 text-sm leading-6 ${styles.border} ${styles.primaryBg}`}>
                    <span className="font-semibold">Instructions: </span>{material.instructions}
                </p>
            )}

            <div className={`mt-12 border-t  flex flex-col items-end justify-end gap-2 pt-4 ${styles.border}`}>
                <button
                type="button"
                onClick={onStart}
                className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold ${styles.buttonPrimary}`}
            >
                <Play className="h-4 w-4" aria-hidden="true" />
                Start Exam
            </button>
            </div>
        </section>
    );
}
