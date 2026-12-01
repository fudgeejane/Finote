export default function RecallRushLives({ lives, styles }) {
    return (
        <div className="flex flex-wrap gap-1" role="img" aria-label={`${lives} of 10 lives remaining`}>
            {Array.from({ length: 10 }, (_, index) => (
                <svg
                    key={index}
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    className={`h-6 w-6 transition-opacity ${index < lives ? "opacity-100" : "opacity-20"}`}
                    shapeRendering="crispEdges"
                >
                    <path
                        fill={index < lives ? "#ef4444" : "#7f1d1d"}
                        d="M2 5h3V2h6v3h2V2h6v3h3v7h-3v3h-3v3h-3v3h-2v-3H9v-3H6v-3H2z"
                    />
                </svg>
            ))}
            <span className={`ml-2 self-center text-sm font-semibold ${styles.secondaryText}`}>{lives}/10</span>
        </div>
    );
}
