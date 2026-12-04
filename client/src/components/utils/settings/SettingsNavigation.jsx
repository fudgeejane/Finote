import {
  Bell,
  CircleHelp,
  Database,
  FileText,
  Shield,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import Styling from "../../theme/Styling";

const icons = {
  profile: UserRound,
  notifications: Bell,
  "account-settings": Shield,
  "data-privacy": Database,
  feedback: CircleHelp,
  "terms-of-service": FileText,
  "privacy-policy": ShieldCheck,
};

export default function SettingsNavigation({
  activeSection,
  sections,
  setActiveSection,
}) {
  const styles = Styling();

  return (
    <aside className={`settings-nav-scroll sticky top-14 z-20 min-w-0 self-start rounded-xl border p-2 shadow-sm ${styles.finniePanelBg} ${styles.finnieBorder} min-[1025px]:top-4 min-[1025px]:max-h-[calc(100dvh-2rem)] min-[1025px]:overflow-y-auto min-[1025px]:p-3 max-[1024px]:static max-[1024px]:max-h-none max-[1024px]:overflow-x-auto max-[1024px]:overflow-y-hidden max-[1024px]:rounded-none max-[1024px]:border-0 max-[1024px]:bg-transparent max-[1024px]:p-0 max-[1024px]:shadow-none`}>
      <nav
        className="grid gap-4 max-[1024px]:flex max-[1024px]:w-max max-[1024px]:min-w-full max-[1024px]:gap-2"
        aria-label="Settings"
      >
        {sections.map((section) => (
          <div
            className={`border-t pt-3 first:border-t-0 first:pt-0 max-[1024px]:flex max-[1024px]:shrink-0 max-[1024px]:items-center max-[1024px]:gap-1.5 max-[1024px]:border-0 max-[1024px]:pt-0 ${styles.border}`}
            key={section.title}
          >
            <h2
              className={`mb-2 px-1 text-sm font-semibold max-[1024px]:sr-only ${styles.primaryText}`}
            >
              {section.title}
            </h2>
            <div className="grid gap-1 max-[1024px]:flex max-[1024px]:gap-1">
              {section.items.map(({ id, label }) => {
                const Icon = icons[id] || CircleHelp;
                const active = id === activeSection;
                const itemText = active
                  ? styles.blueText
                  : styles.secondaryText;
                return (
                  <button
                    className={`flex min-h-10 w-full cursor-pointer items-center justify-start gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors max-[1024px]:min-h-9 max-[1024px]:w-auto max-[1024px]:shrink-0 max-[1024px]:whitespace-nowrap max-[1024px]:rounded-full max-[1024px]:border-0 max-[1024px]:bg-transparent max-[1024px]:px-3 max-[1024px]:py-1.5 max-[1024px]:text-xs max-[1024px]:hover:bg-transparent ${itemText} ${active ? `${styles.secondaryBgActive} font-semibold` : styles.primaryBgHover}`}
                    key={id}
                    type="button"
                    onClick={() => setActiveSection(id)}
                    aria-current={active ? "page" : undefined}
                  >
                    <Icon className="shrink-0" aria-hidden="true" size={18} />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
    </aside>
  );
}
