import { Toaster } from "react-hot-toast";
import { useDarkMode } from "../../theme/DarkModeContext";

export default function AppToaster() {
    const { darkMode } = useDarkMode();
    const surface = darkMode ? "#1A1816" : "#FFFFFF";
    const border = darkMode ? "#3A362F" : "#D5D0C6";

    return (
        <Toaster
            position="top-right"
            containerStyle={{
                zIndex: 11000,
                "--toast-action-color": darkMode ? "#93c5fd" : "#1d4ed8",
            }}
            theme={darkMode ? "dark" : "light"}
            toastOptions={{
                duration: 2000,
                style: {
                    background: surface,
                    border: `1px solid ${border}`,
                    borderRadius: "12px",
                    color: darkMode ? "#F2EEE6" : "#26231F",
                    padding: "12px 16px",
                    boxShadow: "0 12px 32px rgb(0 0 0 / 0.2)",
                },
                success: {
                    iconTheme: {
                        primary: darkMode ? "#4ade80" : "#15803d",
                        secondary: surface,
                    },
                },
                error: {
                    iconTheme: {
                        primary: darkMode ? "#f87171" : "#b91c1c",
                        secondary: surface,
                    },
                },
            }}
        />
    );
}
