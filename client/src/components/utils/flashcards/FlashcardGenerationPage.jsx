import { useEffect, useState } from "react";
import { ArrowLeft, RotateCcw } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../../auth/AuthContext";
import Styling from "../../theme/Styling";
import toast from "../shared/toast.js";

export default function FlashcardGenerationPage() {
    const styles = Styling();
    const location = useLocation();
    const navigate = useNavigate();
    const { apiRequest } = useAuth();
    const configuration = location.state?.configuration;
    const [progress, setProgress] = useState(4);
    const [error, setError] = useState("");
    const [canRetry, setCanRetry] = useState(false);
    const [retryAfterSeconds, setRetryAfterSeconds] = useState(0);
    const [retry, setRetry] = useState(0);
    const progressPercent = Math.round(progress);
    const isCoolingDown = retryAfterSeconds > 0;

    useEffect(() => {
        if (!isCoolingDown) return undefined;
        const cooldownTimer = window.setInterval(() => {
            setRetryAfterSeconds((current) => Math.max(0, current - 1));
        }, 1000);
        return () => window.clearInterval(cooldownTimer);
    }, [isCoolingDown]);

    useEffect(() => {
        if (!configuration) {
            navigate("/flashcards", { replace: true });
            return undefined;
        }

        let active = true;
        let redirectTimer;
        const progressTimer = window.setInterval(() => {
            setProgress((current) => Math.min(92, current + Math.max(0.5, (92 - current) * 0.035)));
        }, 350);

        apiRequest("/study-materials/generate", {
            method: "POST",
            body: JSON.stringify({ ...configuration, type: "flashcards" }),
        }).then(({ material }) => {
            if (!material?.id) throw new Error("Finnie finished, but the flashcards could not be opened.");
            if (!active) return;
            window.clearInterval(progressTimer);
            setProgress(100);
            toast.success("Flashcards generated and saved.");
            redirectTimer = window.setTimeout(() => {
                navigate(`/flashcards/${encodeURIComponent(material.id)}`, { replace: true });
            }, 450);
        }).catch((requestError) => {
            if (!active) return;
            window.clearInterval(progressTimer);
            setError(requestError.message || "Could not generate the flashcards.");
            const retryDelay = Math.max(0, Math.ceil(Number(requestError?.retryAfterSeconds) || 0));
            setRetryAfterSeconds(retryDelay);
            setCanRetry(
                requestError?.name === "AbortError"
                || requestError instanceof TypeError
                || requestError?.status === 429
            );
        });

        return () => {
            active = false;
            window.clearInterval(progressTimer);
            window.clearTimeout(redirectTimer);
        };
    }, [apiRequest, configuration, navigate, retry]);

    if (!configuration) return null;

    return (
        <div className={`study-tools-motion mx-auto w-full max-w-7xl space-y-4 ${styles.primaryText}`}>
            <header>
                <Link
                    to="/flashcards"
                    className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold ${styles.buttonFrost}`}
                >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    Back
                </Link>
                <h1 className="mt-6 break-words font-serif text-2xl font-semibold sm:text-3xl">
                    {configuration.title}
                </h1>
                <p className={`mt-2 text-sm ${styles.secondaryText}`}>
                    Finnie is creating your flashcards from the selected notes.
                </p>
            </header>

            <section className="flex flex-col items-center" aria-label="Flashcard generation">
                <div
                    className={`flex h-[44vh] min-h-[20rem] max-h-[34rem] w-full flex-col items-center justify-center rounded-2xl border px-5 py-6 text-center sm:px-10 ${styles.border} ${styles.secondaryBg}`}
                    role="status"
                    aria-live="polite"
                    aria-busy={!error}
                >
                    <h2 className="mt-4 text-xl font-semibold">
                        {error ? "Flashcard generation needs attention" : "Creating your flashcards"}
                    </h2>
                    <p className={`mt-2 max-w-xl text-sm ${styles.secondaryText}`}>
                        {error || "Finnie is reviewing your notes and preparing a study deck."}
                    </p>
                    {!error && (
                        <div className="mt-8 w-full max-w-2xl">
                            <div className={`mb-2 flex items-center justify-between gap-3 text-sm ${styles.secondaryText}`}>
                                <span>Generating flashcards</span>
                                <span className="font-semibold tabular-nums">{progressPercent}%</span>
                            </div>
                            <div
                                role="progressbar"
                                aria-label="Estimated flashcard generation progress"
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
                            <p className={`mt-2 text-xs ${styles.studyMutedText}`}>
                                Progress is estimated and reaches 100% when generation finishes.
                            </p>
                        </div>
                    )}
                    {error && (
                        <div className="mt-6 flex flex-wrap justify-center gap-2">
                            {canRetry && (
                                <button
                                    type="button"
                                    disabled={isCoolingDown}
                                    onClick={() => {
                                        setProgress(4);
                                        setError("");
                                        setCanRetry(false);
                                        setRetryAfterSeconds(0);
                                        setRetry((current) => current + 1);
                                    }}
                                    className={`inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60 ${styles.buttonPrimary}`}
                                >
                                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                                    {isCoolingDown ? `Try again in ${retryAfterSeconds}s` : "Try again"}
                                </button>
                            )}
                            <Link
                                to="/flashcards"
                                className={`inline-flex min-h-11 items-center rounded-lg px-4 text-sm font-semibold ${styles.buttonFrost}`}
                            >
                                Back to flashcards
                            </Link>
                        </div>
                    )}
                </div>
            </section>
        </div>
    );
}
