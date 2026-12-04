import { useEffect, useMemo, useRef, useState } from "react";
import { AsYouType, getCountryCallingCode } from "libphonenumber-js";
import Styling from "../../theme/Styling";

const acceptedPictureTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

function Field({
  id,
  label,
  value,
  onChange,
  type = "text",
  required = false,
  error,
  children,
  disabled = false,
}) {
  const theme = Styling();
  return (
    <div className={`grid min-w-0 gap-1.5 text-[13px] font-semibold ${theme.primaryText}`}>
      <label htmlFor={id}>{label}</label>
      {children || (
        <input
          id={id}
          type={type}
          value={value}
          onChange={onChange}
          required={required}
          disabled={disabled}
          className={`block min-h-[42px] w-full min-w-0 rounded-[10px] px-[11px] py-[9px] text-sm font-normal leading-[1.4] focus:outline-none disabled:cursor-not-allowed disabled:opacity-[0.62] read-only:cursor-not-allowed read-only:opacity-[0.62] ${theme.input} ${theme.profileFocus} ${theme.profileDisabled} ${theme.studyFocusRing}`}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
        />
      )}
      {error && (
        <span className={`m-0 text-[13px] ${theme.profileErrorText}`} id={`${id}-error`} role="alert">
          {error}
        </span>
      )}
    </div>
  );
}

