const crypto = require("node:crypto");
const { parsePhoneNumberFromString } = require("libphonenumber-js");
const getCloudinary = require("../config/cloudinary");
const {
  getProfileCompletionPercentage,
  isValidName,
} = require("../services/ProfileCompletion");
const { searchAddresses } = require("../services/AddressLookup");
const bcrypt = require("bcryptjs");
const Session = require("../models/Session");
const Note = require("../models/Note");
const Notebook = require("../models/Notebook");
const StudyMaterial = require("../models/StudyMaterial");
const StudyProgress = require("../models/StudyProgress");
const Schedule = require("../models/Schedule");
const ScheduleReminder = require("../models/ScheduleReminder");
const Notification = require("../models/Notification");
const LearningActivity = require("../models/LearningActivity");
const RecallRushProgress = require("../models/RecallRushProgress");
const NotebookMatchingProgress = require("../models/NotebookMatchingProgress");
const NotebookMatchingBatch = require("../models/NotebookMatchingBatch");
const Conversation = require("../models/Conversation");
const UpcomingEvent = require("../models/UpcomingEvent");
const EventReminder = require("../models/EventReminder");
const Suggestion = require("../models/Suggestion");
const User = require("../models/User");
const LoginHistory = require("../models/LoginHistory");

const additionalInfoFields = {
  school: 120,
  course: 120,
  yearLevel: 40,
  occupation: 120,
  skillsOrQualifications: 500,
  employer: 120,
  educationDetails: 500,
  professionalExperience: 500,
};
const addressFields = {
  houseBuildingNumber: 80,
  street: 120,
  barangay: 120,
  cityMunicipality: 120,
  province: 120,
  postalCode: 20,
  country: 80,
};
const allowedGenders = new Set(["", "male", "female", "prefer_not_to_say"]);
const allowedProfileTypes = new Set(["student", "professional"]);
const focusSessionDurationLimits = {
  studyMinutes: { min: 1, max: 720 },
  breakMinutes: { min: 1, max: 240 },
};

function validationError(message) {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
}

function readString(value, fallback, label, maxLength) {
  const candidate = value === undefined ? fallback : value;
  if (candidate === null) return "";
  if (typeof candidate !== "string") {
    throw validationError(`${label} must be a text value.`);
  }

  const result = candidate.trim();
  if (result.length > maxLength) {
    throw validationError(`${label} must be ${maxLength} characters or fewer.`);
  }
  return result;
}

function readYearsExperience(value, fallback) {
  const candidate = value === undefined ? fallback : value;
  if (candidate === null || candidate === "") return null;
  if (
    (typeof candidate !== "string" && typeof candidate !== "number") ||
    !/^\d{1,2}$/.test(String(candidate).trim()) ||
    Number(candidate) > 80
  ) {
    throw validationError("Years of experience must be a whole number from 0 to 80.");
  }
  return Number(candidate);
}

function getDocumentValue(value) {
  return value?.toObject ? value.toObject() : value || {};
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

function getPublicProfile(user) {
  const profileCompletionPercentage = getProfileCompletionPercentage(user);

  return {
    id: user._id,
    email: user.email,
    role: user.role || "user",
    firstName: user.firstName,
    middleName: user.middleName,
    lastName: user.lastName,
    profileType: user.profileType,
    dateOfBirth: user.dateOfBirth,
    gender: user.gender,
    contactNumber: user.contactNumber,
    address: user.address,
    additionalInfo: user.additionalInfo,
    focusSessionSettings: {
      studyMinutes: user.focusSessionSettings?.studyMinutes ?? 25,
      breakMinutes: user.focusSessionSettings?.breakMinutes ?? 5,
    },
    profilePictureUrl: user.profilePictureUrl,
    emailVerified: Boolean(user.emailVerifiedAt),
    profileComplete:
      profileCompletionPercentage === 100 &&
      Boolean(user.profileSetupCompleted),
    profileCompletionPercentage,
  };
}

function validateAddress(address) {
  const hasAddressDetails = Object.entries(address).some(
    ([field, value]) => field !== "country" && value
  );
  if (!hasAddressDetails) {
    return Object.fromEntries(Object.keys(addressFields).map((field) => [field, ""]));
  }

  const requiredFields = ["street", "cityMunicipality", "province", "country"];
  if (requiredFields.some((field) => !address[field])) {
    throw validationError(
      "Complete the street, city or municipality, province, and country for your address."
    );
  }
  return address;
}

function uploadToCloudinary(cloudinary, buffer, publicId) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        public_id: publicId,
        overwrite: false,
        resource_type: "image",
        transformation: [{ width: 512, height: 512, crop: "limit" }],
      },
      (error, uploadedImage) => {
        if (error) return reject(error);
        resolve(uploadedImage);
      }
    );
    stream.end(buffer);
  });
}

