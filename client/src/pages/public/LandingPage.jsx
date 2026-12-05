import { motion, useReducedMotion } from "motion/react";
import { useOutletContext } from "react-router-dom";
import {
    FileText,
    Sparkles,
    Layers,
    ClipboardCheck,
    Target,
    CalendarDays,
    TrendingUp,
} from "lucide-react";
import Styling from "../../components/theme/Styling"
import WaveBackground from "../../components/ui/WaveBackground";
import { useDarkMode } from "../../components/theme/DarkModeContext";
import useSeo from "../../hooks/useSeo";

const features = [
    {
        title: "Notes & Notebooks",
        description:
            "Capture rich class notes, organize them by subject, and quickly find the material you need.",
        icon: FileText,
    },
    {
        title: "Finnie AI Study Companion",
        description:
            "Ask questions grounded in your saved notes and get study guidance based on your materials.",
        icon: Sparkles,
    },
    {
        title: "Flashcards",
        description:
            "Generate decks from your notes, reveal answers at your pace, and revisit cards that need practice.",
        icon: Layers,
    },
    {
        title: "Mock Exams",
        description:
            "Build customizable practice exams from your study materials, then review scores and answers.",
        icon: ClipboardCheck,
    },
    {
        title: "Active Recall Games",
        description:
            "Strengthen memory with timed Recall Rush challenges and term-matching rounds made from your notes.",
        icon: Target,
    },
    {
        title: "Focus, Planning & Progress",
        description:
            "Plan classes and events, focus alongside your notes, and track study activity and results over time.",
        icon: CalendarDays,
    },
];

const workflowSteps = [
    {
        number: "01",
        title: "Bring your study materials together",
        description:
            "Create notes and keep class materials organized in one place, ready whenever you need them.",
        icon: FileText,
        preview: "notes",
    },
    {
        number: "02",
        title: "Turn notes into study tools",
        description:
            "Use your materials to build flashcards and practice questions tailored to what you're learning.",
        icon: Sparkles,
        preview: "flashcards",
    },
    {
        number: "03",
        title: "Practice and see your progress",
        description:
            "Review at your pace, strengthen what you know, and keep track of your learning over time.",
        icon: TrendingUp,
        preview: "progress",
    },
];

