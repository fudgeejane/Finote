import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
    getCountries,
    parsePhoneNumberFromString,
} from "libphonenumber-js";
import { privacySections, terms } from "../../data/legalContent";
import { authRequest, useAuth } from "../../auth/AuthContext";
import toast from "react-hot-toast";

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
    examResult: { inApp: true, email: true },
    classReminder: { inApp: true, email: true },
    eventReminder: { inApp: true, email: true },
    accountSecurity: { inApp: true, email: true },
};
const emptyFeedback = { type: "suggestion", subject: "", message: "" };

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
        gender: user?.gender || "",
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
    const initialSection = location.state?.section || "profile";
    const [activeSection, setActiveSection] = useState(initialSection);
    const [mobileDetailOpen, setMobileDetailOpen] = useState(Boolean(initialSection !== "profile"));
    const [mobileSettingsNavOpen, setMobileSettingsNavOpen] = useState(() => !location.state?.section);
    const [profile, setProfile] = useState(() => getInitialProfile(user));
    const [savingProfile, setSavingProfile] = useState(false);
    const [pictureBusy, setPictureBusy] = useState(false);
    const [passwords, setPasswords] = useState(emptyPasswords);
    const [accountMessage, setAccountMessage] = useState("");
    const [preferences, setPreferences] = useState(defaultPreferences);
    const [preferencesSaving, setPreferencesSaving] = useState(false);
    const [feedbackForm, setFeedbackForm] = useState(emptyFeedback);
    const [feedbackSubmitting, setFeedbackSubmitting] = useState(false);
    const [feedbackNotice, setFeedbackNotice] = useState(null);
    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [deletePassword, setDeletePassword] = useState("");
    const [deleteConfirmation, setDeleteConfirmation] = useState("");
    const [deletingAccount, setDeletingAccount] = useState(false);
    const [forgotOpen, setForgotOpen] = useState(false);
    const [forgotStage, setForgotStage] = useState("request");
    const [forgotCode, setForgotCode] = useState("");
    const [forgotPassword, setForgotPassword] = useState("");
    const [forgotBusy, setForgotBusy] = useState(false);
    const [profileErrors, setProfileErrors] = useState({});
    const [profileFeedback, setProfileFeedback] = useState("");
    const [passwordError, setPasswordError] = useState("");
    const [passwordBusy, setPasswordBusy] = useState(false);
    const [savedPreferences, setSavedPreferences] = useState(null);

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
            .catch(() => toast.error("Could not load notification preferences."));
        return () => { active = false; };
    }, [activeSection, apiRequest]);

    const saveNotificationPreferences = async (event) => {
        event.preventDefault();
        setPreferencesSaving(true);
        try { const result = await apiRequest("/notifications/preferences", { method: "PUT", body: JSON.stringify({ preferences }) });         const value = { ...preferences, ...result.preferences }; setPreferences(value); setSavedPreferences(value); toast.success("Notification preferences saved."); }
        catch (error) { toast.error(error.message || "Could not save notification preferences."); }
        finally { setPreferencesSaving(false); }
    };

    const submitFeedback = async (event) => {
        event.preventDefault();
        if (feedbackSubmitting) return;
        const subject = feedbackForm.subject.trim();
        const message = feedbackForm.message.trim();
        if (subject.length < 3 || message.length < 10) {
            setFeedbackNotice({ type: "error", message: "Enter a subject of at least 3 characters and a message of at least 10 characters." });
            return;
        }

        setFeedbackSubmitting(true);
        setFeedbackNotice(null);
        try {
            const response = await apiRequest("/feedback", {
                method: "POST",
                body: JSON.stringify({ type: feedbackForm.type, subject, message }),
            });
            setFeedbackForm({ type: "suggestion", subject: "", message: "" });
            setFeedbackNotice({ type: "success", message: response.message || "Feedback submitted." });
        } catch (error) {
            setFeedbackNotice({ type: "error", message: error.message || "Could not submit feedback. Please try again." });
        } finally {
            setFeedbackSubmitting(false);
        }
    };

    const profileChanged = JSON.stringify(profile) !== JSON.stringify(getInitialProfile(user));
    const preferencesChanged = savedPreferences &&
        JSON.stringify(preferences) !== JSON.stringify(savedPreferences);
    const selectMobileSection = (section) => {
        setActiveSection(section);
        setMobileDetailOpen(true);
    };
    const selectedItem = settingsSections.flatMap((section) => section.items).find((item) => item.id === activeSection);
    const selectedPolicy = activeSection === "terms-of-service"
        ? {
            title: "Terms of Service",
            description: "Guidelines for using Finote responsibly, protecting your account, and understanding service availability.",
            entries: terms,
        }
        : activeSection === "privacy-policy"
            ? {
                title: "Privacy Policy",
                description: "Information about Finote's data practices, including collection, use, storage, sharing, and user choices.",
                entries: privacySections,
            }
            : null;

    const saveProfile = async (event) => {
        event.preventDefault();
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
            setProfileFeedback(response.message || "Personal details saved.");
            toast.success(response.message || "Personal details saved.");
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

        setPictureBusy(true);
        try {
            const body = new FormData();
            body.append("profilePicture", file);
            const response = await apiRequest("/users/profile-picture", {
                method: "POST",
                body,
            });
            setUser((current) => ({ ...current, ...response.user }));
            toast.success(response.message || "Profile picture updated.");
            if (response.warning) toast.error(response.warning);
        } catch (error) {
            toast.error(error.message || "Could not update your profile picture.");
        } finally {
            setPictureBusy(false);
        }
    };

    const removeProfilePicture = async () => {
        if (!user?.profilePictureUrl || pictureBusy) return;
        if (!window.confirm("Remove your profile picture?")) return;

        setPictureBusy(true);
        try {
            const response = await apiRequest("/users/profile-picture", {
                method: "DELETE",
            });
            setUser((current) => ({ ...current, ...response.user }));
            toast.success(response.message || "Profile picture removed.");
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
            toast.success(result.message || "Password changed. Please sign in again.");
        } catch (error) { setPasswordError(error.message || "Could not change password."); }
        finally { setPasswordBusy(false); }
    };

    const submitForgotPassword = async (event) => {
        event.preventDefault();
        setForgotBusy(true);
        try {
            if (forgotStage === "request") {
                const result = await authRequest("/forgot-password", { method: "POST", body: JSON.stringify({ email: user?.email }) });
                setAccountMessage(result.message || "If a verified account exists, a reset code has been sent.");
                setForgotStage("reset");
            } else {
                const result = await authRequest("/reset-password", { method: "POST", body: JSON.stringify({ email: user?.email, code: forgotCode, newPassword: forgotPassword }) });
                setForgotOpen(false);
                setForgotStage("request");
                setForgotCode(""); setForgotPassword("");
                setAccountMessage(result.message || "Password reset. Sign in with your new password.");
                try { await signOut(); } catch { /* Reset invalidates existing sessions. */ }
                navigate("/", { replace: true });
                toast.success(result.message || "Password reset successfully.");
            }
        } catch (error) { setAccountMessage(error.message || "Could not complete password reset."); }
        finally { setForgotBusy(false); }
    };

    const deleteAccount = async () => {
        if (deleteConfirmation !== "DELETE" || !deletePassword || deletingAccount) return;
        setDeletingAccount(true);
        try {
            const result = await apiRequest("/users/account", { method: "DELETE", body: JSON.stringify({ password: deletePassword }) });
            try { await signOut(); } catch { /* The account has already been deleted. */ }
            setDeleteDialogOpen(false);
            if (result.warning) toast.error(result.warning);
            else toast.success(result.message || "Your account was deleted.");
            navigate("/", { replace: true });
        } catch (error) { toast.error(error.message || "Could not delete your account."); }
        finally { setDeletingAccount(false); }
    };


    return { accountMessage, activeSection, changePassword, deleteAccount, deleteConfirmation, deleteDialogOpen, deletePassword, deletingAccount, discardProfileChanges, feedbackForm, feedbackNotice, feedbackSubmitting, forgotBusy, forgotCode, forgotOpen, forgotPassword, forgotStage, mobileDetailOpen, mobileSettingsNavOpen, passwordBusy, passwordError, passwords, pictureBusy, preferences, preferencesChanged, preferencesSaving, profile, profileChanged, profileErrors, profileFeedback, removeProfilePicture, saveNotificationPreferences, saveProfile, savedPreferences, savingProfile, selectMobileSection, selectedItem, selectedPolicy, setAccountMessage, setActiveSection, setDeleteConfirmation, setDeleteDialogOpen, setDeletePassword, setFeedbackForm, setForgotCode, setForgotOpen, setForgotPassword, setForgotStage, setMobileDetailOpen, setMobileSettingsNavOpen, setPasswords, setPreferences, setProfile, submitFeedback, submitForgotPassword, uploadProfilePicture, user };
}
