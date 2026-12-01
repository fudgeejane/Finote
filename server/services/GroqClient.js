const DEFAULT_BASE_URL = "https://api.groq.com/openai/v1";
const DEFAULT_MODEL = "openai/gpt-oss-20b";
const FREE_MODELS = new Set([
  "openai/gpt-oss-20b",
  "openai/gpt-oss-120b",
]);
const TIMEOUT_MS = 30000;
const MAX_RETRY_DELAY_MS = 5000;

function providerError(message, statusCode = 502, code = "AI_UPSTREAM") {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.code = code;
  return error;
}

function retryDelay(response) {
  const seconds = Number(response.headers?.get?.("retry-after"));
  return Number.isFinite(seconds)
    ? Math.max(0, Math.min(seconds * 1000, MAX_RETRY_DELAY_MS))
    : 700;
}

async function completeChat(messages, options = {}) {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) {
    throw providerError("AI is not configured. Set GROQ_API_KEY in server/.env.", 503, "AI_NOT_CONFIGURED");
  }
  const baseUrl = (process.env.GROQ_BASE_URL?.trim() || DEFAULT_BASE_URL).replace(/\/+$/, "");
  const model = process.env.GROQ_MODEL?.trim() || DEFAULT_MODEL;
  if (!FREE_MODELS.has(model)) {
    throw providerError("GROQ_MODEL must be a model listed on Groq's Free Plan.", 503, "AI_MODEL_NOT_FREE");
  }
  for (let attempt = 0; attempt < 2; attempt += 1) {
    let response;
    try {
      response = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages,
          temperature: options.temperature ?? 0.3,
          ...(options.maxCompletionTokens === undefined
            ? { max_tokens: options.maxTokens ?? 4096 }
            : { max_completion_tokens: options.maxCompletionTokens }),
          ...(options.includeReasoning === undefined
            ? {}
            : { include_reasoning: options.includeReasoning }),
          ...(options.reasoningEffort === undefined
            ? {}
            : { reasoning_effort: options.reasoningEffort }),
          ...(options.json ? { response_format: { type: "json_object" } } : {}),
        }),
        signal: AbortSignal.timeout(options.timeoutMs ?? TIMEOUT_MS),
      });
    } catch (cause) {
      const timedOut = cause.name === "TimeoutError" || cause.name === "AbortError";
      throw providerError(
        timedOut ? "Groq request timed out. Please try again." : "Could not connect to GroqCloud.",
        502,
        timedOut ? "AI_TIMEOUT" : "AI_CONNECTION"
      );
    }
    if (attempt === 0 && [429, 500, 502, 503, 504].includes(response.status)) {
      await new Promise((resolve) => setTimeout(resolve, retryDelay(response)));
      continue;
    }
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      const statusCode = response.status === 413 ? 413 : response.status === 429 || response.status === 503 ? 503 : 502;
      const code = response.status === 400
        ? "AI_INVALID_REQUEST"
        : response.status === 413
          ? "AI_REQUEST_TOO_LARGE"
          : response.status === 401 || response.status === 403
          ? "AI_AUTH"
          : response.status === 404 ? "AI_MODEL" : statusCode === 503 ? "AI_CAPACITY" : "AI_UPSTREAM";
      throw providerError(`Groq API returned HTTP ${response.status}: ${payload?.error?.message || "Request failed."}`, statusCode, code);
    }
    const content = payload?.choices?.[0]?.message?.content;
    if (typeof content === "string" && content.trim()) return content.trim();
    if (attempt === 1) {
      throw providerError("Groq returned an empty or malformed response.", 502, "AI_EMPTY_RESPONSE");
    }
  }
}

async function listModels() {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) throw providerError("AI is not configured. Set GROQ_API_KEY in server/.env.", 503, "AI_NOT_CONFIGURED");
  const baseUrl = (process.env.GROQ_BASE_URL?.trim() || DEFAULT_BASE_URL).replace(/\/+$/, "");
  const response = await fetch(`${baseUrl}/models`, {
    headers: { authorization: `Bearer ${apiKey}` },
    signal: AbortSignal.timeout(10000),
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok || !Array.isArray(payload?.data)) {
    throw providerError("Could not retrieve GroqCloud models.", response.status === 401 ? 502 : 503, response.status === 401 ? "AI_AUTH" : "AI_CAPACITY");
  }
  return payload.data;
}

module.exports = { completeChat, listModels, DEFAULT_MODEL };

