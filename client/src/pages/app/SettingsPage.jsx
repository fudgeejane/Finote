import Styling from "../../components/theme/Styling";
import { countries, useSettings } from "../../features/settings/useSettings";
import { settingsSections } from "../../features/settings/settingsSections";
import SettingsAccountPanel from "../../components/utils/settings/SettingsAccountPanel";
import SettingsActionDialogs from "../../components/utils/settings/SettingsActionDialogs";
import SettingsDataPrivacy from "../../components/utils/settings/SettingsDataPrivacy";
import SettingsFeedbackForm from "../../components/utils/settings/SettingsFeedbackForm";
import SettingsLoadingBoundary from "../../components/utils/settings/SettingsLoadingBoundary";
import SettingsNavigation from "../../components/utils/settings/SettingsNavigation";
import SettingsNotificationsForm from "../../components/utils/settings/SettingsNotificationsForm";
import SettingsProfileForm from "../../components/utils/settings/SettingsProfileForm";

const addressFields = [
  ["houseBuildingNumber", "House / building number"],
  ["street", "Street"],
  ["barangay", "Barangay"],
  ["cityMunicipality", "City / municipality"],
  ["province", "Province"],
  ["postalCode", "Postal code"],
];

function SettingsPolicy({ policy }) {
  const theme = Styling();

  return (
    <div>
      {policy.lastUpdated && (
        <p className={`mb-6 text-xs ${theme.secondaryText}`}>
          Last updated {policy.lastUpdated}
        </p>
      )}
      <ol className="m-0 grid list-decimal gap-[22px] pl-[22px]">
        {policy.entries.map(({ title, paragraphs }) => (
          <li className="pl-1" key={title}>
            <h3 className={`mb-[7px] text-[15px] font-semibold ${theme.primaryText}`}>{title}</h3>
            {paragraphs.map((paragraph, index) => (
              <p className={`mt-1.5 text-sm leading-[1.7] ${theme.secondaryText}`} key={`${title}-${index}`}>
                {paragraph}
              </p>
            ))}
          </li>
        ))}
      </ol>
    </div>
  );
}

