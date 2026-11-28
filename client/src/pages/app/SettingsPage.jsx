import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
    getCountries,
    parsePhoneNumberFromString,
} from "libphonenumber-js";
import { ArrowLeft } from "lucide-react";
import Styling from "../../components/theme/Styling";
import SettingsNavigation from "../../components/utils/settings/SettingsNavigation";
import SettingsNotificationsForm from "../../components/utils/settings/SettingsNotificationsForm";
import { SettingsDesktop, SettingsMobile, SettingsMobileNavigation } from "../../components/utils/settings/SettingsResponsive";
import SettingsAccountPanel from "../../components/utils/settings/SettingsAccountPanel";
import SettingsActionDialogs from "../../components/utils/settings/SettingsActionDialogs";
import SettingsFeedbackForm from "../../components/utils/settings/SettingsFeedbackForm";
import { privacySections, terms } from "../../data/legalContent";
import { authRequest, useAuth } from "../../auth/AuthContext";
import toast from "react-hot-toast";

const countryNames = new Intl.DisplayNames(["en"], { type: "region" });
const countries = getCountries()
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

const settingsSections = [
    {
        title: "Profile & notifications",
        items: [
            { id: "profile", label: "Personal details", description: "Manage your profile information" },
            { id: "notifications", label: "Notifications", description: "Choose in-app and email alerts" },
        ],
    },
     {
        title: "Feedback",
        items: [
            { id: "feedback", label: "Feedback & Suggestions", description: "Share ideas or report an issue" },
        ],
    },
    {
        title: "Account",
        items: [
            { id: "account-settings", label: "Account settings", description: "Password and account actions" },
        ],
    },
    {
        title: "Support",
        items: [
            { id: "terms-of-service", label: "Terms of Service", description: "Review the terms for using Finote" },
            { id: "privacy-policy", label: "Privacy Policy", description: "Review how privacy is handled" },
        ],
    },
   
];

