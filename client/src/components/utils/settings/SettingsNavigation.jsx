
export default function SettingsNavigation({
    activeSection,
    sections,
    setActiveSection,
    styles,
}) {
    return (
        <aside className={`rounded-xl p-2 border ${styles.border} ${styles.secondaryBg} `}>
            <nav aria-label="Settings" className="space-y-1">
                {sections
                    .flatMap((section) => section.items)
                    .map(({ id, label }) => (
                        <button
                            key={id}
                            type="button"
                            onClick={() => setActiveSection(id)}
                            aria-current={
                                activeSection === id ? "page" : undefined
                            }
                            className={`
                                flex min-h-10 w-full items-center
                                rounded-lg px-3 text-left text-sm
                                transition
                                focus-visible:outline-2
                                focus-visible:outline-offset-2
                                focus-visible:outline-blue-400
                                ${
                                    activeSection === id
                                        ? `${styles.blueText} ${styles.secondaryBgActive}`
                                        : `${styles.secondaryText} ${styles.secondaryBgHover}`
                                }
                            `}
                        >
                            {label}
                        </button>
                    ))}
            </nav>
        </aside>
    );
}
