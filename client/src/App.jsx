import { createBrowserRouter, Navigate, RouterProvider, useLocation } from "react-router-dom";
import { lazy, Suspense } from "react";

// Layouts
import PublicLayout from "./layout/PublicLayout";

// Public Pages
import LoadingPage from "./components/pages/LoadingPage";
import PrivateLayout from "./layout/PrivateLayout";
import { PublicOnly, RequireAdmin, RequireUser } from "./auth/RouteGuards";
import StatusPage from "./components/pages/StatusPage";
import { FocusSessionModeProvider } from "./features/focus-session/hooks/useFocusSession";

const LandingPage = lazy(() => import("./pages/public/LandingPage"));
const ForgotPasswordPage = lazy(() => import("./pages/public/ForgotPasswordPage"));
const ContactPage = lazy(() => import("./pages/public/ContactPage"));
const LegalPage = lazy(() => import("./pages/public/LegalPage"));
const DashboardPage = lazy(() => import("./pages/app/DashboardPage"));
const NotesPage = lazy(() => import("./pages/app/NotesPage"));
const FlashcardsPage = lazy(() => import("./pages/app/FlashcardsPage"));
const FlashcardGenerationPage = lazy(() => import("./components/utils/flashcards/FlashcardGenerationPage"));
const MockExamsPage = lazy(() => import("./pages/app/MockExamsPage"));
const MockExamGenerationPage = lazy(() => import("./components/utils/mock-exams/MockExamGenerationPage"));
const RecallRushPage = lazy(() => import("./pages/app/RecallRushPage"));
const MatchingTypePage = lazy(() => import("./pages/app/MatchingTypePage"));
const ProgressPage = lazy(() => import("./pages/app/ProgressPage"));
const SettingsPage = lazy(() => import("./pages/app/SettingsPage"));
const SchedulePage = lazy(() => import("./pages/app/SchedulePage"));
const CompleteProfilePage = lazy(() => import("./pages/app/CompleteProfilePage"));
const FocusSessionPage = lazy(() => import("./pages/app/FocusSessionPage"));
const FinniePage = lazy(() => import("./pages/app/FinniePage"));
const LoginActivityPage = lazy(() => import("./pages/app/LoginActivityPage"));

function LegacyStudyToolsRedirect() {
  const { search, state } = useLocation();
  const searchParams = new URLSearchParams(search);
  const tab = state?.tab || searchParams.get("tab");
  const noteId = searchParams.get("noteId");
  const destination = tab === "mock-exams" ? "/mock-exams" : "/flashcards";
  return <Navigate to={noteId ? `${destination}?noteId=${encodeURIComponent(noteId)}` : destination} replace />;
}

const router = createBrowserRouter([
  {
    element: <PublicOnly />,
    children: [
      {
        element: <PublicLayout />,
        children: [
          { index: true, element: <LandingPage /> },
          { path: "forgot-password", element: <ForgotPasswordPage /> },
          { path: "contact", element: <ContactPage /> },
          { path: "terms-of-service", element: <LegalPage policy="terms" /> },
          { path: "privacy-policy", element: <LegalPage policy="privacy" /> },
        ],
      },
    ],
  },
  {
    element: <RequireUser />,
    children: [
      { path: "complete-profile", element: <CompleteProfilePage /> },
      {
        element: <FocusSessionModeProvider><PrivateLayout /></FocusSessionModeProvider>,
        children: [
          { path: "dashboard", element: <DashboardPage /> },
          { path: "home", element: <Navigate to="/dashboard" replace /> },
          { path: "app/dashboard", element: <Navigate to="/dashboard" replace /> },
          { path: "notes", element: <NotesPage /> },
          { path: "study-tools", element: <LegacyStudyToolsRedirect /> },
          { path: "recall-rush", element: <RecallRushPage /> },
          { path: "recall-rush/:noteId", element: <RecallRushPage /> },
          { path: "matching-type", element: <MatchingTypePage /> },
          { path: "matching-type/:notebookId", element: <MatchingTypePage /> },
          { path: "matching-type/:notebookId/:noteId", element: <MatchingTypePage /> },
          { path: "focus-session", element: <FocusSessionPage /> },
          { path: "pomodoro", element: <Navigate to="/focus-session" replace /> },
          { path: "finnie", element: <FinniePage /> },
          { path: "ai-chat", element: <Navigate to="/finnie" replace /> },
          { path: "flashcards/generate", element: <FlashcardGenerationPage /> },
          { path: "flashcards", element: <FlashcardsPage /> },
          { path: "flashcards/:materialId", element: <FlashcardsPage /> },
          { path: "mock-exams", element: <MockExamsPage /> },
          { path: "mock-exams/generate", element: <MockExamGenerationPage /> },
          { path: "mock-exams/:materialId", element: <MockExamsPage /> },
          { path: "progress", element: <ProgressPage /> },
          { path: "learning-progress", element: <Navigate to="/progress" replace /> },
          { path: "settings", element: <SettingsPage /> },
          { path: "schedule", element: <SchedulePage /> },
          {
            path: "admin",
            element: <RequireAdmin />,
            children: [
              { path: "login-activity", element: <LoginActivityPage /> },
            ],
          },
        ],
      },
    ],
  },
  { path: "*", element: <StatusPage type="notFound" /> },
]);

export default function App() {
  return (
    <Suspense fallback={<LoadingPage persistent />}>
      <RouterProvider router={router} />
    </Suspense>
  );
}