export default function SettingsPage() {
    const styles = Styling();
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

    return (
        <div className={`-mx-4 space-y-6 px-3 ${styles.primaryText} sm:mx-0 sm:px-0`}>
            {activeSection === "profile" ? <>
            <header className="hidden sm:block">
                <h1 className="mt-2 font-serif text-2xl font-semibold tracking-tight sm:text-3xl">Settings</h1>
                <p className={`mt-2 max-w-2xl text-sm leading-6 ${styles.secondaryText}`}>Manage your profile, notifications, and account.</p>
            </header>

            <div className="hidden sm:grid items-start gap-2.5 sm:grid-cols-[200px_minmax(0,1fr)]">
                <SettingsNavigation
                    activeSection={activeSection}
                    mobileDetailOpen={mobileDetailOpen}
                    sections={settingsSections}
                    setActiveSection={setActiveSection}
                    onMobileSelect={selectMobileSection}
                    styles={styles}
                />
                <section aria-label="Settings panel" className="min-w-0">
                    {activeSection === "profile" && <SettingsDesktop user={user} profile={profile} setProfile={setProfile} countries={countries} errors={profileErrors} styles={styles} pictureBusy={pictureBusy} onUploadPicture={uploadProfilePicture} onRemovePicture={removeProfilePicture} onSave={saveProfile} onDiscard={discardProfileChanges} saving={savingProfile} changed={profileChanged} feedback={profileFeedback} />}
                </section>
            </div>
            <div className="sm:hidden">{mobileSettingsNavOpen ? <SettingsMobileNavigation sections={settingsSections} activeSection={activeSection} styles={styles} onSelect={(id) => { setActiveSection(id); setMobileSettingsNavOpen(false); setMobileDetailOpen(id !== "profile"); }} /> : <SettingsMobile user={user} profile={profile} setProfile={setProfile} countries={countries} errors={profileErrors} styles={styles} pictureBusy={pictureBusy} onUploadPicture={uploadProfilePicture} onRemovePicture={removeProfilePicture} onSave={saveProfile} onDiscard={discardProfileChanges} saving={savingProfile} changed={profileChanged} feedback={profileFeedback} onBack={() => setMobileSettingsNavOpen(true)} />}</div>
            </> : <>
            {mobileSettingsNavOpen ? <SettingsMobileNavigation sections={settingsSections} activeSection={activeSection} styles={styles} onSelect={(id) => { setActiveSection(id); setMobileSettingsNavOpen(false); setMobileDetailOpen(id !== "profile"); }} /> : <div className="flex items-center gap-3 sm:hidden"><button type="button" aria-label="Back to settings navigation" onClick={() => setMobileSettingsNavOpen(true)} className={`min-h-11 min-w-11 text-2xl ${styles.studyFocusRing}`}>‹</button><h1 className="font-semibold">{selectedPolicy?.title || selectedItem?.label}</h1></div>}
            <header className="hidden sm:block"><h1 className="mt-2 font-serif text-2xl font-semibold tracking-tight sm:text-3xl">Settings</h1><p className={`mt-2 max-w-2xl text-sm leading-6 ${styles.secondaryText}`}>Manage your profile, notifications, and account.</p></header>
            <div className="grid items-start gap-5 sm:grid-cols-[200px_minmax(0,1fr)]">
                <div className="hidden sm:block"><SettingsNavigation activeSection={activeSection} mobileDetailOpen={mobileDetailOpen} sections={settingsSections} setActiveSection={setActiveSection} onMobileSelect={selectMobileSection} styles={styles} /></div>
                <section aria-label={selectedPolicy?.title || "Settings panel"} className={`${mobileSettingsNavOpen ? "hidden sm:block" : ""} min-w-0 rounded-xl border ${styles.secondaryBg} px-4 py-4 sm:p-6 ${styles.border}`}>
                    <header className={`mb-6 border-b pb-5 sm:mb-7 ${styles.border}`}>
                        <div className="flex items-start gap-3">
                            {mobileDetailOpen && <button type="button" onClick={() => { setActiveSection("profile"); setMobileDetailOpen(false); }} aria-label="Back to personal details" className={`mt-1 inline-flex shrink-0 items-center gap-1 py-1.5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 sm:hidden ${styles.blueText}`}><ArrowLeft className="h-4 w-4" aria-hidden="true" /><span>Back</span></button>}
                            <div>
                                <h2 id="settings-panel-title" tabIndex={-1} className="text-xl font-semibold tracking-tight sm:text-2xl">{selectedPolicy?.title || selectedItem?.label}</h2>
                                <p className={`mt-1.5 max-w-2xl text-sm leading-6 ${styles.secondaryText}`}>{selectedPolicy?.description || selectedItem?.description}</p>
                            </div>
                        </div>
                    </header>

                    {selectedPolicy ? (
                        <ol className="list-decimal space-y-5 pl-5">
                            {selectedPolicy.entries.map(({ title, paragraphs }) => (
                                <li key={title} className="pl-1">
                                    <h3 className="font-semibold">{title}</h3>
                                    {paragraphs.map((paragraph, index) => (
                                        <p key={index} className={`mt-2 text-sm leading-7 ${styles.secondaryText}`}>
                                            {paragraph}
                                        </p>
                                    ))}
                                </li>
                            ))}
                        </ol>
                    ) : (
                        <>
                            {activeSection === "notifications" && (
                                <SettingsNotificationsForm
                                    preferences={preferences}
                                    savedPreferences={savedPreferences}
                                    setPreferences={setPreferences}
                                    preferencesChanged={Boolean(preferencesChanged)}
                                    preferencesSaving={preferencesSaving}
                                    onSave={saveNotificationPreferences}
                                    styles={styles}
                                />
                            )}

                            {activeSection === "feedback" && (
                                <SettingsFeedbackForm
                                    form={feedbackForm}
                                    setForm={setFeedbackForm}
                                    isSubmitting={feedbackSubmitting}
                                    notice={feedbackNotice}
                                    onSubmit={submitFeedback}
                                    styles={styles}
                                />
                            )}

                            {activeSection === "account-settings" && (
                                <SettingsAccountPanel
                                    passwords={passwords}
                                    setPasswords={setPasswords}
                                    passwordError={passwordError}
                                    passwordBusy={passwordBusy}
                                    accountMessage={accountMessage}
                                    onChangePassword={changePassword}
                                    onForgotPassword={() => { setForgotOpen(true); setForgotStage("request"); setAccountMessage(""); }}
                                    onDeleteAccount={() => setDeleteDialogOpen(true)}
                                    styles={styles}
                                />
                            )}
                        </>
                    )}
                </section>
            </div>
            </>}

            <SettingsActionDialogs
                deleteDialogOpen={deleteDialogOpen}
                deletePassword={deletePassword}
                deleteConfirmation={deleteConfirmation}
                deletingAccount={deletingAccount}
                setDeletePassword={setDeletePassword}
                setDeleteConfirmation={setDeleteConfirmation}
                setDeleteDialogOpen={setDeleteDialogOpen}
                onDeleteAccount={deleteAccount}
                forgotOpen={forgotOpen}
                forgotStage={forgotStage}
                forgotCode={forgotCode}
                forgotPassword={forgotPassword}
                forgotBusy={forgotBusy}
                accountMessage={accountMessage}
                email={user?.email}
                setForgotOpen={setForgotOpen}
                setForgotStage={setForgotStage}
                setForgotCode={setForgotCode}
                setForgotPassword={setForgotPassword}
                onSubmitForgotPassword={submitForgotPassword}
                styles={styles}
            />
        </div>
    );
}
