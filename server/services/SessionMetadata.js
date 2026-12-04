const net = require("node:net");
const geoip = require("geoip-lite");
const UAParser = require("ua-parser-js");

const countryNames = new Intl.DisplayNames(["en"], { type: "region" });

function normalizeIpAddress(value) {
  const address = String(value || "").trim().replace(/^\[|\]$/g, "");
  const normalized = address.replace(/^::ffff:/i, "");
  return net.isIP(normalized) ? normalized : "";
}

function isPrivateIpAddress(address) {
  if (net.isIPv4(address)) {
    const [first, second] = address.split(".").map(Number);
    return (
      first === 0 ||
      first === 10 ||
      first === 127 ||
      (first === 169 && second === 254) ||
      (first === 172 && second >= 16 && second <= 31) ||
      (first === 192 && second === 168) ||
      first >= 224
    );
  }

  const normalized = address.toLowerCase();
  return (
    normalized === "::1" ||
    normalized.startsWith("fc") ||
    normalized.startsWith("fd") ||
    normalized.startsWith("fe8") ||
    normalized.startsWith("fe9") ||
    normalized.startsWith("fea") ||
    normalized.startsWith("feb")
  );
}

function formatCountry(countryCode) {
  if (!countryCode) return "";
  try {
    return countryNames.of(countryCode) || countryCode;
  } catch {
    return countryCode;
  }
}

function getLocalLocation(ipAddress) {
  if (!ipAddress) return null;
  const result = geoip.lookup(ipAddress);
  if (!result) return null;
  return {
    country: formatCountry(result.country),
    region: result.region || "",
    city: result.city || "",
    latitude: Number.isFinite(result.ll?.[0]) ? result.ll[0] : null,
    longitude: Number.isFinite(result.ll?.[1]) ? result.ll[1] : null,
  };
}

async function getIpInfoLocation(ipAddress) {
  const token = process.env.IPINFO_TOKEN?.trim();
  if (!token || !ipAddress || isPrivateIpAddress(ipAddress)) return null;

  try {
    const url = new URL(`https://ipinfo.io/${encodeURIComponent(ipAddress)}/json`);
    url.searchParams.set("token", token);
    const response = await fetch(url, { signal: AbortSignal.timeout(1500) });
    if (!response.ok) throw new Error(`IPinfo returned HTTP ${response.status}`);
    const data = await response.json();
    const coordinates = typeof data.loc === "string" ? data.loc.split(",") : [];
    const hasCoordinates =
      coordinates.length === 2 && coordinates.every((coordinate) => coordinate.trim());
    const latitude = hasCoordinates ? Number(coordinates[0]) : null;
    const longitude = hasCoordinates ? Number(coordinates[1]) : null;
    return {
      country: formatCountry(data.country),
      region: String(data.region || "").slice(0, 120),
      city: String(data.city || "").slice(0, 120),
      latitude: Number.isFinite(latitude) && Math.abs(latitude) <= 90 ? latitude : null,
      longitude: Number.isFinite(longitude) && Math.abs(longitude) <= 180 ? longitude : null,
    };
  } catch (error) {
    console.warn(
      "IP geolocation provider is unavailable; using local lookup when possible.",
      error.name
    );
    return null;
  }
}

async function getClientMetadata(req) {
  const userAgent = String(req.get("user-agent") || "").slice(0, 512);
  const parsedAgent = new UAParser(userAgent).getResult();
  const deviceKind = parsedAgent.device.type;
  const deviceType =
    deviceKind === "tablet" ? "Tablet" : deviceKind === "mobile" ? "Mobile" : "Desktop";
  const ipAddress = normalizeIpAddress(req.ip || req.socket?.remoteAddress);
  const localLocation = getLocalLocation(ipAddress);
  const ipInfoLocation = await getIpInfoLocation(ipAddress);
  const location = ipInfoLocation
    ? {
        country: ipInfoLocation.country || localLocation?.country || "",
        region: ipInfoLocation.region || localLocation?.region || "",
        city: ipInfoLocation.city || localLocation?.city || "",
        latitude: ipInfoLocation.latitude ?? localLocation?.latitude ?? null,
        longitude: ipInfoLocation.longitude ?? localLocation?.longitude ?? null,
      }
    : localLocation;
  const parsedOsName = parsedAgent.os.name || "Unknown platform";
  const operatingSystem = /^Windows(?:\s|$)/i.test(parsedOsName)
    ? "Windows"
    : parsedOsName === "Mac OS"
      ? "macOS"
      : parsedOsName;

  return {
    userAgent,
    browser: parsedAgent.browser.name || "Unknown browser",
    browserVersion: parsedAgent.browser.version || "",
    os: operatingSystem,
    osVersion: parsedAgent.os.version || "",
    deviceType,
    ipAddress,
    location: location || {},
  };
}

module.exports = { getClientMetadata, normalizeIpAddress };