function deleteFromCloudinary(cloudinary, publicId) {
  return new Promise((resolve, reject) => {
    cloudinary.uploader.destroy(publicId, (error, result) => {
      if (error) return reject(error);
      if (!["ok", "not found"].includes(result?.result)) {
        return reject(new Error("Cloudinary did not confirm image deletion."));
      }
      resolve();
    });
  });
}

function hasValidImageSignature(file) {
  const { buffer, mimetype } = file;
  if (mimetype === "image/jpeg") {
    return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimetype === "image/png") {
    return buffer.subarray(0, 8).equals(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    );
  }
  if (mimetype === "image/webp") {
    return (
      buffer.length >= 12 &&
      buffer.toString("ascii", 0, 4) === "RIFF" &&
      buffer.toString("ascii", 8, 12) === "WEBP"
    );
  }
  return false;
}

async function completeProfile(req, res) {
  try {
    const body = req.body;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      throw validationError("Profile data must be an object.");
    }

    const firstName = readString(body.firstName, req.user.firstName, "First name", 80);
    const middleName = readString(body.middleName, req.user.middleName, "Middle name", 80);
    const lastName = readString(body.lastName, req.user.lastName, "Last name", 80);
    const profileType = readString(
      body.profileType,
      req.user.profileType || "student",
      "Profile type",
      20
    );
    const contactInput = readString(
      body.contactNumber,
      req.user.contactNumber,
      "Contact number",
      32
    );
    const dateOfBirth = readString(
      body.dateOfBirth,
      req.user.dateOfBirth,
      "Date of birth",
      10
    );
    const gender = readString(body.gender, req.user.gender, "Gender", 32);

    if (firstName && !isValidName(firstName)) {
      throw validationError(
        "First name may contain letters, spaces, apostrophes, and hyphens only."
      );
    }
    if (middleName && !isValidName(middleName)) {
      throw validationError(
        "Middle name may contain letters, spaces, apostrophes, and hyphens only."
      );
    }
    if (lastName && !isValidName(lastName)) {
      throw validationError(
        "Last name may contain letters, spaces, apostrophes, and hyphens only."
      );
    }
    if (!isValidDateOfBirth(dateOfBirth)) {
      throw validationError("Enter a valid date of birth that is not in the future.");
    }
    if (!allowedGenders.has(gender)) {
      throw validationError("Choose a valid gender option.");
    }
    if (!allowedProfileTypes.has(profileType)) {
      throw validationError("Choose Student or Professional.");
    }

    let contactNumber = "";
    if (contactInput) {
      const parsedNumber = parsePhoneNumberFromString(contactInput, "PH");
      if (!parsedNumber?.isValid()) {
        throw validationError("Enter a valid mobile number.");
      }
      contactNumber = parsedNumber.number;
    }

    const existingInfo = getDocumentValue(req.user.additionalInfo);
    const infoInput = body.additionalInfo;
    if (
      infoInput !== undefined &&
      (!infoInput || typeof infoInput !== "object" || Array.isArray(infoInput))
    ) {
      throw validationError("Educational and professional information must be an object.");
    }
    const additionalInfo = { ...existingInfo };
    for (const [field, maxLength] of Object.entries(additionalInfoFields)) {
      if (infoInput && Object.hasOwn(infoInput, field)) {
        additionalInfo[field] = readString(
          infoInput[field],
          "",
          field,
          maxLength
        );
      }
    }
    if (infoInput && Object.hasOwn(infoInput, "yearsExperience")) {
      additionalInfo.yearsExperience = readYearsExperience(
        infoInput.yearsExperience,
        existingInfo.yearsExperience
      );
    }

    const existingAddress = getDocumentValue(req.user.address);
    const addressInput = body.address;
    if (
      addressInput !== undefined &&
      (!addressInput || typeof addressInput !== "object" || Array.isArray(addressInput))
    ) {
      throw validationError("Address information must be an object.");
    }
    const address = { ...existingAddress };
    for (const [field, maxLength] of Object.entries(addressFields)) {
      if (addressInput && Object.hasOwn(addressInput, field)) {
        address[field] = readString(addressInput[field], "", field, maxLength);
      }
    }
    const validatedAddress = addressInput
      ? validateAddress(address)
      : address;

    req.user.firstName = firstName;
    req.user.middleName = middleName;
    req.user.lastName = lastName;
    req.user.profileType = profileType;
    req.user.dateOfBirth = dateOfBirth;
    req.user.gender = gender;
    req.user.contactNumber = contactNumber;
    req.user.address = validatedAddress;
    req.user.additionalInfo = additionalInfo;

    const profileCompletionPercentage = getProfileCompletionPercentage(req.user);
    req.user.profileSetupCompleted = profileCompletionPercentage === 100;
    req.user.profileCompletedAt =
      profileCompletionPercentage === 100
        ? req.user.profileCompletedAt || new Date()
        : null;

    await req.user.save();

    return res.status(200).json({
      message:
        profileCompletionPercentage === 100
          ? "Profile completed."
          : "Profile progress saved.",
      user: getPublicProfile(req.user),
    });
  } catch (error) {
    if (error.statusCode === 400) {
      return res.status(400).json({ error: error.message });
    }
    console.error("Profile completion failed:", error.message);
    return res.status(500).json({ error: "Could not save profile." });
  }
}

