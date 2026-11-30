import { Send } from "lucide-react";

export default function FinnieComposer({
    draft,
    sending,
    loadingConversation,
    textareaRef,
    onDraftChange,
    onKeyDown,
    onSubmit,
    styles,
}) {
    return (
        <div className={`border-t px-[clamp(14px,4vw,42px)] pb-[calc(13px+env(safe-area-inset-bottom))] pt-3 max-[1023px]:px-2.5 max-[1023px]:pb-[calc(10px+env(safe-area-inset-bottom))] ${styles.border} ${styles.secondaryBg}`}>
            <form
                className={`mx-auto flex w-full max-w-[760px] items-center gap-2 rounded-full border px-3 py-1.5 shadow-sm transition-all focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/15 focus-within:shadow-lg focus-within:shadow-blue-500/10 max-[1023px]:px-2.5 ${styles.border} ${styles.finnieSidebarBg}`}
                onSubmit={onSubmit}
            >
                <label className="sr-only" htmlFor="finnie-message">Ask Finnie about your notes or Finote</label>
                <textarea
                    ref={textareaRef}
                    id="finnie-message"
                    className={`max-h-24 min-h-4 min-w-0 flex-1 resize-none overflow-y-auto border-0 bg-transparent py-1 text-sm leading-5 outline-none focus:ring-0 ${styles.finniePlaceholder} ${styles.primaryText}`}
                    value={draft}
                    onChange={onDraftChange}
                    onKeyDown={onKeyDown}
                    maxLength={2000}
                    rows={1}
                    placeholder="Ask about your notes or Finote..."
                    aria-label="Ask about your notes or Finote"
                />
                <button
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full shadow-md shadow-blue-500/20 transition-[transform,box-shadow] duration-200 hover:scale-105 hover:shadow-lg hover:shadow-blue-500/30 active:scale-95 motion-reduce:transition-none ${styles.buttonPrimary} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400 disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none`}
                    type="submit"
                    disabled={!draft.trim() || sending || loadingConversation}
                    aria-label="Send message"
                >
                    <Send size={14} aria-hidden="true" />
                </button>
            </form>
            <p className={`mt-2 text-center text-[11px] ${styles.finnieMutedText}`}>
                Finnie can make mistakes. Do not share sensitive information.
            </p>
        </div>
    );
}
