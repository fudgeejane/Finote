import { countries, useSettings } from "../../features/settings/useSettings";
import { ArrowLeft } from "lucide-react";
import Styling from "../../components/theme/Styling";
import SettingsNavigation from "../../components/utils/settings/SettingsNavigation";
import SettingsNotificationsForm from "../../components/utils/settings/SettingsNotificationsForm";
import { SettingsDesktop, SettingsMobile, SettingsMobileNavigation } from "../../components/utils/settings/SettingsResponsive";
import SettingsAccountPanel from "../../components/utils/settings/SettingsAccountPanel";
import SettingsActionDialogs from "../../components/utils/settings/SettingsActionDialogs";
import SettingsFeedbackForm from "../../components/utils/settings/SettingsFeedbackForm";

const settingsSections = [
    { title: "Profile & notifications", items: [
        { id: "profile", label: "Personal details", description: "Manage your profile information" },
        { id: "notifications", label: "Notifications", description: "Choose in-app and email alerts" },
    ] },
    { title: "Feedback", items: [
        { id: "feedback", label: "Feedback & Suggestions", description: "Share ideas or report an issue" },
    ] },
    { title: "Account", items: [
        { id: "account-settings", label: "Account settings", description: "Password and account actions" },
    ] },
    { title: "Support", items: [
        { id: "terms-of-service", label: "Terms of Service", description: "Review the terms for using Finote" },
        { id: "privacy-policy", label: "Privacy Policy", description: "Review how privacy is handled" },
    ] },
];

export default function SettingsPage() {
    const styles = Styling();
    const { accountMessage, activeSection, changePassword, deleteAccount, deleteConfirmation, deleteDialogOpen, deletePassword, deletingAccount, discardProfileChanges, feedbackForm, feedbackNotice, feedbackSubmitting, forgotBusy, forgotCode, forgotOpen, forgotPassword, forgotStage, mobileDetailOpen, mobileSettingsNavOpen, passwordBusy, passwordError, passwords, pictureBusy, preferences, preferencesChanged, preferencesSaving, profile, profileChanged, profileErrors, profileFeedback, removeProfilePicture, saveNotificationPreferences, saveProfile, savedPreferences, savingProfile, selectMobileSection, selectedItem, selectedPolicy, setAccountMessage, setActiveSection, setDeleteConfirmation, setDeleteDialogOpen, setDeletePassword, setFeedbackForm, setForgotCode, setForgotOpen, setForgotPassword, setForgotStage, setMobileDetailOpen, setMobileSettingsNavOpen, setPasswords, setPreferences, setProfile, submitFeedback, submitForgotPassword, uploadProfilePicture, user } = useSettings(settingsSections);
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

