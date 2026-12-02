import { Heart } from "lucide-react";

export default function RecallRushLives({ lives, styles }) {
    const remainingLives = Math.min(10, Math.max(0, lives));

    return (
        <div
            className="inline-flex items-center gap-2"
            role="img"
            aria-label={`${remainingLives} of 10 lives remaining`}
        >
            <span className="inline-flex items-center gap-0.5" aria-hidden="true">
                {Array.from({ length: 10 }, (_, index) => (
                    <Heart
                        key={index}
                        className={`h-3 w-3 ${
                            index < remainingLives
                                ? "fill-red-500 text-red-500"
                                : styles.secondaryText
                        }`}
                    />
                ))}
            </span>
            <span className="text-xs font-semibold tabular-nums">{remainingLives}/10</span>
        </div>
    );
}