export default function SettingsPage() {
  const theme = Styling();
  const settings = useSettings(settingsSections);
  const {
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
    exportingData,
    feedbackForm,
    feedbackSubmitting,
    forgotBusy,
    forgotCode,
    forgotEmail,
    forgotEmailError,
    forgotOpen,
    forgotPassword,
    forgotPasswordConfirm,
    forgotStage,
    loginSessions,
    logoutAllBusy,
    logoutAllDialogOpen,
    logoutAllDevices,
    logoutDevice,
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
  } = settings;

  const selectedTitle = selectedPolicy?.title || selectedItem?.label;
  const selectedDescription =
    selectedPolicy?.description || selectedItem?.description;
  const updateAddressCountry = (country) => {
    setProfile((current) => ({
      ...current,
      address: { ...current.address, country },
    }));
  };

  const renderSection = () => {
    if (selectedPolicy) {
      return (
        <SettingsPolicy
          policy={selectedPolicy}
        />
      );
    }

    if (activeSection === "profile") {
      return (
        <SettingsProfileForm
          user={user}
          profile={profile}
          setProfile={setProfile}
          profileErrors={profileErrors}
          profileFeedback={profileFeedback}
          profileChanged={profileChanged}
          savingProfile={savingProfile}
          pictureBusy={pictureBusy}
          countries={countries}
          addressFields={addressFields}
          onUpdateAddressCountry={updateAddressCountry}
          onSave={saveProfile}
          onDiscard={discardProfileChanges}
          onUploadPicture={uploadProfilePicture}
          onRemovePicture={removeProfilePicture}
        />
      );
    }

    if (activeSection === "notifications") {
      return (
        <SettingsNotificationsForm
          preferences={preferences}
          isLoading={preferencesLoading}
          setPreferences={setPreferences}
          preferencesChanged={preferencesChanged}
          preferencesSaving={preferencesSaving}
          onSave={saveNotificationPreferences}
          onDiscard={() => setPreferences(savedPreferences || preferences)}
        />
      );
    }

    if (activeSection === "account-settings") {
      return (
        <SettingsAccountPanel
          email={user?.email || ""}
          currentUserId={user?.id}
          isAdmin={user?.role === "admin"}
          emailChangeBusy={emailChangeBusy}
          emailChangeError={emailChangeError}
          emailChangeForm={emailChangeForm}
          loginSessions={loginSessions}
          logoutDevice={logoutDevice}
          sessionActionBusy={sessionActionBusy}
          onRequestEmailChange={requestEmailChange}
          setEmailChangeForm={setEmailChangeForm}
          onOpenLogoutAll={() => setLogoutAllDialogOpen(true)}
          sessionActionBusy={sessionActionBusy}
          sessionsError={sessionsError}
          passwords={passwords}
          setPasswords={setPasswords}
          passwordError={passwordError}
          passwordBusy={passwordBusy}
          accountMessage={accountMessage}
          onChangePassword={changePassword}
          onForgotPassword={() => {
            setForgotOpen(true);
            setForgotStage("request");
            setForgotEmail("");
            setForgotEmailError("");
            setForgotCode("");
            setForgotPassword("");
            setForgotPasswordConfirm("");
            setAccountMessage("");
          }}
        />
      );
    }

    if (activeSection === "data-privacy") {
      return (
        <SettingsDataPrivacy
          exportStatus={exportStatus}
          exportingData={exportingData}
          onExportData={exportData}
          onDeleteAccount={() => setDeleteDialogOpen(true)}
          onViewTermsOfService={() => setActiveSection("terms-of-service")}
          onViewPrivacyPolicy={() => setActiveSection("privacy-policy")}
        />
      );
    }

    if (activeSection === "feedback") {
      return (
        <SettingsFeedbackForm
          form={feedbackForm}
          setForm={setFeedbackForm}
          isSubmitting={feedbackSubmitting}
          onSubmit={submitFeedback}
        />
      );
    }

    return null;
  };

  return (
    <SettingsLoadingBoundary
      styles={theme}
    >
      <>
        <main className="mx-auto w-full min-w-0 max-w-7xl text-[15px] leading-[1.5] [font-family:Figtree,sans-serif]">
          <header className="mb-[27px] max-lg:mb-[17px]">
            <h1 className={theme.pageHeaderText}>Settings</h1>
            <p className={theme.pageSubheadText}>
              Manage your profile, preferences, security, and privacy.
            </p>
          </header>

          <div className="grid min-w-0 grid-cols-1 items-start gap-3 min-[1025px]:grid-cols-[230px_minmax(0,1fr)] min-[1025px]:gap-5">
            <SettingsNavigation
              activeSection={activeSection}
              sections={settingsSections}
              setActiveSection={setActiveSection}
            />
            <section className={`min-w-0 rounded-2xl border p-[25px] max-lg:p-[17px] max-[390px]:p-3.5 ${theme.finniePanelBg} ${theme.finnieBorder}`} aria-label={selectedTitle || "Settings"}>
              <header className={`mb-[23px] border-b pb-[18px] max-lg:mb-[17px] max-lg:pb-3.5 ${theme.border}`}>
                <h2 className={`m-0 text-xl font-semibold tracking-[-0.015em] ${theme.primaryText}`}>{selectedTitle}</h2>
                {selectedDescription && (
                  <p className={`mt-[5px] mb-0 max-w-[660px] text-sm ${theme.secondaryText}`}>{selectedDescription}</p>
                )}
              </header>
              {renderSection()}
            </section>
          </div>
        </main>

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
          forgotEmail={forgotEmail}
          forgotEmailError={forgotEmailError}
          forgotCode={forgotCode}
          forgotPassword={forgotPassword}
          forgotPasswordConfirm={forgotPasswordConfirm}
          forgotBusy={forgotBusy}
          accountMessage={accountMessage}
          email={user?.email}
          setForgotOpen={setForgotOpen}
          setForgotStage={setForgotStage}
          setForgotEmail={setForgotEmail}
          setForgotEmailError={setForgotEmailError}
          setForgotCode={setForgotCode}
          setForgotPassword={setForgotPassword}
          setForgotPasswordConfirm={setForgotPasswordConfirm}
          onSubmitForgotPassword={submitForgotPassword}
          emailChangeDialogOpen={emailChangeDialogOpen}
          emailChangeCode={emailChangeCode}
          emailChangeBusy={emailChangeVerifyBusy}
          emailChangeError={emailChangeError}
          setEmailChangeCode={setEmailChangeCode}
          setEmailChangeDialogOpen={setEmailChangeDialogOpen}
          onSubmitEmailChange={verifyEmailChange}
          logoutAllDialogOpen={logoutAllDialogOpen}
          logoutAllBusy={logoutAllBusy}
          setLogoutAllDialogOpen={setLogoutAllDialogOpen}
          onLogoutAllDevices={logoutAllDevices}
        />
      </>
    </SettingsLoadingBoundary>
  );
}