export default function SettingsProfileForm({
  user,
  profile,
  setProfile,
  profileErrors,
  profileFeedback,
  profileChanged,
  savingProfile,
  pictureBusy,
  countries,
  addressFields,
  onUpdateAddressCountry,
  onSave,
  onDiscard,
  onUploadPicture,
  onRemovePicture,
}) {
  const theme = Styling();
  const inputClass = `block min-h-[42px] w-full min-w-0 rounded-[10px] px-[11px] py-[9px] text-sm font-normal leading-[1.4] focus:outline-none disabled:cursor-not-allowed disabled:opacity-[0.62] read-only:cursor-not-allowed read-only:opacity-[0.62] ${theme.input} ${theme.profileFocus} ${theme.profileDisabled} ${theme.studyFocusRing}`;
  const errorClass = `m-0 text-[13px] ${theme.profileErrorText}`;
  const profileSectionClass = `mt-6 border-t pt-5 first:mt-0 first:border-0 first:pt-0 ${theme.border}`;
  const fieldClass = `grid min-w-0 gap-1.5 text-[13px] font-semibold ${theme.primaryText}`;
  const sectionTitleClass = `m-0 text-base font-semibold ${theme.primaryText}`;
  const pictureInputRef = useRef(null);
  const [cropFile, setCropFile] = useState(null);
  const [cropZoom, setCropZoom] = useState(1);
  const [cropError, setCropError] = useState("");
  const [preparingCrop, setPreparingCrop] = useState(false);
  const cropPreviewUrl = useMemo(
    () => (cropFile ? URL.createObjectURL(cropFile) : ""),
    [cropFile],
  );
  const update = (key, value) =>
    setProfile((current) => ({ ...current, [key]: value }));

  useEffect(() => {
    if (!cropPreviewUrl) return undefined;
    return () => URL.revokeObjectURL(cropPreviewUrl);
  }, [cropPreviewUrl]);

  const choosePhoto = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    setCropError("");

    if (!file) return;
    if (!acceptedPictureTypes.has(file.type) || file.size > 5 * 1024 * 1024) {
      setCropError("Choose a JPEG, PNG, or WebP image up to 5 MB.");
      return;
    }

    setCropZoom(1);
    setCropFile(file);
  };

  const uploadCroppedPhoto = () => {
    if (!cropPreviewUrl || !cropFile || preparingCrop) return;

    setPreparingCrop(true);
    const image = new Image();
    image.onload = () => {
      const side = Math.min(image.naturalWidth, image.naturalHeight) / cropZoom;
      const x = (image.naturalWidth - side) / 2;
      const y = (image.naturalHeight - side) / 2;
      const canvas = document.createElement("canvas");
      canvas.width = 512;
      canvas.height = 512;

      const context = canvas.getContext("2d");
      if (!context) {
        setCropError("Could not prepare this image. Try another photo.");
        setPreparingCrop(false);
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
          setPreparingCrop(false);
          return;
        }

        const fileName = cropFile.name.replace(/\.[^.]+$/, "");
        const croppedFile = new File([blob], `${fileName}-cropped.png`, {
          type: "image/png",
        });
        setCropFile(null);
        setPreparingCrop(false);
        window.setTimeout(() => {
          onUploadPicture({ target: { files: [croppedFile], value: "" } });
        }, 0);
      }, "image/png");
    };
    image.onerror = () => {
      setCropError("Could not open this image. Try another photo.");
      setPreparingCrop(false);
    };
    image.src = cropPreviewUrl;
  };

  return (
    <form className="grid gap-[17px]" onSubmit={onSave}>
      <section className={profileSectionClass} aria-label="Profile photo">
        <div className="flex min-w-0 items-center gap-[17px] max-[520px]:items-start max-[520px]:gap-3 max-[390px]:gap-2.5">
          {user?.profilePictureUrl ? (
            <img className={`grid size-[76px] shrink-0 place-items-center rounded-full object-cover text-[23px] font-bold max-[390px]:size-16 ${theme.profileAvatarBg} ${theme.blueText}`} src={user.profilePictureUrl} alt="" />
          ) : (
            <span className={`grid size-[76px] shrink-0 place-items-center rounded-full object-cover text-[23px] font-bold max-[390px]:size-16 ${theme.profileAvatarBg} ${theme.blueText}`} aria-hidden="true">
              {(user?.firstName?.[0] || user?.email?.[0] || "U").toUpperCase()}
              {(user?.lastName?.[0] || "").toUpperCase()}
            </span>
          )}
          <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-3 max-[520px]:items-start">
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <strong className={`overflow-hidden text-ellipsis whitespace-nowrap text-base font-semibold ${theme.primaryText}`}>
                {[user?.firstName, user?.lastName].filter(Boolean).join(" ") ||
                  user?.email ||
                  "Your profile"}
              </strong>
              <span className={`text-[13px] ${theme.secondaryText}`}>{user?.email}</span>
            </div>
            <div className="max-[520px]:w-full">
              <input
                ref={pictureInputRef}
                className="sr-only"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={choosePhoto}
                disabled={pictureBusy}
                aria-label="Choose a profile photo"
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  className={`rounded-lg px-3 py-2 text-xs font-medium ${theme.buttonFrost}`}
                  type="button"
                  onClick={() => pictureInputRef.current?.click()}
                  disabled={pictureBusy}
                >
                  {pictureBusy ? "Updating photo…" : "Change photo"}
                </button>
                {user?.profilePictureUrl && (
                  <button
                    className={`rounded-lg px-3 py-2 text-xs font-medium ${theme.buttonDanger}`}
                    type="button"
                    onClick={onRemovePicture}
                    disabled={pictureBusy}
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className={profileSectionClass} aria-labelledby="st-name-heading">
        <div className="mb-[17px]">
          <h3 className={sectionTitleClass} id="st-name-heading">Personal Information</h3>
        </div>
        <div className="grid grid-cols-3 gap-4 max-lg:grid-cols-1">
          <Field
            id="settings-first-name"
            label="First name"
            value={profile.firstName}
            onChange={(event) => update("firstName", event.target.value)}
            required
            error={profileErrors.firstName || (!profile.firstName.trim() ? "First name is required." : "")}
          />
          <Field
            id="settings-middle-name"
            label="Middle name (optional)"
            value={profile.middleName}
            onChange={(event) => update("middleName", event.target.value)}
            error={profileErrors.middleName}
          />
          <Field
            id="settings-last-name"
            label="Last name"
            value={profile.lastName}
            onChange={(event) => update("lastName", event.target.value)}
            required
            error={profileErrors.lastName || (!profile.lastName.trim() ? "Last name is required." : "")}
          />
          <Field
            id="settings-date-of-birth"
            label="Date of birth (optional)"
            type="date"
            value={profile.dateOfBirth}
            onChange={(event) => update("dateOfBirth", event.target.value)}
          />
          <Field id="settings-gender" label="Gender (optional)">
            <select
              id="settings-gender"
              className={inputClass}
              value={profile.gender}
              onChange={(event) => update("gender", event.target.value)}
            >
              <option value="prefer_not_to_say">Prefer not to say</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
            </select>
          </Field>
        </div>
      </section>

      <section className={profileSectionClass} aria-labelledby="st-contact-heading">
        <div className="mb-[17px]">
          <h3 className={sectionTitleClass} id="st-contact-heading">Contact</h3>
        </div>
        <div className="grid grid-cols-2 gap-4 max-lg:grid-cols-1">
          <Field
            id="settings-contact-email"
            label="Email"
            type="email"
            value={user?.email || ""}
            disabled
          />
          <div className={fieldClass}>
            <label htmlFor="settings-mobile-number">Mobile number (optional)</label>
            <div className="grid grid-cols-[minmax(125px,0.9fr)_minmax(0,1.2fr)] gap-2">
              <select
                id="settings-phone-country"
                aria-label="Phone country code"
                className={inputClass}
                value={profile.phoneCountry}
                onChange={(event) => {
                  const phoneCountry = event.target.value;
                  setProfile((current) => ({
                    ...current,
                    phoneCountry,
                    phoneInput: new AsYouType(phoneCountry).input(
                      current.phoneInput,
                    ),
                  }));
                }}
              >
                {countries.map(({ code, name }) => (
                  <option key={code} value={code}>
                    {name} (+{getCountryCallingCode(code)})
                  </option>
                ))}
              </select>
              <input
                id="settings-mobile-number"
                type="tel"
                inputMode="tel"
                className={inputClass}
                value={profile.phoneInput}
                onChange={(event) =>
                  update(
                    "phoneInput",
                    new AsYouType(profile.phoneCountry).input(event.target.value),
                  )
                }
                aria-invalid={Boolean(profileErrors.phoneInput)}
                aria-describedby={
                  profileErrors.phoneInput ? "settings-phone-error" : undefined
                }
              />
            </div>
            {profileErrors.phoneInput && (
              <span className={errorClass} id="settings-phone-error" role="alert">
                {profileErrors.phoneInput}
              </span>
            )}
          </div>
        </div>
      </section>

      <section className={profileSectionClass} aria-labelledby="st-address-heading">
        <div className="mb-[17px]">
          <h3 className={sectionTitleClass} id="st-address-heading">Address</h3>
        </div>
        {profileErrors.address && (
          <p className={errorClass} role="alert">{profileErrors.address}</p>
        )}
        <div className="grid grid-cols-3 gap-4 max-lg:grid-cols-1">
          <Field id="settings-country" label="Country">
            <select
              id="settings-country"
              className={`text-sm font-semibold rounded-lg px-4 py-2 cursor-pointer ${inputClass}`}
              value={profile.address.country}
              onChange={(event) => onUpdateAddressCountry(event.target.value)}
            >
              <option value="">Select a country</option>
              {countries.map(({ code, name }) => (
                <option key={code} value={name}>{name}</option>
              ))}
            </select>
          </Field>
          {addressFields.map(([key, label]) => (
            <Field
              key={key}
              id={`settings-address-${key}`}
              label={label}
              value={profile.address[key]}
              onChange={(event) =>
                setProfile((current) => ({
                  ...current,
                  address: { ...current.address, [key]: event.target.value },
                }))
              }
            />
          ))}
        </div>
      </section>

      {profileFeedback && (
        <p className={errorClass} role="alert">{profileFeedback}</p>
      )}
      <div className={`mt-4 flex items-center justify-end gap-2 border-t pt-4 ${theme.border}`}>
        <button
          type="button"
          className={`rounded-lg px-4 py-2 text-sm font-medium ${theme.buttonFrost}`}
          onClick={onDiscard}
          disabled={!profileChanged || savingProfile}
        >
          Discard
        </button>
        <button
          type="submit"
          className={`text-sm font-medium rounded-lg px-4 py-2 ${theme.buttonPrimary}`}
          disabled={!profileChanged || savingProfile}
        >
          {savingProfile ? "Saving…" : "Save changes"}
        </button>
      </div>

      {cropFile && (
        <div
          className="fixed inset-0 z-[10000] grid place-items-center overflow-y-auto bg-black/70 p-5 backdrop-blur-[5px] max-[760px]:items-end max-[760px]:p-2.5"
          style={theme.studyOverlayStyle}
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !preparingCrop) {
              setCropFile(null);
              setCropError("");
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="settings-profile-photo-crop-title"
            onKeyDown={(event) => {
              if (event.key === "Escape" && !preparingCrop) {
                setCropFile(null);
                setCropError("");
              }
            }}
            className={`max-h-[min(90vh,760px)] w-full max-w-[460px] overflow-y-auto rounded-2xl border p-6 shadow-2xl max-[760px]:max-h-[92vh] max-[760px]:w-full max-[760px]:rounded-t-2xl max-[760px]:rounded-b-xl max-[760px]:p-5 ${theme.modalBg} ${theme.primaryText}`}
          >
            <h2
              id="settings-profile-photo-crop-title"
              className={`m-0 text-[19px] font-semibold ${theme.primaryText}`}
            >
              Crop profile photo
            </h2>
            <p className={`mt-[9px] mb-0 text-sm leading-[1.6] ${theme.secondaryText}`}>
              Adjust the circular 1:1 crop before uploading.
            </p>
            <div className="mx-auto mt-4 aspect-square w-64 max-w-full overflow-hidden rounded-full">
              <img
                src={cropPreviewUrl}
                alt="Circular profile photo crop preview"
                className="h-full w-full object-cover"
                style={{ transform: `scale(${cropZoom})` }}
              />
            </div>
            <label
              htmlFor="settings-profile-photo-zoom"
              className={`mt-4 grid gap-1.5 text-[13px] font-semibold ${theme.primaryText}`}
            >
              Zoom
            </label>
            <input
              id="settings-profile-photo-zoom"
              type="range"
              min="1"
              max="3"
              step="0.05"
              value={cropZoom}
              onChange={(event) => setCropZoom(Number(event.target.value))}
              disabled={preparingCrop}
              className="mt-2 w-full"
            />
            {cropError && (
              <p className={`${errorClass} mt-2`} role="alert">{cropError}</p>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                className={`inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-[10px] px-3.5 py-2 text-sm font-semibold leading-[1.2] transition-colors disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none ${theme.studyFocusRing} ${theme.buttonFrost}`}
                onClick={() => {
                  setCropFile(null);
                  setCropError("");
                }}
                disabled={preparingCrop}
              >
                Cancel
              </button>
              <button
                type="button"
                className={`inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-[10px] px-3.5 py-2 text-sm font-semibold leading-[1.2] transition-colors disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none ${theme.studyFocusRing} ${theme.buttonPrimary}`}
                onClick={uploadCroppedPhoto}
                disabled={preparingCrop || pictureBusy}
              >
                {preparingCrop ? "Preparing…" : "Upload photo"}
              </button>
            </div>
          </section>
        </div>
      )}
    </form>
  );
}
