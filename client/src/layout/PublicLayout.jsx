import { Outlet, Link, useLocation } from "react-router-dom";
import { motion, useScroll, useSpring } from "motion/react";
import ScrollToHash from "../components/ui/ScrollToHash";
import Logo from "../../../public/Finote.png";
import { useState, useEffect } from "react";
import {
    ArrowUpRight,
    ChevronDown,
    Menu,
    X,
} from "lucide-react";
import Styling from "../components/theme/Styling";
import DarkModeToggle from "../components/theme/DarkModeToggle";
import { useSearchParams } from "react-router-dom";
import AuthModal from "../components/auth/AuthModal";

const navs = [
    { id: "home", label: "Home" },
    { id: "how-it-works", label: "How It Works" },
    { id: "about", label: "About" },
    { id: "features", label: "Features" },
];

export default function PublicLayout() {
    const { scrollYProgress } = useScroll();
    const scaleX = useSpring(scrollYProgress, { stiffness: 120, damping: 25 });
    const location = useLocation();
    const [searchParams] = useSearchParams();

    const [mobileOpen, setMobileOpen] = useState(false);

    // Close the mobile menu if the screen grows to desktop size
    useEffect(() => {
        const onResize = () => {
            if (window.innerWidth >= 768) setMobileOpen(false);
        };
        window.addEventListener("resize", onResize);
        return () => window.removeEventListener("resize", onResize);
    }, []);

    const styles = Styling();

    const scrollToActiveSection = (event, sectionId) => {
        if (location.pathname !== "/" || location.hash !== `#${sectionId}`) return;

        event.preventDefault();
        document
            .getElementById(sectionId)
            ?.scrollIntoView({ behavior: "smooth", block: "start" });
    };

    const [authMode, setAuthMode] = useState(null);

    useEffect(() => {
        const auth = searchParams.get("auth");
        if (auth !== "signin" && auth !== "signup") return undefined;
        const frame = window.requestAnimationFrame(() => setAuthMode(auth));
        return () => window.cancelAnimationFrame(frame);
    }, [searchParams]);

    return (
        <div className={`min-h-dvh flex flex-col ${styles.primaryBg}`}>
            <motion.div
                aria-hidden="true"
                className="fixed inset-x-0 top-0 z-[60] h-0.5 origin-left bg-blue-600"
                style={{ scaleX }}
            />
            <ScrollToHash />

            <header className={`sticky top-0 z-50 w-full ${styles.headerBg}`}>
                <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 py-2">
                    {/* Logo */}
                    <Link to="/" className="flex items-center gap-2">
                        <img src={Logo} alt="Finote" className="h-8 w-auto" />
                        <span className="hidden sm:inline text-lg md:text-2xl font-sans font-medium text-blue-500 font-serif italic">
                            Finote
                        </span>
                    </Link>

                    {/* Desktop nav */}
                    <nav className="hidden md:flex items-center gap-8">
                        {navs.map((s) => (
                            <Link
                                key={s.id}
                                to={`/#${s.id}`}
                                onClick={(event) => scrollToActiveSection(event, s.id)}
                                className={`${styles.headerNavText} font-semibold transition hover:cursor-pointer text-sm`}
                            >
                                {s.label}
                            </Link>
                        ))}
                        <details className="group relative">
                            <summary className={`${styles.headerNavText} flex cursor-pointer list-none items-center gap-1 text-sm font-semibold`}>
                                Help Center
                                <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden="true" />
                            </summary>
                            <nav
                                aria-label="Help Center"
                                className={`absolute right-0 top-full z-50 mt-2 flex min-w-48 flex-col gap-1 rounded-xl border p-2 shadow-lg ${styles.border} ${styles.finniePanelBg}`}
                            >
                                <Link to="/contact" className={`rounded-lg px-3 py-2 text-sm ${styles.headerNavText} ${styles.secondaryBgHover}`}>Contact us</Link>
                                <Link to="/terms-of-service" className={`rounded-lg px-3 py-2 text-sm ${styles.headerNavText} ${styles.secondaryBgHover}`}>Terms of Service</Link>
                                <Link to="/privacy-policy" className={`rounded-lg px-3 py-2 text-sm ${styles.headerNavText} ${styles.secondaryBgHover}`}>Privacy Policy</Link>
                            </nav>
                        </details>

                    </nav>

                    {/* Right side: toggle, buttons, hamburger */}
                    <div className="flex items-center gap-2">
                        <DarkModeToggle />

                        <button
                            onClick={() => setAuthMode("signin")}
                            className={`hidden md:block text-sm rounded-full px-4 py-2 ${styles.buttonFrost} hover:cursor-pointer`}
                        >
                            Sign In
                        </button>
                        <button
                            onClick={() => setAuthMode("signup")}
                            className={`hidden md:block text-sm rounded-full px-4 py-2 ${styles.buttonBlue} hover:cursor-pointer`}
                        >
                            Get Started
                        </button>

                        {/* Hamburger (mobile only) */}
                        <button
                            className="md:hidden p-2 rounded-md"
                            onClick={() => setMobileOpen((prev) => !prev)}
                            aria-label="Toggle menu"
                            aria-expanded={mobileOpen}
                        >
                            {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
                        </button>
                    </div>
                </div>

                {/* Mobile menu panel */}
                {mobileOpen && (
                    <motion.div
                        initial={{ opacity: 0, y: -8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.15 }}
                        className={`md:hidden border-t ${styles.border} ${styles.headerBg} px-4 pb-4`}
                    >
                        <nav className="flex flex-col gap-1 pt-3">
                            {navs.map((s) => (
                                <Link
                                    key={s.id}
                                    to={`/#${s.id}`}
                                    onClick={(event) => {
                                        scrollToActiveSection(event, s.id);
                                        setMobileOpen(false);
                                    }}
                                    className={`${styles.headerNavText} py-2 text-sm font-semibold`}
                                >
                                    {s.label}
                                </Link>
                            ))}
                            <details className="group py-2">
                                <summary className={`${styles.headerNavText} flex cursor-pointer list-none items-center gap-1 text-sm font-semibold`}>
                                    Help Center
                                    <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden="true" />
                                </summary>
                                <nav aria-label="Help Center" className="mt-2 flex flex-col gap-1 pl-3">
                                    <Link to="/contact" onClick={() => setMobileOpen(false)} className={`${styles.headerNavText} py-2 text-sm`}>Contact us</Link>
                                    <Link to="/terms-of-service" onClick={() => setMobileOpen(false)} className={`${styles.headerNavText} py-2 text-sm`}>Terms of Service</Link>
                                    <Link to="/privacy-policy" onClick={() => setMobileOpen(false)} className={`${styles.headerNavText} py-2 text-sm`}>Privacy Policy</Link>
                                </nav>
                            </details>
                        </nav>

                        <div className="mt-4 flex flex-col gap-2">
                            <button
                                onClick={() => {
                                    setMobileOpen(false);
                                    setAuthMode("signin");
                                }}
                                className={`text-sm rounded-full px-4 py-2 ${styles.buttonFrost}`}
                            >
                                Sign In
                            </button>
                            <button
                                onClick={() => {
                                    setMobileOpen(false);
                                    setAuthMode("signup");
                                }}
                                className={`text-sm rounded-md px-4 py-2 ${styles.buttonBlue}`}
                            >
                                Get Started
                            </button>
                        </div>
                    </motion.div>
                )}
            </header>

            <main className="flex-1">
                <Outlet context={{ openAuth: setAuthMode }} />
            </main>

            <footer className={`border-t ${styles.finnieBorder} ${styles.finniePanelBg} ${styles.primaryText}`}>
                <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-14">
                    <div className="grid gap-10 md:grid-cols-[minmax(0,1.4fr)_minmax(0,0.8fr)_minmax(0,0.8fr)]">
                        <div>
                            <Link to="/" className="inline-flex items-center gap-2.5">
                                <img src={Logo} alt="" className="h-9 w-auto" />
                                <span className="font-serif text-xl font-semibold italic text-blue-500">Finote</span>
                            </Link>
                            <p className={`mt-4 max-w-sm text-sm leading-6 ${styles.secondaryText}`}>
                                Keep your notes organized, practice with purpose, and make steady progress in one study workspace.
                            </p>
                            <button
                                type="button"
                                onClick={() => setAuthMode("signup")}
                                className={`mt-5 inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold ${styles.buttonBlue}`}
                            >
                                Get started
                                <ArrowUpRight className="size-4" aria-hidden="true" />
                            </button>
                        </div>

                        <div>
                            <h2 className={`mb-4 text-xs font-semibold uppercase tracking-[0.14em] ${styles.secondaryText}`}>
                                Explore
                            </h2>
                            <nav aria-label="Explore Finote" className="flex flex-col items-start gap-3 text-sm">
                                {navs.map((section) => (
                                    <Link
                                        key={section.id}
                                        to={`/#${section.id}`}
                                        onClick={(event) => scrollToActiveSection(event, section.id)}
                                        className={`transition-colors ${styles.headerNavText}`}
                                    >
                                        {section.label}
                                    </Link>
                                ))}
                            </nav>
                        </div>

                        <div>
                            <h2 className={`mb-4 text-xs font-semibold uppercase tracking-[0.14em] ${styles.secondaryText}`}>
                                Help Center
                            </h2>
                            <nav aria-label="Help Center" className="flex flex-col items-start gap-3 text-sm">
                                <Link to="/contact" className={`transition-colors ${styles.headerNavText}`}>Contact us</Link>
                                <Link to="/terms-of-service" className={`transition-colors ${styles.headerNavText}`}>Terms of Service</Link>
                                <Link to="/privacy-policy" className={`transition-colors ${styles.headerNavText}`}>Privacy Policy</Link>
                            </nav>
                        </div>
                    </div>

                    <div className={`mt-10 flex flex-col gap-2 border-t pt-5 text-xs sm:flex-row sm:items-center sm:justify-between ${styles.border} ${styles.secondaryText}`}>
                        <p className="m-0">&copy; {new Date().getFullYear()} Finote. All rights reserved.</p>
                        <p className="m-0">A calmer way to study, one step at a time.</p>
                    </div>
                </div>
            </footer>

            {authMode && (
                <AuthModal
                    key={authMode}
                    mode={authMode}
                    onClose={() => setAuthMode(null)}
                    onSwitch={() =>
                        setAuthMode((current) =>
                            current === "signin" ? "signup" : "signin"
                        )
                    }
                />
            )}
        </div>
    );
}