async function uploadProfilePicture(req, res) {
  if (!req.file || !hasValidImageSignature(req.file)) {
    return res.status(400).json({
      error: "Select a valid JPEG, PNG, or WebP image smaller than 5 MB.",
    });
  }

  const previousUrl = req.user.profilePictureUrl;
  const previousPublicId = req.user.profilePicturePublicId;
  const publicId = `finote_profile_pictures/${req.user._id}/${crypto
    .randomBytes(12)
    .toString("hex")}`;

  try {
    const cloudinary = getCloudinary();
    const uploadedImage = await uploadToCloudinary(
      cloudinary,
      req.file.buffer,
      publicId
    );
    if (!uploadedImage?.secure_url || !uploadedImage.public_id) {
      throw new Error("Cloudinary returned incomplete image information.");
    }

    req.user.profilePictureUrl = uploadedImage.secure_url;
    req.user.profilePicturePublicId = uploadedImage.public_id;
    try {
      await req.user.save();
    } catch (databaseError) {
      req.user.profilePictureUrl = previousUrl;
      req.user.profilePicturePublicId = previousPublicId;

      try {
        await deleteFromCloudinary(cloudinary, uploadedImage.public_id);
      } catch (cleanupError) {
        console.error("Uncommitted profile picture cleanup failed:", cleanupError.message);
        return res.status(500).json({
          error:
            "Could not save the new profile picture. Your previous picture is retained, but the uploaded file could not be cleaned up.",
        });
      }
      throw databaseError;
    }

    let cleanupWarning;
    if (previousPublicId && previousPublicId !== uploadedImage.public_id) {
      try {
        await deleteFromCloudinary(cloudinary, previousPublicId);
      } catch (cleanupError) {
        console.error("Previous profile picture cleanup failed:", cleanupError.message);
        cleanupWarning =
          "The new picture was saved, but the previous picture could not be removed.";
      }
    }

    return res.status(200).json({
      message: "Profile picture saved.",
      ...(cleanupWarning ? { warning: cleanupWarning } : {}),
      user: { profilePictureUrl: req.user.profilePictureUrl },
    });
  } catch (error) {
    console.error("Profile picture upload failed:", error.message);
    return res.status(500).json({
      error: "Could not save the new profile picture. Your previous picture is unchanged.",
    });
  }
}