function WorkflowPreview({ type, styles }) {
    return (
        <div aria-hidden="true" className={`overflow-hidden rounded-xl border shadow-sm ${styles.finnieBorder} ${styles.finniePanelBg}`}>
            <div className={`flex h-9 items-center gap-1.5 border-b px-3 ${styles.border} ${styles.secondaryBg}`}>
                <span className="size-2 rounded-full bg-red-400/70" />
                <span className="size-2 rounded-full bg-amber-400/70" />
                <span className="size-2 rounded-full bg-emerald-400/70" />
                <span className={`ml-2 text-[10px] font-medium ${styles.secondaryText}`}>FINOTE / {type}</span>
            </div>

            {type === "notes" && (
                <div className="grid min-h-[190px] grid-cols-[90px_1fr]">
                    <div className={`space-y-3 border-r p-3 ${styles.border}`}>
                        <div className={`h-2 w-12 rounded bg-blue-500/30`} />
                        <div className={`h-2 w-14 rounded ${styles.grayBg}`} />
                        <div className={`h-2 w-10 rounded ${styles.grayBg}`} />
                        <div className={`h-2 w-12 rounded ${styles.grayBg}`} />
                    </div>
                    <div className="p-4">
                        <div className={`mb-3 h-3 w-28 rounded ${styles.grayBg}`} />
                        <div className={`h-2 w-4/5 rounded ${styles.grayBg}`} />
                        <div className={`mt-2 h-2 w-full rounded ${styles.grayBg}`} />
                        <div className={`mt-2 h-2 w-3/4 rounded ${styles.grayBg}`} />
                        <div className="mt-5 flex gap-2">
                            <span className="rounded-full bg-blue-500/10 px-2 py-1 text-[9px] text-blue-600 dark:text-blue-300">Biology</span>
                            <span className="rounded-full bg-violet-500/10 px-2 py-1 text-[9px] text-violet-600 dark:text-violet-300">Chapter 2</span>
                        </div>
                    </div>
                </div>
            )}

            {type === "flashcards" && (
                <div className="min-h-[190px] p-4">
                    <div className={`mb-3 flex items-center justify-between text-[10px] ${styles.secondaryText}`}>
                        <span>FLASHCARDS</span>
                        <span>04 / 12</span>
                    </div>
                    <div className={`flex h-[106px] flex-col items-center justify-center rounded-lg border p-3 text-center ${styles.finnieBorder} ${styles.secondaryBg}`}>
                        <span className={`text-[9px] uppercase tracking-wider ${styles.secondaryText}`}>Question</span>
                        <span className={`mt-2 text-sm font-semibold ${styles.primaryText}`}>What is photosynthesis?</span>
                    </div>
                    <div className="mt-3 flex justify-center gap-2">
                        <span className="rounded-md bg-red-500/10 px-3 py-1.5 text-[9px] text-red-600 dark:text-red-300">Review again</span>
                        <span className="rounded-md bg-emerald-500/10 px-3 py-1.5 text-[9px] text-emerald-700 dark:text-emerald-300">I know this</span>
                    </div>
                </div>
            )}

            {type === "progress" && (
                <div className="min-h-[190px] p-4">
                    <div className={`flex items-start justify-between ${styles.primaryText}`}>
                        <div>
                            <p className={`m-0 text-[10px] ${styles.secondaryText}`}>Weekly study goal</p>
                            <p className="mb-0 mt-1 text-xl font-semibold">5.5 <span className="text-xs font-normal">/ 7 hrs</span></p>
                        </div>
                        <div className="rounded-lg bg-blue-500/10 px-2 py-1 text-[9px] text-blue-600 dark:text-blue-300">This week</div>
                    </div>
                    <div className={`mt-4 h-2 overflow-hidden rounded-full ${styles.grayBg}`}>
                        <div className="h-full w-[78%] rounded-full bg-blue-500" />
                    </div>
                    <div className="mt-5 flex h-14 items-end justify-between gap-2">
                        {[35, 62, 45, 80, 55, 92, 40].map((height, index) => (
                            <div className="flex h-full flex-1 items-end" key={index}>
                                <span
                                    className={`w-full rounded-t-sm ${index === 5 ? "bg-blue-500" : "bg-blue-500/25"}`}
                                    style={{ height: `${height}%` }}
                                />
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}

export default function LandingPage() {
    const { openAuth } = useOutletContext();
    const styles = Styling();
    const { darkMode } = useDarkMode();
    useSeo({
        title: "Finote — Notes, Flashcards & Study Tools for Students",
        description:
            "Organize class notes, create flashcards and practice exams, and track your study progress with Finote.",
        canonicalPath: "/",
    });
    const shouldReduceMotion = useReducedMotion();
    const sectionMotion = shouldReduceMotion
        ? { initial: false, whileInView: { opacity: 1, y: 0 } }
        : {
              initial: { opacity: 0, y: 32 },
              whileInView: { opacity: 1, y: 0 },
          };

    return (
        <div className="relative isolate">
            <div
                aria-hidden="true"
                className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
            >
                <WaveBackground />
                <div
                    className="absolute inset-0 z-[1]"
                    style={{
                        background: darkMode
                            ? "radial-gradient(ellipse at center, rgba(28,28,28,0.82) 0%, rgba(28,28,28,0.46) 42%, transparent 78%)"
                            : "radial-gradient(ellipse at center, rgba(245,245,245,0.82) 0%, rgba(245,245,245,0.46) 42%, transparent 78%)",
                    }}
                />
            </div>
            <motion.section
                id="home"
                initial={sectionMotion.initial}
                whileInView={sectionMotion.whileInView}
                viewport={{ once: false, amount: "some" }}
                transition={{ duration: 0.7, ease: "easeOut" }}
                className="relative z-10 isolate flex min-h-[calc(100dvh-4rem)] items-center justify-center overflow-hidden px-4 py-16"
            >
                <div className={`relative z-10 flex max-w-4xl flex-col items-center justify-center ${styles.primaryText}`}>
                    <h1 className="mb-2 text-center text-3xl font-semibold leading-tight sm:text-4xl md:text-5xl lg:text-6xl">
                        Meet{" "}
                        <span className={`font-serif italic font-medium ${styles.blueText}`}>
                            Finote
                        </span>
                    </h1>

                    <h2 className="mb-4 text-center text-2xl font-semibold leading-tight sm:text-4xl md:text-5xl lg:text-6xl">
                        Your Smart Study Companion
                    </h2>

                    <p className={`max-w-xl text-center text-sm leading-6 sm:text-base md:text-lg ${styles.secondaryText}`}>
                        A smarter way to turn your study materials into reviewers, practice
                        tests, and personalized learning tools.
                    </p>

                    <div className="mt-6 flex  gap-2.5">
                        <button
                            onClick={() => openAuth("signin")}
                            className={`text-sm sm:text-base font-semibold px-4 py-2 rounded-full transition-colors duration-200 ${styles.buttonFrost}`}
                        >
                            Start Studying
                        </button>
                        <button
                            onClick={() => openAuth("signup")}
                            className={`text-sm sm:text-base font-semibold px-8 py-2 rounded-full transition-colors duration-200 ${styles.buttonBlue}`}
                        >
                            Get Started
                        </button>
                    </div>
                </div>
            </motion.section>

            <motion.section
                id="how-it-works"
                initial={sectionMotion.initial}
                whileInView={sectionMotion.whileInView}
                viewport={{ once: false, amount: "some" }}
                transition={{ duration: 0.7, ease: "easeOut" }}
                className="relative z-10 scroll-mt-16 px-4 py-20 sm:py-28"
            >
                <div className="mx-auto max-w-6xl">
                    <div className="mx-auto mb-12 max-w-2xl text-center sm:mb-16">
                        <p className={`mb-3 text-sm font-semibold uppercase tracking-[0.16em] ${styles.blueText}`}>
                            From materials to mastery
                        </p>
                        <h2 className={`text-3xl font-medium leading-tight tracking-tight sm:text-4xl lg:text-5xl ${styles.primaryText}`}>
                            How <span className="font-serif italic">Finote</span> works
                        </h2>
                        <p className={`mx-auto mt-4 max-w-xl text-sm leading-6 sm:text-base sm:leading-7 ${styles.secondaryText}`}>
                            A simple flow to organize what you learn, practice with purpose, and keep making progress.
                        </p>
                    </div>

                    <div className="grid gap-5 lg:grid-cols-3">
                        {workflowSteps.map(({ number, title, description, icon: Icon, preview }, index) => (
                            <motion.article
                                key={number}
                                initial={{ opacity: 0, y: 24 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={{ once: true, amount: 0.2 }}
                                transition={{ duration: 0.5, delay: index * 0.08, ease: "easeOut" }}
                                className={`rounded-2xl border p-4 shadow-sm sm:p-5 ${styles.finnieBorder} ${styles.finniePanelBg}`}
                            >
                                <div className="mb-5 flex items-start gap-3">
                                    <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl bg-blue-500/10 ${styles.blueText}`}>
                                        <Icon className="size-5" aria-hidden="true" />
                                    </span>
                                    <div>
                                        <p className={`mb-1 text-xs font-semibold tracking-wider ${styles.blueText}`}>STEP {number}</p>
                                        <h3 className={`m-0 text-base font-semibold leading-snug ${styles.primaryText}`}>{title}</h3>
                                    </div>
                                </div>
                                <p className={`mb-5 min-h-[60px] text-sm leading-6 ${styles.secondaryText}`}>{description}</p>
                                <WorkflowPreview type={preview} styles={styles} />
                            </motion.article>
                        ))}
                    </div>
                </div>
            </motion.section>

            <motion.section
                id="about"
                initial={sectionMotion.initial}
                whileInView={sectionMotion.whileInView}
                viewport={{ once: false, amount: "some" }}
                transition={{ duration: 0.7, ease: "easeOut" }}
                className="relative z-10 flex min-h-dvh items-center justify-center p-4"
            >
                <div className="mx-auto flex max-w-2xl flex-col items-center justify-center text-center">
                    <h2
                        className={`mb-8 text-xl sm:text-2xl md:text-3xl lg:text-5xl font-medium ${styles.blueText}`}
                    >
                        What is <span className="font-serif italic">Finote?</span>
                    </h2>
                    <p className="mb-4 text-sm sm:text-lg">
                        <span className={`italic font-medium font-serif ${styles.blueText}`}>Finote </span>
                        is an all-in-one academic platform designed to help students manage their academic 
                        needs in one centralized space. It allows students to organize and access their notes, 
                        class schedules, and other learning materials without switching between different platforms.
                    </p>
                    <p className="mb-4 text-sm sm:text-lg">
                        More than just a note-organizing tool, {` `}
                        <span className={`italic font-medium font-serif ${styles.blueText}`}>Finote </span>
                        also provides features such as mock exams and flashcard creation to help students review 
                        lessons, test their knowledge, and prepare for examinations. Its goal is to make studying 
                        more organized, convenient, and effective.
                    </p>
                </div>
            </motion.section>

            <motion.section
    id="features"
    initial={sectionMotion.initial}
    whileInView={sectionMotion.whileInView}
    viewport={{ once: false, amount: "some" }}
    transition={{ duration: 0.7, ease: "easeOut" }}
    className="relative z-10 scroll-mt-16 flex min-h-dvh flex-col items-center justify-center px-4 py-20 sm:py-28"
>
    <div className="mx-auto w-full max-w-6xl">
        <div className="mx-auto mb-12 max-w-2xl text-center sm:mb-16">
            <h2
                className={`text-3xl font-medium leading-tight tracking-tight sm:text-4xl lg:text-5xl ${styles.blueText}`}
            >
                Your Study Workspace, <br />
                <span className="font-serif italic">All in One Place</span>
            </h2>
            <p
                className={`mx-auto mt-5 max-w-md text-sm leading-6 sm:text-base sm:leading-7 ${styles.secondaryText}`}
            >
                From organizing class notes to practicing and tracking progress, Finote brings your study tools together.
            </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3 lg:gap-6">
            {features.map(({ title, description, icon: Icon }, i) => (
                <motion.article
                    key={title}
                    initial={{ opacity: 0, y: 24 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.3 }}
                    transition={{ duration: 0.5, delay: i * 0.08, ease: "easeOut" }}
                    className="group relative flex flex-col rounded-2xl border border-black/5 bg-white/60 p-6 shadow-sm backdrop-blur-sm transition-all duration-300 hover:-translate-y-1 hover:border-blue-500/20 hover:shadow-lg hover:shadow-blue-500/5 dark:border-white/10 dark:bg-white/5"
                >
                    <div className="mb-5 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-blue-500/10 ring-1 ring-blue-500/10 transition-colors duration-300 group-hover:bg-blue-500/15">
                        <Icon
                            aria-hidden="true"
                            className={`h-5 w-5 ${styles.blueText}`}
                            strokeWidth={1.75}
                        />
                    </div>
                    <h3 className="text-base font-semibold tracking-tight">{title}</h3>
                    <p className={`mt-2 text-sm leading-6 ${styles.secondaryText}`}>
                        {description}
                    </p>
                </motion.article>
            ))}
        </div>
    </div>
</motion.section>
        </div>
    );
}