import { Heart } from "lucide-react";

export default function RecallRushLives({ lives, styles }) {
    return (
        <div className="inline-flex min-h-10 items-center gap-2" role="img" aria-label={`${lives} of 10 lives remaining`}>
            <Heart className={`h-4 w-4 ${lives > 0 ? "fill-red-500 text-red-500" : styles.secondaryText}`} aria-hidden="true" />
            <span className="text-sm font-medium">{lives} <span className={styles.secondaryText}>of 10 lives</span></span>
        </div>
    );
}