async function deleteProfilePicture(req, res) {
  const previousUrl = req.user.profilePictureUrl;
  const previousPublicId = req.user.profilePicturePublicId;
  if (!previousPublicId) {
    return res.status(404).json({ error: "There is no profile picture to delete." });
  }

  try {
    const cloudinary = getCloudinary();
    req.user.profilePictureUrl = "";
    req.user.profilePicturePublicId = "";
    await req.user.save();

    try {
      await deleteFromCloudinary(cloudinary, previousPublicId);
    } catch (deletionError) {
      req.user.profilePictureUrl = previousUrl;
      req.user.profilePicturePublicId = previousPublicId;
      try {
        await req.user.save();
      } catch (restoreError) {
        console.error("Profile picture reference restore failed:", restoreError.message);
        return res.status(500).json({
          error:
            "Could not delete the profile picture or restore its database reference. Reload your profile before trying again.",
        });
      }

      console.error("Profile picture deletion failed:", deletionError.message);
      return res.status(502).json({
        error: "Could not delete the profile picture. Your previous picture was restored.",
      });
    }

    return res.status(200).json({
      message: "Profile picture deleted.",
      user: { profilePictureUrl: "" },
    });
  } catch (error) {
    req.user.profilePictureUrl = previousUrl;
    req.user.profilePicturePublicId = previousPublicId;
    console.error("Profile picture deletion failed:", error.message);
    return res.status(500).json({ error: "Could not delete the profile picture." });
  }
}

async function searchAddress(req, res) {
  const query = typeof req.query.query === "string" ? req.query.query.trim() : "";
  if (query.length < 3 || query.length > 200) {
    return res.status(400).json({
      error: "Address searches must be 3 to 200 characters.",
    });
  }

  try {
    const results = await searchAddresses(query);
    return res.status(200).json({ results });
  } catch (error) {
    console.error("Address lookup failed:", error.message);
    return res.status(503).json({
      error: "Address search is temporarily unavailable. You can enter the address manually.",
    });
  }
}

function getProfile(req, res) {
  return res.status(200).json({ user: getPublicProfile(req.user) });
}

async function exportUserData(req, res) {
  const owner = req.user._id;
  try {
    const [notes, notebooks, loginHistory] = await Promise.all([
      Note.find({ user: owner }).lean(),
      Notebook.find({ user: owner }).lean(),
      LoginHistory.find({ userId: owner }).sort({ loginDate: -1 }).lean(),
    ]);

    const profile = {
      id: String(req.user._id),
      email: req.user.email,
      firstName: req.user.firstName,
      middleName: req.user.middleName,
      lastName: req.user.lastName,
      profileType: req.user.profileType,
      dateOfBirth: req.user.dateOfBirth,
      gender: req.user.gender,
      contactNumber: req.user.contactNumber,
      address: getDocumentValue(req.user.address),
      additionalInfo: getDocumentValue(req.user.additionalInfo),
      profilePictureUrl: req.user.profilePictureUrl,
      emailVerifiedAt: req.user.emailVerifiedAt,
      profileSetupCompleted: req.user.profileSetupCompleted,
      profileCompletedAt: req.user.profileCompletedAt,
      notificationPreferences: getDocumentValue(req.user.notificationPreferences),
      focusSessionSettings: getDocumentValue(req.user.focusSessionSettings),
      createdAt: req.user.createdAt,
      updatedAt: req.user.updatedAt,
    };
    const exportedAt = new Date();

    return res
      .status(200)
      .set("Cache-Control", "no-store")
      .json({
        exportedAt: exportedAt.toISOString(),
        profile,
        notes,
        notebooks,
        loginHistory,
      });
  } catch (error) {
    console.error("User data export failed:", error.message);
    return res.status(500).json({ error: "Could not export your data." });
  }
}

