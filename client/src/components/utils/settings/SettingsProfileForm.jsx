import { Upload } from "lucide-react";
import { AsYouType, getCountryCallingCode } from "libphonenumber-js";

function ProfileField({ id, label, children, error, styles }) {
    return (
        <label htmlFor={id} className={`text-sm font-medium ${styles.primaryText}`}>
            {label}
            {children}
            {error && <span id={`${id}-error`} role="alert" className="mt-1 block text-xs text-red-500">{error}</span>}
        </label>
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
    pictureInputRef,
    countries,
    addressFields,
    onUpdateAddressCountry,
    onSave,
    onDiscard,
    onUploadPicture,
    onRemovePicture,
    styles,
}) {
    const update = (key, value) => setProfile((current) => ({ ...current, [key]: value }));
    const inputClass = `mt-1.5 w-full rounded-lg border px-3 py-2.5 text-sm ${styles.input} ${styles.border}`;
    const compactInputClass = `w-full rounded-lg border px-3 py-2.5 text-sm ${styles.input} ${styles.border}`;

    return (
        <form onSubmit={onSave} className="space-y-8">
            <section aria-labelledby="settings-profile-heading" className="space-y-4">
                <div className="flex items-center gap-3">
                    {user?.profilePictureUrl ? (
                        <img src={user.profilePictureUrl} alt="" className="h-14 w-14 shrink-0 rounded-full object-cover" />
                    ) : (
                        <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${styles.blueBg2} ${styles.blueText}`}>
                            {(user?.firstName?.[0] || user?.email?.[0] || "U").toUpperCase()}{(user?.lastName?.[0] || "").toUpperCase()}
                        </span>
                    )}
                    <div className="min-w-0">
                        <h3 id="personal-details-heading" className="truncate font-semibold">
                            {[user?.firstName, user?.lastName].filter(Boolean).join(" ") || user?.email || "Personal information"}
                        </h3>
                        <p className={`truncate text-xs ${styles.secondaryText}`}>{user?.email}</p>
                        <input ref={pictureInputRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={onUploadPicture} disabled={pictureBusy} className="sr-only" />
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                            <button id="settings-photo-button" type="button" onClick={() => pictureInputRef.current?.click()} disabled={pictureBusy} className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-60 ${styles.buttonFrost}`}>
                                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                                {pictureBusy ? "Updating photo…" : user?.profilePictureUrl ? "Change photo" : "Upload photo"}
                            </button>
                            {user?.profilePictureUrl && <button type="button" onClick={onRemovePicture} disabled={pictureBusy} className={`rounded-full px-3 py-1.5 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-60 ${styles.redText} hover:bg-red-500/10`}>Remove</button>}
                        </div>
                    </div>
                </div>
                <p className={`ml-1 text-xs ${styles.secondaryText}`}>JPEG, PNG, or WebP; up to 5 MB.</p>

                <div>
                    <h3 id="settings-profile-heading" className="font-semibold">Profile</h3>
                    <p className={`mt-1 text-sm ${styles.secondaryText}`}>First and last name are required. Other details are optional.</p>
                </div>
                <div className="grid gap-x-5 gap-y-4 md:grid-cols-2 xl:grid-cols-3">
                    {[
                        { key: "firstName", label: "First name", required: true },
                        { key: "middleName", label: "Middle name" },
                        { key: "lastName", label: "Last name", required: true },
                    ].map(({ key, label, required }) => (
                        <ProfileField key={key} id={`settings-${key}`} label={required ? `${label} *` : label} error={profileErrors[key]} styles={styles}>
                            <input id={`settings-${key}`} value={profile[key]} onChange={(event) => update(key, event.target.value)} aria-invalid={Boolean(profileErrors[key])} aria-describedby={profileErrors[key] ? `settings-${key}-error` : undefined} required={required} maxLength={80} className={inputClass} />
                        </ProfileField>
                    ))}
                    <ProfileField id="settings-dateOfBirth" label="Date of birth" styles={styles}>
                        <input id="settings-dateOfBirth" type="date" value={profile.dateOfBirth} max={new Date().toISOString().slice(0, 10)} onChange={(event) => update("dateOfBirth", event.target.value)} className={inputClass} />
                    </ProfileField>
                    <ProfileField id="settings-gender" label="Gender" styles={styles}>
                        <select id="settings-gender" value={profile.gender} onChange={(event) => update("gender", event.target.value)} className={inputClass}>
                            <option value="">Select an option</option><option value="male">Male</option><option value="female">Female</option><option value="prefer_not_to_say">Prefer not to say</option>
                        </select>
                    </ProfileField>
                </div>
            </section>

            <section aria-labelledby="contact-details-heading" className={`border-t pt-6 ${styles.border}`}>
                <h3 id="contact-details-heading" className="font-semibold">Contact information</h3>
                <p className={`mt-1 text-sm ${styles.secondaryText}`}>Your sign-in email is shown here. Add a phone number if you want.</p>
                <div className="mt-4 grid gap-5 md:grid-cols-2">
                    <label id="settings-email" tabIndex={-1} className={`text-sm font-medium ${styles.primaryText}`}>
                        Email address
                        <input type="email" value={user?.email || ""} disabled className={`mt-1.5 w-full rounded-lg border px-3 py-2.5 text-sm opacity-70 ${styles.input} ${styles.border}`} />
                        <span className={`mt-1 block text-xs ${styles.secondaryText}`}>Email cannot be changed here.</span>
                    </label>
                    <div>
                        <label className={`text-sm font-medium ${styles.primaryText}`} htmlFor="settings-mobile-number">Mobile number (optional)</label>
                        <div className="mt-1.5 grid gap-2 md:grid-cols-[minmax(0,1fr)_1.3fr]">
                            <select value={profile.phoneCountry} aria-label="Phone country code" onChange={(event) => { const phoneCountry = event.target.value; setProfile((current) => ({ ...current, phoneCountry, phoneInput: new AsYouType(phoneCountry).input(current.phoneInput) })); }} className={compactInputClass}>
                                {countries.map(({ code, name }) => <option key={code} value={code}>{name} (+{getCountryCallingCode(code)})</option>)}
                            </select>
                            <input id="settings-mobile-number" type="tel" inputMode="tel" value={profile.phoneInput} onChange={(event) => update("phoneInput", new AsYouType(profile.phoneCountry).input(event.target.value))} aria-invalid={Boolean(profileErrors.phoneInput)} aria-describedby={profileErrors.phoneInput ? "settings-phone-error" : undefined} className={compactInputClass} />
                        </div>
                        <span className={`mt-1 block text-xs ${styles.secondaryText}`}>Number formatting follows the selected country. Leave blank if you do not want to add one.</span>
                        {profileErrors.phoneInput && <span id="settings-phone-error" role="alert" className="mt-1 block text-xs text-red-500">{profileErrors.phoneInput}</span>}
                    </div>
                </div>
            </section>

            <section aria-labelledby="address-details-heading" className={`border-t pt-6 ${styles.border}`}>
                <h3 id="address-details-heading" className="font-semibold">Address</h3>
                <p className={`mt-1 text-xs ${styles.secondaryText}`}>Optional. If you add an address, complete the street, city, province, and country.</p>
                {profileErrors.address && <p role="alert" className="mt-2 text-xs text-red-500">{profileErrors.address}</p>}
                <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    <label className={`text-sm font-medium md:col-span-2 xl:col-span-3 ${styles.primaryText}`}>
                        Country
                        <select id="settings-country" value={profile.address.country} onChange={(event) => onUpdateAddressCountry(event.target.value)} className={inputClass}>
                            <option value="">Select a country</option>{countries.map(({ code, name }) => <option key={code} value={name}>{name}</option>)}
                        </select>
                    </label>
                    {addressFields.map(([key, label]) => (
                        <label key={key} className={`text-sm font-medium ${styles.primaryText}`}>
                            {label}
                            <input value={profile.address[key]} maxLength={key === "postalCode" ? 20 : 120} onChange={(event) => setProfile((current) => ({ ...current, address: { ...current.address, [key]: event.target.value } }))} className={inputClass} />
                        </label>
                    ))}
                </div>
            </section>

            <div className={`flex flex-wrap items-center justify-between gap-3 border-t pt-5 ${styles.border}`}>
                <p role="status" className={`text-sm ${styles.secondaryText}`}>{profileFeedback || (profileChanged ? "Unsaved changes" : "All changes saved")}</p>
                <div className="flex gap-2">
                    <button type="button" onClick={onDiscard} disabled={!profileChanged || savingProfile} className={`rounded-lg px-4 py-2.5 text-sm disabled:opacity-50 ${styles.buttonFrost}`}>Discard</button>
                    <button type="submit" disabled={savingProfile || !profileChanged} className={`rounded-lg px-5 py-2.5 text-sm font-semibold disabled:opacity-60 ${styles.buttonBlue}`}>
                        {savingProfile ? "Saving…" : "Save changes"}
                    </button>
                </div>
            </div>
        </form>
    );
}
