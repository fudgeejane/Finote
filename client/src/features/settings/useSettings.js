import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
    getCountries,
    parsePhoneNumberFromString,
} from "libphonenumber-js";
import { legalLastUpdated, privacySections, terms } from "../../data/legalContent";
import { authRequest, useAuth } from "../../auth/AuthContext";
import toast from "../../components/utils/shared/toast.js";
import { canConfirmAccountDeletion } from "./accountDeletion.js";
import { downloadUserData } from "./dataExport.js";

const countryNames = new Intl.DisplayNames(["en"], { type: "region" });
export const countries = getCountries()
    .map((code) => ({ code, name: countryNames.of(code) || code }))
    .sort((left, right) => left.name.localeCompare(right.name));
const countryCodesByName = new Map(
    countries.flatMap(({ code, name }) => [
        [name.toLocaleLowerCase("en"), code],
        [code.toLocaleLowerCase("en"), code],
    ]),
);
const namePattern = /^[\p{L}\p{M}]+(?:[ '\u2019-][\p{L}\p{M}]+)*$/u;
const acceptedPictureTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const emptyPasswords = { current: "", next: "", confirm: "" };
const defaultPreferences = {
    classReminder: { inApp: true, email: true },
    eventReminder: { inApp: true, email: true },
    announcement: { inApp: true, email: true },
};
const emptyFeedback = { type: "suggestion", subject: "", message: "" };
const sectionByHash = {
    personal: "profile",
    notifications: "notifications",
    account: "account-settings",
    privacy: "data-privacy",
    help: "feedback",
};
const hashBySection = {
    profile: "personal",
    notifications: "notifications",
    "account-settings": "account",
    "data-privacy": "privacy",
    feedback: "help",
    "terms-of-service": "help",
    "privacy-policy": "help",
};

function getSectionFromHash(hash) {
    return sectionByHash[String(hash || "").replace(/^#/, "")];
}

function settingsSuccess(message) {
    toast.success(message, { duration: 2400 });
}

function getCountryCode(country) {
    return countryCodesByName.get(String(country || "").trim().toLocaleLowerCase("en"));
}

function getInitialProfile(user) {
    const phone = user?.contactNumber || "";
    const parsedPhone = parsePhoneNumberFromString(phone, "PH");
    const country = parsedPhone?.country || getCountryCode(user?.address?.country) || "PH";
    return {
        firstName: user?.firstName || "",
        middleName: user?.middleName || "",
        lastName: user?.lastName || "",
        dateOfBirth: user?.dateOfBirth || "",
        gender: user?.gender || "prefer_not_to_say",
        phoneCountry: country,
        phoneInput: parsedPhone?.formatNational() || phone,
        address: {
            houseBuildingNumber: user?.address?.houseBuildingNumber || "",
            street: user?.address?.street || "",
            barangay: user?.address?.barangay || "",
            cityMunicipality: user?.address?.cityMunicipality || "",
            province: user?.address?.province || "",
            postalCode: user?.address?.postalCode || "",
            country: user?.address?.country || "",
        },
    };
}

function validateProfile(profile) {
    const errors = {};

    if (!profile.firstName.trim() || !namePattern.test(profile.firstName.trim())) {
        errors.firstName = "Enter a valid first name.";
    }
    if (!profile.lastName.trim() || !namePattern.test(profile.lastName.trim())) {
        errors.lastName = "Enter a valid last name.";
    }
    if (profile.middleName.trim() && !namePattern.test(profile.middleName.trim())) {
        errors.middleName = "Enter a valid middle name.";
    }

    const parsedPhone = parsePhoneNumberFromString(
        profile.phoneInput,
        profile.phoneCountry,
    );
    if (profile.phoneInput.trim() && !parsedPhone?.isValid()) {
        errors.phoneInput =
            "Enter a valid mobile number for the selected country, or leave it blank.";
    }

    const hasAddressDetails = Object.entries(profile.address).some(
        ([field, value]) => field !== "country" && value.trim(),
    );
    if (
        hasAddressDetails &&
        ["street", "cityMunicipality", "province", "country"].some(
            (field) => !profile.address[field].trim(),
        )
    ) {
        errors.address =
            "Complete the street, city, province, and country for your address.";
    }

    return {
        errors,
        parsedPhone,
    };
}

export function useSettings(settingsSections) {
    const location = useLocation();
    const navigate = useNavigate();
    const { user, apiRequest, setUser, signOut } = useAuth();
    const activeSection =
        (location.hash === "#help" &&
        ["terms-of-service", "privacy-policy"].includes(
            location.state?.settingsSection,
        )
            ? location.state.settingsSection
            : getSectionFromHash(location.hash)) ||
        location.state?.settingsSection ||
        location.state?.section ||
        "profile";
    const [profile, setProfile] = useState(() => getInitialProfile(user));
    const [savingProfile, setSavingProfile] = useState(false);
    const [pictureBusy, setPictureBusy] = useState(false);
    const [passwords, setPasswords] = useState(emptyPasswords);
    const [accountMessage, setAccountMessage] = useState("");
    const [preferences, setPreferences] = useState(defaultPreferences);
    const [preferencesLoading, setPreferencesLoading] = useState(activeSection === "notifications");
    const [preferencesSaving, setPreferencesSaving] = useState(false);
    const [feedbackForm, setFeedbackForm] = useState(emptyFeedback);
    const [feedbackSubmitting, setFeedbackSubmitting] = useState(false);
    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [deletePassword, setDeletePassword] = useState("");
    const [deleteConfirmation, setDeleteConfirmation] = useState("");
    const [deletingAccount, setDeletingAccount] = useState(false);
    const [exportStatus, setExportStatus] = useState(null);
    const [forgotOpen, setForgotOpen] = useState(false);
    const [forgotStage, setForgotStage] = useState("request");
    const [forgotEmail, setForgotEmail] = useState("");
    const [forgotEmailError, setForgotEmailError] = useState("");
    const [forgotCode, setForgotCode] = useState("");
    const [forgotPassword, setForgotPassword] = useState("");
    const [forgotPasswordConfirm, setForgotPasswordConfirm] = useState("");
    const [forgotBusy, setForgotBusy] = useState(false);
    const [emailChangeForm, setEmailChangeForm] = useState({
        newEmail: "",
        currentPassword: "",
    });
    const [emailChangeCode, setEmailChangeCode] = useState("");
    const [emailChangeDialogOpen, setEmailChangeDialogOpen] = useState(false);
    const [emailChangeBusy, setEmailChangeBusy] = useState(false);
    const [emailChangeVerifyBusy, setEmailChangeVerifyBusy] = useState(false);
    const [emailChangeError, setEmailChangeError] = useState("");
    const [loginSessions, setLoginSessions] = useState([]);
    const [sessionsError, setSessionsError] = useState("");
    const [sessionActionBusy, setSessionActionBusy] = useState("");
    const [logoutAllDialogOpen, setLogoutAllDialogOpen] = useState(false);
    const [logoutAllBusy, setLogoutAllBusy] = useState(false);
    const [profileErrors, setProfileErrors] = useState({});
    const [profileFeedback, setProfileFeedback] = useState("");
    const [passwordError, setPasswordError] = useState("");
    const [passwordBusy, setPasswordBusy] = useState(false);
    const [savedPreferences, setSavedPreferences] = useState(null);

    const setActiveSection = (section) => {
        if (section !== activeSection) {
            if (section === "notifications") {
                setPreferencesLoading(true);
            }
            if (section === "account-settings") {
                setSessionsError("");
            }
        }
        const hash = `#${hashBySection[section] || "personal"}`;
        const currentState =
            location.state && typeof location.state === "object"
                ? location.state
                : {};
        navigate(`${location.pathname}${location.search}${hash}`, {
            state: { ...currentState, settingsSection: section },
        });
    };

    useEffect(() => {
        if (location.hash) return;
        const sectionFromState =
            location.state?.settingsSection || location.state?.section || "profile";
        const hash = `#${hashBySection[sectionFromState] || "personal"}`;
        navigate(`${location.pathname}${location.search}${hash}`, {
            replace: true,
            state: location.state,
        });
    }, [location.hash, location.pathname, location.search, location.state, navigate]);

    useEffect(() => {
        if (activeSection !== "notifications") return;
        let active = true;
        apiRequest("/notifications/preferences")
            .then(({ preferences: saved }) => {
                if (!active || !saved) return;
                const value = { ...defaultPreferences, ...saved };
                setSavedPreferences(value);
                setPreferences(value);
            })
            .catch(() => toast.error("Could not load notification preferences."))
            .finally(() => {
                if (active) setPreferencesLoading(false);
            });

        return () => { active = false; };
    }, [activeSection, apiRequest]);

    useEffect(() => {
        if (activeSection !== "account-settings") return;
        let active = true;
        apiRequest("/auth/sessions")
            .then(({ sessions }) => {
                if (active) setLoginSessions(Array.isArray(sessions) ? sessions : []);
            })
            .catch((error) => {
                if (active) setSessionsError(error.message || "Could not load login activity.");
            });
        return () => { active = false; };
    }, [activeSection, apiRequest]);

    const saveNotificationPreferences = async (event) => {
        event?.preventDefault?.();
        setPreferencesSaving(true);
        try {
            const result = await apiRequest("/notifications/preferences", {
                method: "PUT",
                body: JSON.stringify({ preferences }),
            });
            const value = { ...preferences, ...result.preferences };
            setPreferences(value);
            setSavedPreferences(value);
            settingsSuccess("Notification preferences saved.");
        }
        catch (error) { toast.error(error.message || "Could not save notification preferences."); }
        finally { setPreferencesSaving(false); }
    };

    const submitFeedback = async (event) => {
        event.preventDefault();
        if (feedbackSubmitting) return;
        const subject = feedbackForm.subject.trim();
        const message = feedbackForm.message.trim();
        if (subject.length < 3 || message.length < 10) {
            toast.error("Enter a subject of at least 3 characters and a message of at least 10 characters.");
            return;
        }

        setFeedbackSubmitting(true);
        try {
            const response = await apiRequest("/feedback", {
                method: "POST",
                body: JSON.stringify({ type: feedbackForm.type, subject, message }),
            });
            setFeedbackForm({ type: "suggestion", subject: "", message: "" });
            toast.success(response.message || "Feedback submitted.");
        } catch (error) {
            toast.error(error.message || "Could not submit feedback. Please try again.");
        } finally {
            setFeedbackSubmitting(false);
        }
    };

    const profileChanged = JSON.stringify(profile) !== JSON.stringify(getInitialProfile(user));
    const preferencesChanged = savedPreferences &&
        JSON.stringify(preferences) !== JSON.stringify(savedPreferences);
    const selectedItem = settingsSections.flatMap((section) => section.items).find((item) => item.id === activeSection);
    const selectedPolicy = activeSection === "terms-of-service"
        ? {
            title: "Terms of Service",
            description: "Guidelines for using Finote responsibly, protecting your account, and understanding service availability.",
            lastUpdated: legalLastUpdated,
            entries: terms,
        }
        : activeSection === "privacy-policy"
            ? {
                title: "Privacy Policy",
                description: "Information about Finote's data practices, including collection, use, storage, sharing, and user choices.",
                lastUpdated: legalLastUpdated,
                entries: privacySections,
            }
            : null;

    const saveProfile = async (event) => {
        event?.preventDefault?.();
        const { errors, parsedPhone } = validateProfile(profile);
        setProfileErrors(errors);
        if (Object.keys(errors).length) {
            return;
        }

        setSavingProfile(true);
        try {
            const response = await apiRequest("/users/complete-profile", {
                method: "PUT",
                body: JSON.stringify({
                    profileType: user?.profileType || "student",
                    firstName: profile.firstName,
                    middleName: profile.middleName,
                    lastName: profile.lastName,
                    dateOfBirth: profile.dateOfBirth,
                    gender: profile.gender,
                    contactNumber: parsedPhone?.number || "",
                    address: profile.address,
                }),
            });
            setUser((current) => ({ ...current, ...response.user }));
            setProfileFeedback("");
            settingsSuccess(response.message || "Personal details saved.");
        } catch (error) {
            setProfileFeedback(error.message || "Could not save personal details.");
            toast.error(error.message);
        } finally {
            setSavingProfile(false);
        }
    };

    const uploadProfilePicture = async (event) => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file) return;

        if (!acceptedPictureTypes.has(file.type) || file.size > 5 * 1024 * 1024) {
            toast.error("Choose a JPEG, PNG, or WebP image up to 5 MB.");
            return;
        }

        const uploadToastId = `profile-picture-upload-${Date.now()}`;
        const uploadToastOptions = {
            id: uploadToastId,
            cooldownKey: uploadToastId,
        };
        toast.loading("Uploading profile photo...", uploadToastOptions);
        setPictureBusy(true);
        try {
            const body = new FormData();
            body.append("profilePicture", file);
            const response = await apiRequest("/users/profile-picture", {
                method: "POST",
                body,
            });
            setUser((current) => ({ ...current, ...response.user }));
            toast.success(
                response.message || "Profile picture updated.",
                { ...uploadToastOptions, duration: 2400 },
            );
            if (response.warning) toast.error(response.warning);
        } catch (error) {
            toast.error(
                error.message || "Could not update your profile picture.",
                uploadToastOptions,
            );
        } finally {
            setPictureBusy(false);
        }
    };

    const removeProfilePicture = async () => {
        if (!user?.profilePictureUrl || pictureBusy) return;

        setPictureBusy(true);
        try {
            const response = await apiRequest("/users/profile-picture", {
                method: "DELETE",
            });
            setUser((current) => ({ ...current, ...response.user }));
            settingsSuccess(response.message || "Profile picture removed.");
        } catch (error) {
            toast.error(error.message || "Could not remove your profile picture.");
        } finally {
            setPictureBusy(false);
        }
    };

    const discardProfileChanges = () => {
        setProfile(getInitialProfile(user));
        setProfileErrors({});
        setProfileFeedback("");
    };

    const changePassword = async (event) => {
        event.preventDefault();
        setPasswordError("");
        if (passwords.next.length < 8 || passwords.next.length > 72) {
            setPasswordError("New password must be between 8 and 72 characters.");
            return;
        }
        if (passwords.next !== passwords.confirm) {
            setPasswordError("The new password and confirmation do not match.");
            return;
        }
        setPasswordBusy(true);
        try {
            const result = await apiRequest("/auth/change-password", { method: "POST", body: JSON.stringify({ currentPassword: passwords.current, newPassword: passwords.next }) });
            setAccountMessage(result.message || "Password changed. Sign in again.");
            setPasswords({ current: "", next: "", confirm: "" });
            try { await signOut(); } catch { /* The server already revoked all sessions. */ }
            navigate("/", { replace: true });
            settingsSuccess(result.message || "Password changed. Please sign in again.");
        } catch (error) { setPasswordError(error.message || "Could not change password."); }
        finally { setPasswordBusy(false); }
    };

    const submitForgotPassword = async (event) => {
        event.preventDefault();
        setForgotEmailError("");
        const resetEmail = forgotEmail.trim();
        if (
            forgotStage === "request" &&
            (!user?.email ||
                resetEmail.toLowerCase() !== user.email.trim().toLowerCase())
        ) {
            setForgotEmailError(
                "Enter the email address currently associated with your account.",
            );
            return;
        }
        setForgotBusy(true);
        try {
            if (forgotStage === "request") {
                const result = await authRequest("/forgot-password", { method: "POST", body: JSON.stringify({ email: resetEmail }) });
                setAccountMessage(result.message || "If a verified account exists, a reset code has been sent.");
                setForgotStage("verify");
            } else if (forgotStage === "verify") {
                const result = await authRequest("/verify-reset-code", { method: "POST", body: JSON.stringify({ email: resetEmail, code: forgotCode }) });
                setAccountMessage(result.message || "Reset code verified. Choose a new password.");
                setForgotStage("reset");
            } else {
                if (forgotPassword !== forgotPasswordConfirm) {
                    setAccountMessage("The new password and confirmation do not match.");
                    return;
                }
                const result = await authRequest("/reset-password", { method: "POST", body: JSON.stringify({ email: resetEmail, code: forgotCode, newPassword: forgotPassword }) });
                setForgotOpen(false);
                setForgotStage("request");
                setForgotEmail("");
                setForgotEmailError("");
                setForgotCode(""); setForgotPassword(""); setForgotPasswordConfirm("");
                setAccountMessage(result.message || "Password reset. Sign in with your new password.");
                try { await signOut(); } catch { /* Reset invalidates existing sessions. */ }
                navigate("/", { replace: true });
                settingsSuccess(result.message || "Password reset successfully.");
            }
        } catch (error) {
            const message = error.message || "Could not complete password reset.";
            if (forgotStage === "verify" || error.status === 429) {
                toast.error(message);
            }
            if (error.status === 429 || forgotStage !== "verify") {
                setAccountMessage(message);
            }
        }
        finally { setForgotBusy(false); }
    };

    const requestEmailChange = async (event) => {
        event.preventDefault();
        setEmailChangeError("");
        setEmailChangeBusy(true);
        try {
            const result = await apiRequest("/auth/change-email", {
                method: "POST",
                body: JSON.stringify({
                    currentEmail: user?.email,
                    newEmail: emailChangeForm.newEmail,
                    currentPassword: emailChangeForm.currentPassword,
                }),
            });
            setEmailChangeCode("");
            setEmailChangeDialogOpen(true);
            settingsSuccess(result.message || "Verification code sent to your new email.");
        } catch (error) {
            setEmailChangeError(error.message || "Could not start the email change.");
        } finally {
            setEmailChangeBusy(false);
        }
    };

    const verifyEmailChange = async (event) => {
        event.preventDefault();
        setEmailChangeError("");
        setEmailChangeVerifyBusy(true);
        try {
            const result = await apiRequest("/auth/verify-email-change", {
                method: "POST",
                body: JSON.stringify({ code: emailChangeCode }),
            });
            setEmailChangeDialogOpen(false);
            settingsSuccess(result.message || "Email updated. Sign in again with your new address.");
            await signOut().catch(() => {});
            navigate("/", { replace: true });
        } catch (error) {
            setEmailChangeError(error.message || "Could not verify the email change.");
        } finally {
            setEmailChangeVerifyBusy(false);
        }
    };

    const logoutDevice = async (session) => {
        setSessionActionBusy(session.sessionId);
        try {
            await apiRequest(`/auth/sessions/${encodeURIComponent(session.sessionId)}`, {
                method: "DELETE",
            });
            if (session.isCurrentDevice) {
                settingsSuccess("This device has been logged out.");
                await signOut().catch(() => {});
                navigate("/", { replace: true });
                return;
            }
            setLoginSessions((current) =>
                current.map((item) =>
                    item.sessionId === session.sessionId
                        ? { ...item, status: "Logged Out" }
                        : item,
                ),
            );
            settingsSuccess("Device logged out.");
        } catch (error) {
            toast.error(error.message || "Could not log out that device.");
        } finally {
            setSessionActionBusy("");
        }
    };

    const logoutAllDevices = async () => {
        setLogoutAllBusy(true);
        try {
            await apiRequest("/auth/sessions/logout-all", {
                method: "POST",
                body: JSON.stringify({}),
            });
            setLogoutAllDialogOpen(false);
            settingsSuccess("All devices have been logged out.");
            await signOut().catch(() => {});
            navigate("/", { replace: true });
        } catch (error) {
            toast.error(error.message || "Could not log out all devices.");
        } finally {
            setLogoutAllBusy(false);
        }
    };

    const deleteAccount = async () => {
        if (!canConfirmAccountDeletion({ password: deletePassword, confirmation: deleteConfirmation, deleting: deletingAccount })) return;
        setDeletingAccount(true);
        try {
            const result = await apiRequest("/users/account", { method: "DELETE", body: JSON.stringify({ password: deletePassword }) });
            try { await signOut(); } catch { /* The account has already been deleted. */ }
            setDeleteDialogOpen(false);
            if (result.warning) toast.error(result.warning);
            else settingsSuccess(result.message || "Your account was deleted.");
            navigate("/", { replace: true });
        } catch (error) { toast.error(error.message || "Could not delete your account."); }
        finally { setDeletingAccount(false); }
    };

    const exportData = () => downloadUserData({ apiRequest, onStatus: setExportStatus });


    return {
        accountMessage,
        activeSection,
        changePassword,
        deleteAccount,
        deleteConfirmation,
        deleteDialogOpen,
        deletePassword,
        deletingAccount,
        discardProfileChanges,
        emailChangeBusy,
        emailChangeCode,
        emailChangeDialogOpen,
        emailChangeError,
        emailChangeForm,
        emailChangeVerifyBusy,
        exportData,
        exportStatus,
        exportingData: exportStatus?.type === "loading",
        feedbackForm,
        feedbackSubmitting,
        forgotBusy,
        forgotEmail,
        forgotEmailError,
        forgotCode,
        forgotOpen,
        forgotPassword,
        forgotPasswordConfirm,
        forgotStage,
        loginSessions,
        logoutAllBusy,
        logoutAllDialogOpen,
        passwordBusy,
        passwordError,
        passwords,
        pictureBusy,
        preferences,
        preferencesChanged,
        preferencesLoading,
        preferencesSaving,
        profile,
        profileChanged,
        profileErrors,
        profileFeedback,
        removeProfilePicture,
        requestEmailChange,
        saveNotificationPreferences,
        saveProfile,
        savedPreferences,
        savingProfile,
        selectedItem,
        selectedPolicy,
        sessionActionBusy,
        sessionsError,
        setAccountMessage,
        setActiveSection,
        setDeleteConfirmation,
        setDeleteDialogOpen,
        setDeletePassword,
        setEmailChangeCode,
        setEmailChangeDialogOpen,
        setEmailChangeError,
        setEmailChangeForm,
        setFeedbackForm,
        setForgotCode,
        setForgotEmail,
        setForgotEmailError,
        setForgotOpen,
        setForgotPassword,
        setForgotPasswordConfirm,
        setForgotStage,
        setLogoutAllDialogOpen,
        setPasswords,
        setPreferences,
        setProfile,
        submitFeedback,
        submitForgotPassword,
        uploadProfilePicture,
        user,
        verifyEmailChange,
        logoutAllDevices,
        logoutDevice,
    };
}
