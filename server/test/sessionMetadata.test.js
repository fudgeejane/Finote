const assert = require("node:assert/strict");
const { test } = require("node:test");
const { getClientMetadata, normalizeIpAddress } = require("../services/SessionMetadata");

test("normalizes IPv4-mapped IPv6 and accepts native IPv6 addresses", () => {
  assert.equal(normalizeIpAddress("::ffff:192.0.2.10"), "192.0.2.10");
  assert.equal(normalizeIpAddress("[2001:db8::1]"), "2001:db8::1");
  assert.equal(normalizeIpAddress("not-an-ip"), "");
});

test("parses browser, operating system, and device from the request user agent", async () => {
  const savedToken = process.env.IPINFO_TOKEN;
  delete process.env.IPINFO_TOKEN;
  try {
    const userAgent =
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";
    const metadata = await getClientMetadata({
      ip: "::ffff:203.0.113.12",
      get: (name) => name === "user-agent" ? userAgent : "",
    });

    assert.equal(metadata.ipAddress, "203.0.113.12");
    assert.equal(metadata.browser, "Mobile Safari");
    assert.equal(metadata.os, "iOS");
    assert.equal(metadata.deviceType, "Mobile");
    assert.equal(metadata.userAgent, userAgent);
  } finally {
    if (savedToken === undefined) delete process.env.IPINFO_TOKEN;
    else process.env.IPINFO_TOKEN = savedToken;
  }
});

test("geolocation provider failures do not prevent metadata collection", async () => {
  const savedToken = process.env.IPINFO_TOKEN;
  const savedFetch = global.fetch;
  process.env.IPINFO_TOKEN = "test-token";
  global.fetch = async () => {
    throw new Error("test provider failure");
  };
  try {
    const metadata = await getClientMetadata({
      ip: "203.0.113.12",
      get: () => "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0 Safari/537.36",
    });
    assert.equal(metadata.ipAddress, "203.0.113.12");
    assert.equal(metadata.browser, "Chrome");
    assert.equal(metadata.os, "Windows");
    assert.ok(metadata.location);
  } finally {
    global.fetch = savedFetch;
    if (savedToken === undefined) delete process.env.IPINFO_TOKEN;
    else process.env.IPINFO_TOKEN = savedToken;
  }
});
