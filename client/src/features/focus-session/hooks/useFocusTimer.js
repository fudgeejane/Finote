import { useCallback, useEffect, useRef, useState } from "react";
import { getProgressPercent, getRemainingSeconds } from "../utils/timerUtils";

export default function useFocusTimer({ durationSeconds, phaseKey, autoStart = false, onComplete }) {
    const safeDuration = Math.max(1, Math.floor(Number(durationSeconds) || 1));
    const [remaining, setRemaining] = useState(safeDuration);
    const [running, setRunning] = useState(Boolean(autoStart));
    const remainingRef = useRef(safeDuration);
    const deadlineRef = useRef(null);
    const completionRef = useRef(onComplete);
    const lastPhaseRef = useRef(phaseKey);

    useEffect(() => { completionRef.current = onComplete; }, [onComplete]);

    useEffect(() => {
        if (lastPhaseRef.current === phaseKey && remainingRef.current === safeDuration) return;
        lastPhaseRef.current = phaseKey;
        deadlineRef.current = autoStart ? Date.now() + safeDuration * 1000 : null;
        setRemaining(safeDuration);
        remainingRef.current = safeDuration;
        setRunning(Boolean(autoStart));
    }, [autoStart, phaseKey, safeDuration]);

    useEffect(() => {
        if (!running) return undefined;
        if (!deadlineRef.current) {
            deadlineRef.current = Date.now() + remainingRef.current * 1000;
        }

        const update = () => {
            if (!deadlineRef.current) return;

            const next = getRemainingSeconds(deadlineRef.current);
            if (next === remainingRef.current) return;

            remainingRef.current = next;
            setRemaining(next);
            if (next <= 0) {
                deadlineRef.current = null;
                setRunning(false);
                completionRef.current?.();
            }
        };
        update();
        const interval = window.setInterval(update, 250);
        return () => window.clearInterval(interval);
    }, [running]);

    const pause = useCallback(() => {
        if (!running) return;
        const next = getRemainingSeconds(deadlineRef.current);
        deadlineRef.current = null;
        remainingRef.current = next;
        setRemaining(next);
        setRunning(false);
    }, [running]);

    const resume = useCallback(() => {
        if (running || remaining <= 0) return;
        deadlineRef.current = Date.now() + remaining * 1000;
        setRunning(true);
    }, [remaining, running]);

    const reset = useCallback((shouldRun = false) => {
        deadlineRef.current = shouldRun ? Date.now() + safeDuration * 1000 : null;
        setRemaining(safeDuration);
        setRunning(shouldRun);
    }, [safeDuration]);

    return {
        remaining,
        running,
        pause,
        resume,
        reset,
        progress: getProgressPercent(safeDuration, remaining),
        totalSeconds: safeDuration,
    };
}
