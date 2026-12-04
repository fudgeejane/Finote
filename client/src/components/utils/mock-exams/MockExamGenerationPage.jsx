import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, RotateCcw } from "lucide-react";
import { useAuth } from "../../../auth/AuthContext";
import Styling from "../../theme/Styling";

export default function MockExamGenerationPage() {
    const styles = Styling();
    const location = useLocation();
    const navigate = useNavigate();
    const { apiRequest } = useAuth();
    const configuration = location.state?.configuration;
    const [progress, setProgress] = useState(4);
    const [error, setError] = useState("");
    const [retryableInterruption, setRetryableInterruption] = useState(false);
    const [retry, setRetry] = useState(0);
    const progressPercent = Math.round(progress);

    useEffect(() => {
        if (!configuration) {
            navigate("/mock-exams", { replace: true });
            return undefined;
        }

        let active = true;
        let redirectTimer;
        const progressTimer = window.setInterval(() => {
            setProgress((current) => Math.min(92, current + Math.max(0.5, (92 - current) * 0.035)));
        }, 350);

        apiRequest("/study-materials/generate", {
            method: "POST",
            body: JSON.stringify({ ...configuration, type: "mock-exams" }),
        }).then(({ material }) => {
            if (!material?.id) throw new Error("Finnie finished, but the exam could not be opened.");
            if (!active) return;
            window.clearInterval(progressTimer);
            setProgress(100);
            redirectTimer = window.setTimeout(() => {
                navigate(`/mock-exams/${encodeURIComponent(material.id)}`, {
                    replace: true,
                    state: { readyToStart: true },
                });
            }, 450);
        }).catch((requestError) => {
            if (!active) return;
            window.clearInterval(progressTimer);
            setError(requestError.message || "Could not generate the mock exam.");
            setRetryableInterruption(
                requestError?.name === "AbortError" || requestError instanceof TypeError
            );
        });

        return () => {
            active = false;
            window.clearInterval(progressTimer);
            window.clearTimeout(redirectTimer);
        };
    }, [apiRequest, configuration, navigate, retry]);

    if (!configuration) return null;

    const generationTitle = error
        ? "Exam generation needs attention"
        : "Creating your mock exam";
    const generationDescription = error
        ? error
        : "Finnie is reviewing your selected notes and preparing suitable exam questions.";

    const generationPanel = (
        <section
            className={`flex min-h-80 flex-col justify-center rounded-2xl border border-dashed p-6 text-center sm:p-8 ${styles.border} ${styles.secondaryBg}`}
            aria-labelledby="mock-exam-generation-heading"
            aria-busy={!error}
        >
            <h1 id="mock-exam-generation-heading" className={styles.pageHeaderText}>
                {generationTitle}
            </h1>
            <p className={`mt-2 ${styles.pageSubheadText}`}>{generationDescription}</p>
            <div className="mx-auto mt-2 w-full max-w-2xl" role="status" aria-live="polite">
                <div className="mb-2 flex items-center justify-between gap-3 text-sm">
                    <span className={styles.secondaryText}>
                        {error ? "Generation stopped" : "Generating and checking questions"}
                    </span>
                    <span className="font-semibold tabular-nums">{progressPercent}%</span>
                </div>
                <div
                    role="progressbar"
                    aria-label="Estimated exam generation progress"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={progressPercent}
                    className={`h-2.5 overflow-hidden rounded-full ${styles.stepTrack}`}
                >
                    <div
                        className={`h-full rounded-full transition-[width] duration-300 motion-reduce:transition-none ${styles.stepProgress}`}
                        style={{ width: `${progressPercent}%` }}
                    />
                </div>
                {!error && (
                    <p className={`mt-2 text-xs ${styles.studyMutedText}`}>
                        Progress is estimated while the Finnie creates and validates the exam.
                    </p>
                )}
            </div>

            {error && retryableInterruption && (
                <div className="mt-6 flex flex-wrap justify-center gap-2">
                    <button
                        type="button"
                        onClick={() => {
                            setProgress(4);
                            setError("");
                            setRetryableInterruption(false);
                            setRetry((current) => current + 1);
                        }}
                        className={`inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-semibold ${styles.buttonPrimary}`}
                    >
                        <RotateCcw className="h-4 w-4" aria-hidden="true" />
                        Try again
                    </button>
                    
                </div>
            )}
        </section>
    );

    return (
        <div className={`study-tools-motion mx-auto w-full max-w-7xl space-y-6 ${styles.primaryText}`}>
            <div className="grid items-start gap-2.5 lg:grid-cols-[minmax(320px,0.48fr)_minmax(0,1fr)]">
                <aside className="order-1 space-y-2.5" aria-label="Exam overview">
                    <section className={`rounded-xl border p-6 ${styles.border} ${styles.secondaryBg}`}>
                        <div className={`border-b pb-4 ${styles.border}`}>
                            <Link
                            to="/mock-exams"
                            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold ${styles.buttonFrost}`}
                        >
                            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                            Back
                        </Link>
                        </div>
                        <h2 className="mt-4 break-words font-serif text-xl font-semibold">
                            {configuration.title}
                        </h2>
                        <p className={`mt-2 text-sm leading-5`}>
                            Finnie is generating this exam from your selected notes. The timer starts when you click Start Exam.
                        </p>
                    </section>
                </aside>
                <main className="order-2 min-w-0">{generationPanel}</main>
            </div>
        </div>
    );
}
