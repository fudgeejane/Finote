import { useEffect, useRef, useState } from "react";
import {
  AsYouType,
  getCountries,
  parsePhoneNumberFromString,
} from "libphonenumber-js";
import { useNavigate } from "react-router-dom";
import toast from "../../components/utils/shared/toast.js";
import { useAuth } from "../../auth/AuthContext";

const namePattern = /^[\p{L}\p{M}]+(?:[ '\u2019-][\p{L}\p{M}]+)*$/u;
const acceptedPictureTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const countryNames = new Intl.DisplayNames(["en"], { type: "region" });
export const countries = getCountries()
  .map((code) => ({
    code,
    name: countryNames.of(code) || code,
  }))
  .sort((left, right) => left.name.localeCompare(right.name));
const countryCodesByName = new Map(
  countries.flatMap(({ code, name }) => [
    [name.toLocaleLowerCase("en"), code],
    [code.toLocaleLowerCase("en"), code],
  ])
);

export const addressFields = [
  ["houseBuildingNumber", "House/building number"],
  ["street", "Street"],
  ["barangay", "Barangay"],
  ["cityMunicipality", "City/municipality"],
  ["province", "Province"],
  ["postalCode", "Postal code"],
];

function isValidName(value) {
  const name = value.trim();
  return name.length > 0 && name.length <= 80 && namePattern.test(name);
}

function isValidDateOfBirth(value) {
  if (!value) return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value &&
    value <= new Date().toISOString().slice(0, 10)
  );
}

function getCountryCode(country) {
  return countryCodesByName.get(
    String(country || "")
      .trim()
      .toLocaleLowerCase("en")
  );
}

function getInitialPhone(user) {
  const existingNumber = user?.contactNumber || "";
  const parsedNumber = parsePhoneNumberFromString(existingNumber, "PH");
  const country =
    parsedNumber?.country || getCountryCode(user?.address?.country) || "PH";
  return {
    country,
    input:
      parsedNumber?.country === country
        ? parsedNumber.formatNational()
        : parsedNumber?.formatInternational() || existingNumber,
  };
}

function getInitialForm(user) {
  return {
    firstName: user?.firstName || "",
    middleName: user?.middleName || "",
    lastName: user?.lastName || "",
    dateOfBirth: user?.dateOfBirth || "",
    gender: user?.gender || "",
    address: {
      houseBuildingNumber: user?.address?.houseBuildingNumber || "",
      street: user?.address?.street || "",
      barangay: user?.address?.barangay || "",
      cityMunicipality: user?.address?.cityMunicipality || "",
      province: user?.address?.province || "",
      postalCode: user?.address?.postalCode || "",
      country: user?.address?.country || "Philippines",
    },
  };
}

export function useCompleteProfile() {
  const { user, apiRequest, setUser } = useAuth();
  const navigate = useNavigate();
  const picturePreviewRef = useRef("");
  const initialPhone = getInitialPhone(user);
  const [form, setForm] = useState(() => getInitialForm(user));
  const [phoneCountry, setPhoneCountry] = useState(initialPhone.country);
  const [phoneInput, setPhoneInput] = useState(initialPhone.input);
  const [validationErrors, setValidationErrors] = useState({});
  const [pictureFile, setPictureFile] = useState(null);
  const [picturePreview, setPicturePreview] = useState(
    user?.profilePictureUrl || ""
  );
  const [pictureRemoved, setPictureRemoved] = useState(false);
  const [pictureFailed, setPictureFailed] = useState(false);
  const [pictureError, setPictureError] = useState("");
  const [addressQuery, setAddressQuery] = useState("");
  const [addressSuggestions, setAddressSuggestions] = useState([]);
  const [addressMessage, setAddressMessage] = useState("");
  const [addressSearchBusy, setAddressSearchBusy] = useState(false);
  const [busy, setBusy] = useState(false);

  const update = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    setValidationErrors((current) => ({ ...current, [key]: "" }));
  };
  const updateAddress = (key, value) => {
    setForm((current) => ({
      ...current,
      address: { ...current.address, [key]: value },
    }));
    setValidationErrors((current) => ({ ...current, address: "" }));
  };
  const syncPhoneCountry = (countryName) => {
    const countryCode = getCountryCode(countryName) || "PH";
    setPhoneCountry(countryCode);
    setPhoneInput((current) => new AsYouType(countryCode).input(current));
    setValidationErrors((current) => ({ ...current, contactNumber: "" }));
  };

  const handlePictureChange = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!acceptedPictureTypes.has(file.type) || file.size > 5 * 1024 * 1024) {
      setPictureError("Choose a JPEG, PNG, or WebP image up to 5 MB.");
      return;
    }
    setPictureError("");

    if (picturePreviewRef.current) {
      URL.revokeObjectURL(picturePreviewRef.current);
    }
    const previewUrl = URL.createObjectURL(file);
    picturePreviewRef.current = previewUrl;
    setPicturePreview(previewUrl);
    setPictureFailed(false);
    setPictureFile(file);
    setPictureRemoved(false);
  };

  const handlePictureRemove = () => {
    if (pictureFile) {
      if (window.confirm("Discard the selected profile picture?")) {
        if (picturePreviewRef.current) {
          URL.revokeObjectURL(picturePreviewRef.current);
          picturePreviewRef.current = "";
        }
        setPictureFile(null);
        setPicturePreview(user?.profilePictureUrl || "");
        setPictureFailed(false);
      }
      return;
    }

    if (
      user?.profilePictureUrl &&
      window.confirm("Delete your current profile picture?")
    ) {
      setPictureRemoved(true);
      setPictureFailed(false);
    }
  };

  const cancelChanges = () => {
    const savedPhone = getInitialPhone(user);
    if (picturePreviewRef.current) {
      URL.revokeObjectURL(picturePreviewRef.current);
      picturePreviewRef.current = "";
    }
    setForm(getInitialForm(user));
    setPhoneCountry(savedPhone.country);
    setPhoneInput(savedPhone.input);
    setPictureFile(null);
    setPicturePreview(user?.profilePictureUrl || "");
    setPictureRemoved(false);
    setPictureFailed(false);
    setAddressQuery("");
    setAddressSuggestions([]);
    setAddressMessage("");
    setValidationErrors({});
  };

  const validateForm = () => {
    const errors = {};

    if (!form.firstName.trim()) {
      errors.firstName = "First name is required.";
    } else if (!isValidName(form.firstName)) {
      errors.firstName =
        "Use letters, spaces, apostrophes, or hyphens for the name.";
    }

    if (form.middleName.trim() && !isValidName(form.middleName)) {
      errors.middleName =
        "Use letters, spaces, apostrophes, or hyphens for the name.";
    }

    if (!form.lastName.trim()) {
      errors.lastName = "Last name is required.";
    } else if (!isValidName(form.lastName)) {
      errors.lastName =
        "Use letters, spaces, apostrophes, or hyphens for the name.";
    }

    if (!isValidDateOfBirth(form.dateOfBirth)) {
      errors.dateOfBirth =
        "Enter a valid date of birth that is not in the future.";
    }

    const parsedPhone = parsePhoneNumberFromString(phoneInput, phoneCountry);
    if (!phoneInput.trim()) {
      errors.contactNumber = "Mobile number is required.";
    } else if (!parsedPhone?.isValid()) {
      errors.contactNumber =
        "Enter a valid mobile number for the selected country.";
    }

    const hasAddressDetails = Object.entries(form.address).some(
      ([field, value]) => field !== "country" && value.trim()
    );
    if (
      hasAddressDetails &&
      ["street", "cityMunicipality", "province", "country"].some(
        (field) => !form.address[field].trim()
      )
    ) {
      errors.address =
        "Complete the street, city or municipality, province, and country.";
    }

    setValidationErrors(errors);
    if (Object.keys(errors).length) {
      requestAnimationFrame(() => {
        const firstInvalid = document.querySelector('[aria-invalid="true"]');
        firstInvalid?.scrollIntoView({ behavior: "smooth", block: "center" });
        firstInvalid?.focus();
      });
    }
    return Object.keys(errors).length === 0;
  };

  const searchAddress = async () => {
    const query = addressQuery.trim();
    if (query.length < 3) {
      setAddressMessage("Enter at least 3 characters to search.");
      return;
    }

    setAddressSearchBusy(true);
    setAddressMessage("");
    try {
      const response = await apiRequest(
        `/users/address-search?query=${encodeURIComponent(query)}`
      );
      setAddressSuggestions(response.results);
      if (response.results.length === 0) {
        setAddressMessage(
          "No matching addresses found. You can enter the address manually."
        );
      }
    } catch (error) {
      setAddressMessage(error.message);
    } finally {
      setAddressSearchBusy(false);
    }
  };

  const selectAddress = (suggestion) => {
    setForm((current) => ({
      ...current,
      address: {
        houseBuildingNumber: suggestion.houseBuildingNumber || "",
        street: suggestion.street || "",
        barangay: suggestion.barangay || "",
        cityMunicipality: suggestion.cityMunicipality || "",
        province: suggestion.province || "",
        postalCode: suggestion.postalCode || "",
        country: suggestion.country || "",
      },
    }));
    syncPhoneCountry(suggestion.country);
    setAddressQuery(suggestion.displayName);
    setAddressSuggestions([]);
    setAddressMessage("");
    setValidationErrors((current) => ({ ...current, address: "" }));
  };

  const submit = async (event) => {
    event.preventDefault();

    if (!validateForm()) return;

    setBusy(true);
    let pictureWarning = "";

    try {
      if (pictureFile) {
        const pictureBody = new FormData();
        pictureBody.append("profilePicture", pictureFile);
        const response = await apiRequest("/users/profile-picture", {
          method: "POST",
          body: pictureBody,
        });
        setUser((current) => ({ ...current, ...response.user }));
        pictureWarning = response.warning || "";
        if (picturePreviewRef.current) {
          URL.revokeObjectURL(picturePreviewRef.current);
          picturePreviewRef.current = "";
        }
        setPictureFile(null);
        setPicturePreview(response.user.profilePictureUrl);
        setPictureRemoved(false);
        setPictureFailed(false);
      } else if (pictureRemoved) {
        try {
          const response = await apiRequest("/users/profile-picture", {
            method: "DELETE",
          });
          setUser((current) => ({ ...current, ...response.user }));
          setPictureRemoved(false);
          setPicturePreview("");
        } catch (error) {
          setPictureRemoved(false);
          throw error;
        }
      }

      const parsedPhone = parsePhoneNumberFromString(phoneInput, phoneCountry);
      const response = await apiRequest("/users/complete-profile", {
        method: "PUT",
        body: JSON.stringify({
          firstName: form.firstName,
          middleName: form.middleName,
          lastName: form.lastName,
          dateOfBirth: form.dateOfBirth,
          gender: form.gender,
          contactNumber: parsedPhone.number,
          address: form.address,
        }),
      });

      setUser((current) => ({ ...current, ...response.user }));
      navigate("/dashboard", { replace: true });
      toast.success(response.message || "Profile completed.");
      if (pictureWarning) toast.error(pictureWarning);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setBusy(false);
    }
  };

  const today = new Date().toISOString().slice(0, 10);
  useEffect(
    () => () => {
      if (picturePreviewRef.current) {
        URL.revokeObjectURL(picturePreviewRef.current);
      }
    },
    []
  );


  return { addressMessage, addressQuery, addressSearchBusy, addressSuggestions, busy, cancelChanges, form, handlePictureChange, handlePictureRemove, phoneCountry, phoneInput, pictureError, pictureFailed, pictureFile, picturePreview, pictureRemoved, searchAddress, selectAddress, setAddressMessage, setAddressQuery, setAddressSuggestions, setForm, setPhoneCountry, setPhoneInput, setPictureFailed, setPictureRemoved, setValidationErrors, submit, syncPhoneCountry, today, update, updateAddress, user, validationErrors };
}
