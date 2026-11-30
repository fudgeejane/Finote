function SkeletonBlock({ className = "" }) {
    return <div aria-hidden="true" className={`animate-pulse rounded ${className}`} />;
}

export default function FinnieSkeleton({ styles }) {
    return (
        <div className={`mx-auto flex h-[calc(100dvh-5.5rem)] min-h-0 w-full max-w-7xl flex-col sm:h-[calc(100dvh-6.5rem)] md:h-[calc(100dvh-8rem)] ${styles.primaryText} ${styles.finniePageBg}`}>
            <div className={`relative grid min-h-0 flex-1 grid-cols-[260px_minmax(0,1fr)] overflow-hidden rounded-2xl border ${styles.finnieBorder} ${styles.finniePanelBg} max-[1023px]:flex`}>
                <aside className={`z-[51] flex min-h-0 flex-col border-r p-4 ${styles.secondaryBg} ${styles.border} max-[1023px]:fixed max-[1023px]:inset-y-0 max-[1023px]:left-0 max-[1023px]:w-[min(260px,calc(100vw-52px))] max-[1023px]:-translate-x-full`}>
                    <SkeletonBlock className={`mb-4 h-10 w-full ${styles.grayBg}`} />
                    <SkeletonBlock className={`mb-3 h-5 w-full border-b pb-2 ${styles.border} ${styles.grayBg}`} />
                    <div className="space-y-3">
                        {[0, 1, 2, 3].map((item) => (
                            <div key={item} className="space-y-2 rounded-lg p-2">
                                <SkeletonBlock className={`h-3 w-4/5 ${styles.grayBg}`} />
                                <SkeletonBlock className={`h-2.5 w-2/5 ${styles.grayBg}`} />
                            </div>
                        ))}
                    </div>
                </aside>

                <section className="flex min-h-0 min-w-0 flex-col max-[1023px]:flex-1" aria-label="Loading Finnie">
                    <div className={`flex min-h-14 items-center gap-3 border-b px-5 max-[1023px]:min-h-12 max-[1023px]:px-2.5 ${styles.border} ${styles.secondaryBg}`}>
                        <SkeletonBlock className={`hidden h-9 w-9 max-[1023px]:block ${styles.grayBg}`} />
                        <SkeletonBlock className={`h-3.5 w-40 ${styles.grayBg}`} />
                    </div>

                    <div className={`flex min-h-0 flex-1 flex-col items-center justify-center gap-4 overflow-hidden p-6 max-[1023px]:p-4 ${styles.secondaryBg}`} aria-hidden="true">
                        <SkeletonBlock className={`h-[84px] w-[84px] rounded-full max-[1023px]:h-[70px] max-[1023px]:w-[70px] ${styles.grayBg}`} />
                        <SkeletonBlock className={`h-8 w-3/4 max-w-md ${styles.grayBg}`} />
                        <SkeletonBlock className={`h-4 w-4/5 max-w-lg ${styles.grayBg}`} />
                        <div className="mt-3 flex max-w-2xl flex-wrap justify-center gap-2">
                            {[0, 1, 2, 3, 4].map((item) => (
                                <SkeletonBlock key={item} className={`h-9 w-36 rounded-full ${styles.grayBg}`} />
                            ))}
                        </div>
                    </div>

                    <div className={`border-t px-[clamp(14px,4vw,42px)] pb-[calc(13px+env(safe-area-inset-bottom))] pt-3 max-[1023px]:px-2.5 max-[1023px]:pb-[calc(10px+env(safe-area-inset-bottom))] ${styles.border} ${styles.secondaryBg}`}>
                        <SkeletonBlock className={`mx-auto h-11 w-full max-w-[760px] rounded-full border ${styles.finnieBorder} ${styles.finnieSidebarBg}`} />
                        <SkeletonBlock className={`mx-auto mt-2 h-3 w-56 ${styles.grayBg}`} />
                    </div>
                </section>
            </div>
            <div className="sr-only" role="status">Loading Finnie...</div>
        </div>
    );
}
