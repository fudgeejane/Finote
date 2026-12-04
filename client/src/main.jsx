import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";
import { DarkModeProvider } from "./components/theme/DarkModeContext";
import LoadingPage from "./components/pages/LoadingPage";
import { AuthProvider } from "./auth/AuthContext";
import AppToaster from "./components/utils/shared/AppToaster";

ReactDOM.createRoot(document.getElementById("root")).render(
  <DarkModeProvider>
    <AuthProvider>
      <AppToaster />
      <LoadingPage />
      <App />
    </AuthProvider>
  </DarkModeProvider>
);