async function updateFocusSessionSettings(req, res) {
  const settings = req.body;
  const settingNames = Object.keys(focusSessionDurationLimits);

  if (
    !settings ||
    typeof settings !== "object" ||
    Array.isArray(settings) ||
    Object.keys(settings).length !== settingNames.length ||
    Object.keys(settings).some((name) => !settingNames.includes(name))
  ) {
    return res.status(400).json({ error: "Focus session settings are invalid." });
  }

  for (const [name, limits] of Object.entries(focusSessionDurationLimits)) {
    const minutes = settings[name];
    if (!Number.isInteger(minutes) || minutes < limits.min || minutes > limits.max) {
      return res.status(400).json({
        error: `${name === "studyMinutes" ? "Study" : "Break"} duration must be from ${limits.min} to ${limits.max} minutes.`,
      });
    }
  }

  try {
    req.user.focusSessionSettings = {
      studyMinutes: settings.studyMinutes,
      breakMinutes: settings.breakMinutes,
    };
    await req.user.save();

    return res.status(200).json({
      settings: {
        studyMinutes: req.user.focusSessionSettings.studyMinutes,
        breakMinutes: req.user.focusSessionSettings.breakMinutes,
      },
    });
  } catch (error) {
    console.error("Focus session settings update failed:", error.message);
    return res.status(500).json({ error: "Could not save focus session settings." });
  }
}

async function deleteAccount(req, res) {
  const password = String(req.body?.password || "");
  if (!password) return res.status(400).json({ error: "Enter your password to delete your account." });
  try {
    const user = await User.findById(req.user._id).select("+passwordHash");
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(400).json({ error: "Your password is incorrect." });
    }
    const owner = user._id;
    const [schedules, events] = await Promise.all([
      Schedule.find({ user: owner }).select("_id").lean(),
      UpcomingEvent.find({ user: owner }).select("_id").lean(),
    ]);
    await Promise.all([
      StudyProgress.deleteMany({ user: owner }),
      StudyMaterial.deleteMany({ user: owner }),
      LearningActivity.deleteMany({ user: owner }),
      RecallRushProgress.deleteMany({ user: owner }),
      NotebookMatchingProgress.deleteMany({ user: owner }),
      NotebookMatchingBatch.deleteMany({ user: owner }),
      Conversation.deleteMany({ user: owner }),
      Note.deleteMany({ user: owner }),
      Notebook.deleteMany({ user: owner }),
      EventReminder.deleteMany({ event: { $in: events.map(({ _id }) => _id) } }),
      UpcomingEvent.deleteMany({ user: owner }),
      ScheduleReminder.deleteMany({ schedule: { $in: schedules.map(({ _id }) => _id) } }),
      Schedule.deleteMany({ user: owner }),
      Notification.deleteMany({ user: owner }),
      Suggestion.deleteMany({ user: owner }),
      Session.deleteMany({ user: owner }),
      LoginHistory.deleteMany({ userId: owner }),
    ]);

    let cleanupWarning;
    if (user.profilePicturePublicId) {
      try {
        await deleteFromCloudinary(getCloudinary(), user.profilePicturePublicId);
      } catch (error) {
        cleanupWarning = "Your account and data were deleted, but the profile image could not be removed from Cloudinary.";
        console.error("Deleted account profile image cleanup failed:", error.message);
      }
    }
    await user.deleteOne();
    return res.status(200).json({ message: "Your account and account data were deleted.", ...(cleanupWarning ? { warning: cleanupWarning } : {}) });
  } catch (error) {
    console.error("Account deletion failed:", error.message);
    return res.status(500).json({ error: "Could not complete account deletion. Contact support before retrying." });
  }
}

module.exports = {
  completeProfile,
  deleteProfilePicture,
  exportUserData,
  getProfile,
  searchAddress,
  uploadProfilePicture,
  updateFocusSessionSettings,
  deleteAccount,
};
