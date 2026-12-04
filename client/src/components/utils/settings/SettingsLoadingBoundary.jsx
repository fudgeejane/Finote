import { useEffect, useState } from "react";

function SettingsLoadingSkeleton({ styles }) {
  const bar = "animate-pulse rounded-md bg-gray-500/15";

  return (
    <main
      className="mx-auto w-full min-w-0 max-w-7xl text-[15px] leading-[1.5] [font-family:Figtree,sans-serif]"
      role="status"
      aria-label="Loading settings"
      aria-busy="true"
    >
      <span className="sr-only">Loading settings...</span>
      <header className="mb-[27px] max-lg:mb-[17px]" aria-hidden="true">
        <div className={`${bar} h-9 w-40`} />
        <div className={`${bar} mt-3 h-4 w-72 max-w-full`} />
      </header>

      <div
        className="grid min-w-0 grid-cols-1 items-start gap-3 min-[1025px]:grid-cols-[230px_minmax(0,1fr)] min-[1025px]:gap-5"
        aria-hidden="true"
      >
        <aside
          className={`flex min-w-0 gap-2 overflow-hidden rounded-xl border p-2 min-[1025px]:block min-[1025px]:space-y-4 min-[1025px]:p-3 ${styles.finniePanelBg} ${styles.finnieBorder}`}
        >
          {[0, 1, 2, 3, 4, 5].map((item) => (
            <div
              className={`${bar} h-9 w-28 shrink-0 min-[1025px]:h-8 min-[1025px]:w-full`}
              key={item}
            />
          ))}
        </aside>

        <section
          className={`min-w-0 rounded-2xl border p-[25px] max-lg:p-[17px] max-[390px]:p-3.5 ${styles.finniePanelBg} ${styles.finnieBorder}`}
        >
          <header className={`mb-[23px] border-b pb-[18px] max-lg:mb-[17px] max-lg:pb-3.5 ${styles.border}`}>
            <div className={`${bar} h-6 w-48 max-w-full`} />
            <div className={`${bar} mt-3 h-4 w-80 max-w-full`} />
          </header>

          <div className="space-y-6">
            {[0, 1, 2, 3].map((item) => (
              <div className="space-y-2" key={item}>
                <div className={`${bar} h-4 w-32`} />
                <div className={`${bar} h-10 w-full`} />
              </div>
            ))}
            <div className="flex gap-3 pt-1">
              <div className={`${bar} h-10 w-28`} />
              <div className={`${bar} h-10 w-24`} />
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

export default function SettingsLoadingBoundary({
  children,
  styles,
}) {
  const [minimumLoadingElapsed, setMinimumLoadingElapsed] = useState(false);

  useEffect(() => {
    const timeoutId = window.setTimeout(
      () => setMinimumLoadingElapsed(true),
      2000,
    );
    return () => window.clearTimeout(timeoutId);
  }, []);

  if (!minimumLoadingElapsed) {
    return <SettingsLoadingSkeleton styles={styles} />;
  }

  return children;
}
