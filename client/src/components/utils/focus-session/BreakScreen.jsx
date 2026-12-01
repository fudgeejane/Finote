import Styling from "../../theme/Styling";
import FocusTimer from "./FocusTimer";

export default function BreakScreen({ timer }) {
    const styles = Styling();

    return (
        <main className={`grid h-dvh max-h-dvh place-items-center overflow-hidden p-6 text-center ${styles.primaryText}`}>
            <div className="w-full max-w-xl">
                
            
            
                 <div className={`mx-auto  max-w-sm `}>
                    <FocusTimer
                        remaining={timer.remaining}
                        progress={timer.progress}
                        phase="break"
                    />
                </div>

                <p className={`mx-auto mt-3 max-w-xs text-sm leading-6 ${styles.secondaryText}`}>
                    Rest your eyes, stretch, or get some water. Continue studying when the break timer ends.
                </p>

            </div>
        </main>
    );
}
