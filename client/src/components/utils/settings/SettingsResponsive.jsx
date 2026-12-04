import { ChevronDown, ChevronRight, Upload } from "lucide-react";
import { AsYouType, getCountryCallingCode } from "libphonenumber-js";
import { useEffect, useMemo, useRef, useState } from "react";

const GENDER_OPTIONS = [
  ["male", "Male"],
  ["female", "Female"],
  ["prefer_not_to_say", "Prefer not to say"],
];

function AvatarBlock({ user, styles, size = "h-14 w-14" }) {
  const firstInitial = user?.firstName?.[0] || user?.email?.[0] || "U";
  const lastInitial = user?.lastName?.[0] || "";
  const initials = `${firstInitial}${lastInitial}`.toUpperCase();

  if (user?.profilePictureUrl) {
    return (
      <img
        src={user.profilePictureUrl}
        alt=""
        className={`${size} shrink-0 rounded-full object-cover`}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`${size} flex shrink-0 items-center justify-center rounded-full text-lg font-semibold ${styles.blueBg2} ${styles.blueText}`}
    >
      {initials}
    </span>
  );
}

function Field({
  id,
  label,
  value,
  onChange,
  styles,
  required = false,
  error,
  type = "text",
  readOnly = false,
  options,
}) {
  const control = options ? (
    <select
      id={id}
      value={value}
      onChange={onChange}
      className="w-full rounded-lg border border-[#E0E0E0] bg-[#FAFAFA] px-3 py-2.5 text-sm text-[#333333] placeholder:text-[#707070] focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-[#3A3A3A] dark:bg-[#292929] dark:text-[#E0E0E0] dark:placeholder:text-[#8A8A8A] dark:focus:border-blue-400 dark:focus:ring-blue-400/30"
    >
      <option value="">Select an option</option>
      {options.map(([key, name]) => (
        <option key={key} value={key}>
          {name}
        </option>
      ))}
    </select>
  ) : (
    <input
      id={id}
      type={type}
      value={value}
      onChange={onChange}
      required={required}
      readOnly={readOnly}
      max={type === "date" ? new Date().toISOString().slice(0, 10) : undefined}
      aria-invalid={Boolean(error)}
      aria-describedby={error ? `${id}-error` : undefined}
      className={`w-full rounded-lg border border-[#E0E0E0] bg-[#FAFAFA] px-3 py-2.5 text-sm text-[#333333] placeholder:text-[#707070] focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-[#3A3A3A] dark:bg-[#292929] dark:text-[#E0E0E0] dark:placeholder:text-[#8A8A8A] dark:focus:border-blue-400 dark:focus:ring-blue-400/30 ${readOnly ? "opacity-70" : ""}`}
    />
  );

  return (
    <div className="min-w-0">
      <label
        htmlFor={id}
        className={`mb-1.5 block text-sm font-medium ${styles.primaryText}`}
      >
        {label}
        {required && " *"}
      </label>
      {control}
      {error && (
        <span
          id={`${id}-error`}
          role="alert"
          className={`mt-1 block text-xs ${styles.profileErrorText}`}
        >
          {error}
        </span>
      )}
    </div>
  );
}

