import { formatTimer } from "../../../features/focus-session/utils/timerUtils";
import Styling from "../../theme/Styling";

export default function FocusTimer({ remaining, progress, phase }) {
    const styles = Styling();
    const radius = 52;
    const circumference = 2 * Math.PI * radius;
    return (
        <section 
            aria-label={`${phase === "study" ? "Study" : "Break"} timer`} 
        >
            <div className="relative mx-auto aspect-square w-full max-w-64">
                <svg 
                    viewBox="0 0 128 128" 
                    className="h-full w-full -rotate-90" aria-hidden="true"
                >
                    <circle 
                        cx="64" 
                        cy="64" 
                        r={radius} 
                        fill="none" 
                        stroke="currentColor" 
                        strokeWidth="7" 
                        className={styles.stepTrack} 
                    />
                    <circle 
                        cx="64" 
                        cy="64" 
                        r={radius} 
                        fill="none" 
                        stroke="currentColor" 
                        strokeWidth="7"
                        strokeLinecap="round" 
                        className="text-blue-500 transition-[stroke-dashoffset] duration-500" 
                        strokeDasharray={circumference} 
                        strokeDashoffset={circumference * (1 - progress / 100)} 
                    />
                </svg>
                <div className="absolute inset-0 grid place-items-center">
                    <div>
                        <p 
                            className="whitespace-nowrap px-1 text-center font-mono text-[1.65rem] font-semibold leading-none tracking-[-0.04em] tabular-nums" 
                            aria-live="polite"
                        >
                            {formatTimer(remaining)}
                        </p>
                        <p 
                            className={`mt-2 text-center text-xs uppercase tracking-[0.15em] ${styles.secondaryText}`}
                        >
                            {phase === "study" ? "Study" : "Break"}
                        </p>
                    </div>
                </div>
            </div>
        </section>
    );
}
