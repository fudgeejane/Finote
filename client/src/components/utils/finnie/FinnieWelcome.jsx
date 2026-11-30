import FinnieIcon from "./finnieAssets";

const SUGGESTIONS = [
    {
        title: "How can I summarize my notes?",
    },
    {
        title: "How does Focus Session work?",
    },
    {
        title: "Help me review with Recall Rush",
    },
     {
        title: "What study tools are available in Finote?",
    },
    {
        title: "How can I use Finnie to study?",
    },
];

export default function FinnieWelcome({ sending, onSuggest, styles }) {
    return (
        <div className={`m-auto w-full max-w-[630px] py-5 text-center ${styles.secondaryBg}`}>
            <img
                className="mx-auto h-[84px] w-[84px] object-contain max-[1023px]:h-[70px] max-[1023px]:w-[70px]"
                src={FinnieIcon}
                alt="Finnie mascot"
            />
            <h2 className="mt-4 font-serif text-[clamp(25px,3vw,31px)] font-bold leading-tight tracking-tight">
                Select a conversation or start a new one
            </h2>
            <p className={`mt-1.5 text-[13px] leading-relaxed ${styles.finnieMutedText}`}>
                Choose a chat from the sidebar, or ask Finnie about your notebooks, notes, or Finote study tools.
            </p>
            <div className="mt-7 flex items-center flex-wrap justify-center gap-1.5 max-w-7xl">
                {SUGGESTIONS.map(({ title, detail, icon: Icon }) => (
                    <button
                        key={title}
                        type="button"
                        className={`px-4 py-2 rounded-full border flex items-center ${styles.border} ${styles.secondaryBgHover}`}
                        onClick={() => onSuggest(title)}
                        disabled={sending}
                    >
                  
                            <span className={`text-xs`}>{title}</span>
                      
                    </button>
                ))}
            </div>
        </div>
    );
}