function PhoneField({
  profile,
  setProfile,
  countries,
  styles,
  prefix,
  errors = {},
}) {
  const phoneFieldId = `${prefix}-phone`;
  const phoneErrorId = `${prefix}-phone-error`;

  const handleCountryChange = (event) => {
    const phoneCountry = event.target.value;
    setProfile((current) => ({
      ...current,
      phoneCountry,
      phoneInput: new AsYouType(phoneCountry).input(current.phoneInput),
    }));
  };

  const handlePhoneChange = (event) => {
    setProfile((current) => ({
      ...current,
      phoneInput: new AsYouType(current.phoneCountry).input(event.target.value),
    }));
  };

  return (
    <div className="min-w-0">
      <label
        htmlFor={phoneFieldId}
        className={`mb-1.5 block text-sm font-medium ${styles.primaryText}`}
      >
        Mobile number (optional)
      </label>
      <div className="grid grid-cols-[minmax(7rem,.85fr)_1.2fr] gap-2">
        <select
          aria-label="Country calling code"
          value={profile.phoneCountry}
          onChange={handleCountryChange}
          className="min-w-0 w-full rounded-lg border border-[#E0E0E0] bg-[#FAFAFA] px-3 py-2.5 text-sm text-[#333333] placeholder:text-[#707070] focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-[#3A3A3A] dark:bg-[#292929] dark:text-[#E0E0E0] dark:placeholder:text-[#8A8A8A] dark:focus:border-blue-400 dark:focus:ring-blue-400/30"
        >
          {countries.map(({ code }) => (
            <option key={code} value={code}>
              {code} +{getCountryCallingCode(code)}
            </option>
          ))}
        </select>
        <input
          id={phoneFieldId}
          type="tel"
          inputMode="tel"
          value={profile.phoneInput}
          onChange={handlePhoneChange}
          aria-invalid={Boolean(errors.phoneInput)}
          aria-describedby={errors.phoneInput ? phoneErrorId : undefined}
          className="min-w-0 w-full rounded-lg border border-[#E0E0E0] bg-[#FAFAFA] px-3 py-2.5 text-sm text-[#333333] placeholder:text-[#707070] focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-[#3A3A3A] dark:bg-[#292929] dark:text-[#E0E0E0] dark:placeholder:text-[#8A8A8A] dark:focus:border-blue-400 dark:focus:ring-blue-400/30"
        />
      </div>
      {errors.phoneInput && (
        <p
          id={phoneErrorId}
          role="alert"
          className={`mt-1 text-xs ${styles.profileErrorText}`}
        >
          {errors.phoneInput}
        </p>
      )}
    </div>
  );
}

