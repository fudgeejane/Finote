import FinnieMarkdown from "./FinnieMarkdown";

export default function FinnieMessages({
    messages,
    loadingConversation,
    sending,
    error,
    bottomRef,
    styles,
    emptyContent,
}) {
    return (
        <div
            className={`flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto scroll-smooth p-[26px_clamp(18px,5vw,64px)] motion-reduce:scroll-auto max-[1023px]:p-[17px_14px] ${styles.secondaryBg}`}
            aria-live="polite"
        >
            {emptyContent}
            {loadingConversation && (
                <p className={`m-auto text-xs ${styles.finnieMutedText}`} role="status">
                    Loading conversation…
                </p>
            )}
            {messages.map((message, index) => (
                <article
                    className={`flex w-full max-w-[760px] items-start gap-3 self-center ${message.role === "user" ? "justify-end" : ""}`}
                    key={`${message.createdAt || index}-${index}`}
                >
                    
                    <div className={`max-w-[min(86%,650px)] [overflow-wrap:anywhere] border px-3.5 py-3 text-[13px] leading-relaxed ${styles.border} ${message.role === "user" ? `rounded-l-xl rounded-tr-xl whitespace-pre-wrap border-transparent bg-blue-500 text-white` : `${styles.grayBg} rounded-r-xl rounded-tl-xl`}`}>
                        {message.role === "user"
                            ? message.content
                            : <FinnieMarkdown text={message.content} />}
                    </div>
                </article>
            ))}
            {sending && (
                <article className="flex w-full max-w-[760px] items-start gap-3 self-center" role="status" aria-label="Finnie is thinking">
                    <div className={`flex items-center gap-2 rounded-[14px] border px-3.5 py-3 text-xs ${styles.border} ${styles.headerBg}`}>
                        <span className="finnie-typing" aria-hidden="true"><i /><i /><i /></span>
                        <span>Finnie is thinking...</span>
                    </div>
                </article>
            )}
            {error && (
                <p className="mx-auto w-full max-w-[760px] rounded-lg border border-red-500/35 bg-red-500/10 px-3 py-2 text-xs text-red-500" role="alert">
                    {error}
                </p>
            )}
            <div ref={bottomRef} />
        </div>
    );
}
