const assert = require("node:assert/strict");
const { test } = require("node:test");
const GroqClient = require("../services/GroqClient");

function saveEnvironment() {
  return {
    apiKey: process.env.GROQ_API_KEY,
    baseUrl: process.env.GROQ_BASE_URL,
    model: process.env.GROQ_MODEL,
    fetch: global.fetch,
    setTimeout: global.setTimeout,
  };
}

function restoreEnvironment(previous) {
  global.fetch = previous.fetch;
  global.setTimeout = previous.setTimeout;
  for (const [key, value] of [
    ["GROQ_API_KEY", previous.apiKey],
    ["GROQ_BASE_URL", previous.baseUrl],
    ["GROQ_MODEL", previous.model],
  ]) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

function configureProvider() {
  process.env.GROQ_API_KEY = "server-only-test-key";
  process.env.GROQ_BASE_URL = "https://groq.test/openai/v1";
  process.env.GROQ_MODEL = "openai/gpt-oss-20b";
}

test("honors the provider's retry time after a token-per-minute limit", async () => {
  const previous = saveEnvironment();
  const waits = [];
  let calls = 0;
  configureProvider();
  global.setTimeout = (callback, delay) => {
    waits.push(delay);
    callback();
    return 0;
  };
  global.fetch = async () => {
    calls += 1;
    if (calls === 1) {
      return {
        ok: false,
        status: 429,
        headers: { get: () => "1" },
        json: async () => ({
          error: { message: "Rate limit reached. Please try again in 8.085s." },
        }),
      };
    }
    return {
      ok: true,
      json: async () => ({
        choices: [{ message: { content: "Generated successfully." } }],
      }),
    };
  };

  try {
    const result = await GroqClient.completeChat([{ role: "user", content: "Generate a response." }]);
    assert.equal(result, "Generated successfully.");
    assert.equal(calls, 2);
    assert.deepEqual(waits, [8086]);
  } finally {
    restoreEnvironment(previous);
  }
});

test("returns a retryable rate-limit error when the provider remains over quota", async () => {
  const previous = saveEnvironment();
  let calls = 0;
  configureProvider();
  global.setTimeout = (callback) => {
    callback();
    return 0;
  };
  global.fetch = async () => {
    calls += 1;
    return {
      ok: false,
      status: 429,
      headers: { get: () => "9" },
      json: async () => ({ error: { message: "Rate limit reached." } }),
    };
  };

  try {
    await assert.rejects(
      GroqClient.completeChat([{ role: "user", content: "Generate a response." }]),
      (error) => {
        assert.equal(error.statusCode, 503);
        assert.equal(error.code, "AI_RATE_LIMIT");
        assert.equal(error.retryAfterSeconds, 9);
        assert.match(error.message, /try again in about 9 seconds/i);
        assert.equal(calls, 2);
        return true;
      }
    );
  } finally {
    restoreEnvironment(previous);
  }
});

test("returns long provider retry windows without retrying server-side", async () => {
  const previous = saveEnvironment();
  const waits = [];
  let calls = 0;
  configureProvider();
  global.setTimeout = (callback, delay) => {
    waits.push(delay);
    callback();
    return 0;
  };
  global.fetch = async () => {
    calls += 1;
    return {
      ok: false,
      status: 429,
      headers: { get: () => "32" },
      json: async () => ({ error: { message: "Rate limit reached." } }),
    };
  };

  try {
    await assert.rejects(
      GroqClient.completeChat([{ role: "user", content: "Generate a response." }]),
      (error) => {
        assert.equal(error.statusCode, 503);
        assert.equal(error.code, "AI_RATE_LIMIT");
        assert.equal(error.retryAfterSeconds, 32);
        return true;
      }
    );
    assert.equal(calls, 1);
    assert.deepEqual(waits, []);
  } finally {
    restoreEnvironment(previous);
  }
});
