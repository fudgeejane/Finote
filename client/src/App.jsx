import { createBrowserRouter, Navigate, RouterProvider, useLocation } from "react-router-dom";

// Layouts
import PublicLayout from "./layout/PublicLayout";

// Public Pages
import LandingPage from "./pages/public/LandingPage";
import TermsOfServicesPage from "./pages/public/TermsOfServicesPage";
import PrivacyPolicyPage from "./pages/public/PrivacyPolicyPage";
import ContactPage from "./pages/public/ContactPage";
import PrivateLayout from "./layout/PrivateLayout";
import DashboardPage from "./pages/app/DashboardPage";
import NotesPage from "./pages/app/NotesPage";
import FlashcardsPage from "./pages/app/FlashcardsPage";
import MockExamsPage from "./pages/app/MockExamsPage";
import FlashCardPage from "./pages/app/FlashCardPage";
import MockExamPage from "./pages/app/MockExamPage";
import RecallRushPage from "./pages/app/RecallRushPage";
import MatchingTypePage from "./pages/app/MatchingTypePage";
import ProgressPage from "./pages/app/ProgressPage";
import SettingsPage from "./pages/app/SettingsPage";
import SchedulePage from "./pages/app/SchedulePage";
import { PublicOnly, RequireUser } from "./auth/RouteGuards";
import CompleteProfilePage from "./pages/app/CompleteProfilePage";
import StatusPage from "./components/pages/StatusPage";
import FocusSessionPage from "./pages/app/FocusSessionPage";
import FinniePage from "./pages/app/FinniePage";
import { FocusSessionModeProvider } from "./features/focus-session/hooks/useFocusSession";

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
          { path: "terms-of-services", element: <TermsOfServicesPage /> },
          { path: "privacy-policy", element: <PrivacyPolicyPage /> },
          { path: "contact", element: <ContactPage /> },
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
          { path: "recall-rush/:materialId", element: <RecallRushPage /> },
          { path: "matching-type", element: <MatchingTypePage /> },
          { path: "matching-type/:materialId", element: <MatchingTypePage /> },
          { path: "focus-session", element: <FocusSessionPage /> },
          { path: "pomodoro", element: <Navigate to="/focus-session" replace /> },
          { path: "finnie", element: <FinniePage /> },
          { path: "ai-chat", element: <Navigate to="/finnie" replace /> },
          { path: "flashcards", element: <FlashcardsPage /> },
          { path: "flashcards/:materialId", element: <FlashCardPage /> },
          { path: "mock-exams", element: <MockExamsPage /> },
          { path: "mock-exams/:materialId", element: <MockExamPage /> },
          { path: "progress", element: <ProgressPage /> },
          { path: "learning-progress", element: <Navigate to="/progress" replace /> },
          { path: "settings", element: <SettingsPage /> },
          { path: "schedule", element: <SchedulePage /> },
        ],
      },
    ],
  },
  { path: "*", element: <StatusPage type="notFound" /> },
]);

export default function App() {
  return <RouterProvider router={router} />;
}