function ProfileHeaderDropdown({
  user,
  styles,
  pictureBusy,
  onUploadPicture,
  onRemovePicture,
  centered = false,
}) {
  const [open, setOpen] = useState(false);
  const [cropFile, setCropFile] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [cropError, setCropError] = useState("");
  const fileInputRef = useRef(null);
  const previewUrl = useMemo(
    () => (cropFile ? URL.createObjectURL(cropFile) : ""),
    [cropFile],
  );

  const name =
    [user?.firstName, user?.middleName, user?.lastName]
      .filter(Boolean)
      .join(" ") ||
    user?.email ||
    "Your profile";

  useEffect(() => {
    if (!previewUrl) return undefined;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const choosePhoto = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (file) {
      setCropError("");
      setZoom(1);
      setCropFile(file);
    }
  };

  const uploadCroppedPhoto = () => {
    if (!previewUrl || !cropFile) return;

    const image = new Image();
    image.onload = () => {
      const side = Math.min(image.naturalWidth, image.naturalHeight) / zoom;
      const x = (image.naturalWidth - side) / 2;
      const y = (image.naturalHeight - side) / 2;
      const canvas = document.createElement("canvas");
      canvas.width = 512;
      canvas.height = 512;

      const context = canvas.getContext("2d");
      if (!context) {
        setCropError("Could not prepare this image. Try another photo.");
        return;
      }

      context.drawImage(
        image,
        x,
        y,
        side,
        side,
        0,
        0,
        canvas.width,
        canvas.height,
      );
      canvas.toBlob((blob) => {
        if (!blob) {
          setCropError("Could not prepare this image. Try another photo.");
          return;
        }

        const fileName = cropFile.name.replace(/\.[^.]+$/, "");
        const file = new File([blob], `${fileName}-cropped.png`, {
          type: "image/png",
        });
        onUploadPicture({ target: { files: [file], value: "" } });
        setCropFile(null);
      }, "image/png");
    };
    image.onerror = () => {
      setCropError("Could not open this image. Try another photo.");
    };
    image.src = previewUrl;
  };

  const closeCropDialog = () => setCropFile(null);

  return (
    <div
      className={`relative flex ${centered ? "flex-col items-center text-center" : "items-center"} gap-4`}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={choosePhoto}
        disabled={pictureBusy}
        className="sr-only"
      />

      <span className="relative block shrink-0">
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-label={`Profile photo options for ${name}`}
          aria-expanded={open}
          aria-haspopup="menu"
          className={`block rounded-full ${styles.studyFocusRing}`}
        >
          <AvatarBlock
            user={user}
            styles={styles}
            size={centered ? "h-20 w-20" : "h-14 w-14"}
          />
          <span
            aria-hidden="true"
            className={`absolute -bottom-0.5 -right-0.5 grid h-5 w-5 place-items-center rounded-full border shadow-sm ${styles.border} ${styles.secondaryBg}`}
          >
            <ChevronDown
              className={`h-3 w-3 transition-transform ${styles.secondaryText} ${open ? "rotate-180" : ""}`}
            />
          </span>
        </button>
      </span>

      <div className={`${centered ? "text-center" : "text-left"} min-w-0`}>
        <h2 className="truncate font-semibold">{name}</h2>
        <p className={`mt-1 truncate text-sm ${styles.secondaryText}`}>
          {user?.email}
        </p>
      </div>

      {open && (
        <div
          role="menu"
          aria-label="Profile photo actions"
          className={`absolute z-20 w-52 rounded-xl border p-1 text-left shadow-lg ${centered ? "left-1/2 top-20 -translate-x-1/2" : "left-0 top-full mt-1"} ${styles.border} ${styles.secondaryBg}`}
        >
          <p className={`px-3 py-2 text-xs ${styles.secondaryText}`}>
            JPEG, PNG, or WebP; up to 5 MB.
          </p>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              fileInputRef.current?.click();
            }}
            disabled={pictureBusy}
            className={`flex min-h-11 w-full items-center gap-2 rounded-lg px-3 text-sm font-medium ${styles.primaryText} ${styles.secondaryBgHover} disabled:opacity-50`}
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            {pictureBusy ? "Updating…" : "Change photo"}
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onRemovePicture();
            }}
            disabled={pictureBusy || !user?.profilePictureUrl}
            className={`flex min-h-11 w-full items-center rounded-lg px-3 text-sm font-medium ${styles.redText} ${styles.secondaryBgHover} disabled:opacity-50`}
          >
            Remove
          </button>
        </div>
      )}

      {cropFile && (
        <div
          className="modal-overlay"
          role="presentation"
          onMouseDown={(event) =>
            event.target === event.currentTarget && closeCropDialog()
          }
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="profile-photo-crop-title"
            className={`w-full max-w-sm rounded-xl border p-5 ${styles.border} ${styles.secondaryBg} ${styles.shadow}`}
          >
            <h2 id="profile-photo-crop-title" className="text-lg font-semibold">
              Crop profile photo
            </h2>
            <p className={`mt-1 text-sm ${styles.secondaryText}`}>
              Adjust the square preview before uploading.
            </p>
            {previewUrl && (
              <div
                className={`mx-auto mt-4 aspect-square w-64 overflow-hidden rounded-xl border ${styles.border}`}
              >
                <img
                  src={previewUrl}
                  alt="Square crop preview"
                  className="h-full w-full object-cover"
                  style={{ transform: `scale(${zoom})` }}
                />
              </div>
            )}

            <label
              htmlFor="profile-photo-zoom"
              className={`mt-4 block text-sm ${styles.primaryText}`}
            >
              Zoom
            </label>
            <input
              id="profile-photo-zoom"
              type="range"
              min="1"
              max="3"
              step="0.05"
              value={zoom}
              onChange={(event) => setZoom(Number(event.target.value))}
              className={`mt-2 w-full ${styles.studyAccent}`}
            />
            {cropError && (
              <p
                role="alert"
                className={`mt-2 text-sm ${styles.profileErrorText}`}
              >
                {cropError}
              </p>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={closeCropDialog}
                className={`min-h-11 rounded-lg px-4 text-sm ${styles.profileGhostButton}`}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={uploadCroppedPhoto}
                className={`min-h-11 rounded-lg px-4 text-sm font-semibold ${styles.buttonBlue}`}
              >
                Upload photo
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

function ContactFields({
  user,
  profile,
  setProfile,
  countries,
  styles,
  prefix,
  errors,
}) {
  return (
    <section className={`border-t pt-7 ${styles.border}`}>
      <h2 className="text-lg font-semibold">Contact</h2>
      <p className={`mt-1 text-sm ${styles.secondaryText}`}>
        Your sign-in email is shown here. Phone is optional.
      </p>
      <div className="mt-5 grid gap-2 sm:grid-cols-2">
        <Field
          id={`${prefix}-email`}
          label="Email address"
          value={user?.email || ""}
          readOnly
          styles={styles}
        />
        <PhoneField
          profile={profile}
          setProfile={setProfile}
          countries={countries}
          styles={styles}
          prefix={prefix}
          errors={errors}
        />
      </div>
      <p className={`mt-1 text-xs ${styles.secondaryText}`}>
        Email cannot be changed here.
      </p>
    </section>
  );
}

export function SettingsDesktop({
  user,
  profile,
  setProfile,
  countries,
  errors,
  styles,
  pictureBusy,
  onUploadPicture,
  onRemovePicture,
  onSave,
  onDiscard,
  saving,
  changed,
  feedback,
}) {
  const update = (key) => (event) =>
    setProfile((current) => ({ ...current, [key]: event.target.value }));

  return (
    <div className="hidden lg:block">
      <section
        className={`rounded-xl border p-6 lg:p-8 ${styles.border} ${styles.secondaryBg}`}
      >
        <header className={`mb-8 space-y-5 border-b pb-7 ${styles.border}`}>
          <div>
            <h2 className="text-lg font-semibold">Personal details</h2>
            <p className={`mt-1 text-sm ${styles.secondaryText}`}>
              Manage your profile information.
            </p>
          </div>
          <ProfileHeaderDropdown
            user={user}
            styles={styles}
            pictureBusy={pictureBusy}
            onUploadPicture={onUploadPicture}
            onRemovePicture={onRemovePicture}
          />
        </header>

        <form onSubmit={onSave} className="space-y-8">
          <section>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              <Field
                id="desktop-first-name"
                label="First name"
                value={profile.firstName}
                onChange={update("firstName")}
                required
                error={errors.firstName}
                styles={styles}
              />
              <Field
                id="desktop-middle-name"
                label="Middle name"
                value={profile.middleName}
                onChange={update("middleName")}
                styles={styles}
              />
              <Field
                id="desktop-last-name"
                label="Last name"
                value={profile.lastName}
                onChange={update("lastName")}
                required
                error={errors.lastName}
                styles={styles}
              />
              <Field
                id="desktop-birth-date"
                label="Date of birth"
                value={profile.dateOfBirth}
                onChange={update("dateOfBirth")}
                type="date"
                styles={styles}
              />
              <Field
                id="desktop-gender"
                label="Gender"
                value={profile.gender}
                onChange={update("gender")}
                options={GENDER_OPTIONS}
                styles={styles}
              />
            </div>
          </section>

          <ContactFields
            user={user}
            profile={profile}
            setProfile={setProfile}
            countries={countries}
            styles={styles}
            prefix="desktop"
            errors={errors}
          />

          <div className="flex items-center justify-end gap-4">
            <span
              role="status"
              className={`mr-auto text-sm ${styles.secondaryText}`}
            >
              {feedback || (changed ? "Unsaved changes" : "All changes saved")}
            </span>
            <button
              type="button"
              onClick={onDiscard}
              disabled={saving || !changed}
              className={`min-h-11 rounded-lg px-4 text-sm font-medium ${styles.profileGhostButton}`}
            >
              Discard
            </button>
            <button
              type="submit"
              disabled={saving || !changed}
              className={`min-h-11 rounded-lg px-5 text-sm font-semibold ${styles.buttonBlue}`}
            >
              {saving ? "Saving…" : "Save changes"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export function SettingsMobile({
  user,
  profile,
  setProfile,
  countries,
  errors,
  styles,
  pictureBusy,
  onUploadPicture,
  onRemovePicture,
  onSave,
  onDiscard,
  saving,
  changed,
  onBack,
  feedback,
}) {
  const update = (key) => (event) =>
    setProfile((current) => ({ ...current, [key]: event.target.value }));

  const row = (label, control, id) => (
    <div
      className={`grid grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-2 px-4 py-1 ${styles.border}`}
    >
      <label htmlFor={id} className={`text-sm ${styles.secondaryText}`}>
        {label}
      </label>
      <div className="min-w-0 text-right">{control}</div>
    </div>
  );

  const textField = (key, label, required = false) =>
    row(
      `${label}${required ? " *" : ""}`,
      <input
        id={`mobile-${key}`}
        value={profile[key]}
        onChange={update(key)}
        required={required}
        aria-invalid={Boolean(errors[key])}
        aria-describedby={errors[key] ? `mobile-${key}-error` : undefined}
        className="w-full rounded-lg border border-[#E0E0E0] bg-[#FAFAFA] px-3 py-2.5 text-right text-sm text-[#333333] placeholder:text-[#707070] focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-[#3A3A3A] dark:bg-[#292929] dark:text-[#E0E0E0] dark:placeholder:text-[#8A8A8A] dark:focus:border-blue-400 dark:focus:ring-blue-400/30"
      />,
      `mobile-${key}`,
    );

  return (
    <div className="lg:hidden">
      <div
        className={`sticky top-16 z-20 -mx-3 flex h-12 items-center justify-between border-b px-4 ${styles.primaryBg} ${styles.border}`}
      >
        <button
          type="button"
          aria-label="Back to settings"
          onClick={onBack}
          className={`flex h-11 w-11 items-center text-2xl ${styles.studyFocusRing}`}
        >
          ‹
        </button>
        <h1 className="font-semibold">Personal details</h1>
        <span className="w-11" />
      </div>

      <form onSubmit={onSave} className="space-y-4 pb-24 pt-5">
        <ProfileHeaderDropdown
          user={user}
          styles={styles}
          pictureBusy={pictureBusy}
          onUploadPicture={onUploadPicture}
          onRemovePicture={onRemovePicture}
          centered
        />

        <section
          className={`overflow-hidden rounded-xl border ${styles.border} ${styles.secondaryBg}`}
        >
          <h2 className={`px-4 pb-1 pt-3 text-xs ${styles.secondaryText}`}>
            Profile
          </h2>
          {textField("firstName", "First name", true)}
          {textField("middleName", "Middle name")}
          {textField("lastName", "Last name", true)}
          {row(
            "Date of birth",
            <input
              id="mobile-dateOfBirth"
              type="date"
              value={profile.dateOfBirth}
              max={new Date().toISOString().slice(0, 10)}
              onChange={update("dateOfBirth")}
              className="w-full rounded-lg border border-[#E0E0E0] bg-[#FAFAFA] px-3 py-2.5 text-right text-sm text-[#333333] placeholder:text-[#707070] focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-[#3A3A3A] dark:bg-[#292929] dark:text-[#E0E0E0] dark:placeholder:text-[#8A8A8A] dark:focus:border-blue-400 dark:focus:ring-blue-400/30"
            />,
            "mobile-dateOfBirth",
          )}
          {row(
            "Gender",
            <select
              id="mobile-gender"
              value={profile.gender}
              onChange={update("gender")}
              className="w-full rounded-lg border border-[#E0E0E0] bg-[#FAFAFA] px-3 py-2.5 text-right text-sm text-[#333333] placeholder:text-[#707070] focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-[#3A3A3A] dark:bg-[#292929] dark:text-[#E0E0E0] dark:placeholder:text-[#8A8A8A] dark:focus:border-blue-400 dark:focus:ring-blue-400/30"
            >
              <option value="">Select</option>
              {GENDER_OPTIONS.map(([key, name]) => (
                <option key={key} value={key}>
                  {name}
                </option>
              ))}
            </select>,
            "mobile-gender",
          )}
        </section>

        <section
          className={`overflow-hidden rounded-xl border ${styles.border} ${styles.secondaryBg}`}
        >
          <h2 className={`px-4 pb-1 pt-3 text-xs ${styles.secondaryText}`}>
            Contact
          </h2>
          <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-2 px-4 py-3">
            <span className={`text-sm ${styles.secondaryText}`}>Email</span>
            <span
              className={`block truncate text-right text-sm ${styles.secondaryText}`}
            >
              {user?.email}
            </span>
          </div>
          <div className={`px-4 py-3 ${styles.border}`}>
            <PhoneField
              profile={profile}
              setProfile={setProfile}
              countries={countries}
              styles={styles}
              prefix="mobile"
              errors={errors}
            />
          </div>
        </section>

        <p className={`-mt-2 px-1 text-xs ${styles.secondaryText}`}>
          Email cannot be changed here.
        </p>

        {errors.firstName && (
          <p
            id="mobile-firstName-error"
            role="alert"
            className={`px-1 text-xs ${styles.profileErrorText}`}
          >
            {errors.firstName}
          </p>
        )}
        {errors.lastName && (
          <p
            id="mobile-lastName-error"
            role="alert"
            className={`px-1 text-xs ${styles.profileErrorText}`}
          >
            {errors.lastName}
          </p>
        )}
        {feedback && (
          <p role="status" className={`px-1 text-xs ${styles.secondaryText}`}>
            {feedback}
          </p>
        )}

        <div
          className={`fixed inset-x-0 bottom-0 z-30 flex gap-2 border-t p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] ${styles.primaryBg} ${styles.border}`}
        >
          <button
            type="button"
            onClick={onDiscard}
            disabled={saving || !changed}
            className={`min-h-12 flex-1 rounded-lg text-sm font-medium ${styles.profileGhostButton}`}
          >
            Discard
          </button>
          <button
            type="submit"
            disabled={saving || !changed}
            className={`min-h-12 flex-[2] rounded-lg text-sm font-semibold ${styles.buttonBlue}`}
          >
            {saving ? "Saving…" : "Save changes"}
          </button>
        </div>
      </form>
    </div>
  );
}

export function SettingsMobileNavigation({
  sections,
  activeSection,
  onSelect,
  styles,
}) {
  return (
    <div className="pt-5 lg:hidden">
      <h1 className="font-serif text-2xl font-semibold tracking-tight">
        Settings
      </h1>
      <p className={`mt-1 text-sm ${styles.secondaryText}`}>
        Manage your profile, notifications, and account.
      </p>
      <nav
        aria-label="Settings sections"
        className={`mt-6 overflow-hidden rounded-xl border p-2 ${styles.border} ${styles.secondaryBg}`}
      >
        {sections.map((section, sectionIndex) => (
          <div
            key={section.title}
            className={
              sectionIndex > 0 ? `mt-2 border-t pt-2 ${styles.border}` : ""
            }
          >
            <h2
              className={`px-3 py-2 text-[0.68rem] font-semibold uppercase tracking-[0.12em] ${styles.tertiaryText}`}
            >
              {section.title}
            </h2>
            {section.items.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                onClick={() => onSelect(id)}
                aria-current={activeSection === id ? "page" : undefined}
                className={`flex min-h-12 w-full items-center justify-between rounded-lg px-3 text-left text-sm font-medium ${activeSection === id ? `${styles.blueText} ${styles.blueBg2}` : `${styles.primaryText} ${styles.secondaryBgHover}`} ${styles.studyFocusRing}`}
              >
                <span>{label}</span>
                <ChevronRight
                  className={`h-4 w-4 ${styles.secondaryText}`}
                  aria-hidden="true"
                />
              </button>
            ))}
          </div>
        ))}
      </nav>
    </div>
  );
}
