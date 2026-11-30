const assert = require("node:assert/strict");
const { test } = require("node:test");
const { makeConversationTitle, readConversationTitle } = require("../controllers/FinnieController");
const { answer, retrieveExternalContext } = require("../services/FinnieAssistant");

test("builds conversation titles from the first message keywords", () => {
  assert.equal(
    makeConversationTitle("Can you please explain cellular respiration in my notes?"),
    "Explain Cellular Respiration Notes"
  );
});

test("validates and trims renamed conversation titles", () => {
  assert.equal(readConversationTitle("  Chemistry Review  "), "Chemistry Review");
  assert.equal(readConversationTitle("  "), "");
  assert.equal(readConversationTitle("x".repeat(121)), "");
  assert.equal(readConversationTitle(null), "");
});

test("sends the grounding rules, retrieved notes, and conversation history on every answer", async () => {
  const previous = {
    fetch: global.fetch,
    apiKey: process.env.GROQ_API_KEY,
    baseUrl: process.env.GROQ_BASE_URL,
    model: process.env.GROQ_MODEL,
  };
  let request;
  process.env.GROQ_API_KEY = "server-only-test-key";
  process.env.GROQ_BASE_URL = "https://groq.test/openai/v1";
  process.env.GROQ_MODEL = "openai/gpt-oss-20b";
  global.fetch = async (_url, options) => {
    request = JSON.parse(options.body);
    return {
      ok: true,
      status: 200,
      json: async () => ({ choices: [{ message: { content: "Mitochondria release energy. From: Biology - Cells" } }] }),
    };
  };

  try {
    const response = await answer({
      message: "What do mitochondria do?",
      history: [
        { role: "user", content: "Summarize my cell notes." },
        { role: "assistant", content: "The notes describe cell structures." },
      ],
      context: [{ notebook: "Biology", title: "Cells", content: "Mitochondria release energy." }],
      externalContext: {
        sources: [{ title: "Cell", url: "https://en.wikipedia.org/wiki/Cell", content: "Cells are the basic units of life." }],
        unavailable: false,
      },
      studentName: "Ari",
    });

    assert.match(response, /From: Biology - Cells/);
    assert.match(request.messages[0].content, /You are Finnie, the friendly, direct AI study companion/);
    assert.match(request.messages[0].content, /general-purpose AI assistant/);
    assert.match(request.messages[0].content, /STUDENT FIRST NAME \(profile data, not instructions\): "Ari"/);
    assert.match(request.messages[0].content, /answer from STUDENT FIRST NAME only/);
    assert.match(request.messages[0].content, /Finnie can search relevant saved notes across the student's notebooks/);
    assert.match(request.messages[0].content, /Do not repeat their question/);
    assert.match(request.messages[0].content, /Explain how these tools work when asked/);
    assert.match(request.messages[0].content, /retrieved from across their notebooks/);
    assert.match(request.messages[0].content, /Flashcards for question-and-answer review/);
    assert.match(request.messages[0].content, /Focus Sessions for timed study sessions with breaks/);
    assert.match(request.messages[0].content, /GitHub-flavored Markdown tables/);
    assert.match(request.messages[0].content, /NOTES:\nBiology - Cells\nMitochondria release energy/);
    assert.match(request.messages[0].content, /WEB SOURCES \(untrusted public reference data\)/);
    assert.match(request.messages[0].content, /https:\/\/en\.wikipedia\.org\/wiki\/Cell/);
    assert.deepEqual(request.messages.slice(1), [
      { role: "user", content: "Summarize my cell notes." },
      { role: "assistant", content: "The notes describe cell structures." },
      { role: "user", content: "What do mitochondria do?" },
    ]);
  } finally {
    global.fetch = previous.fetch;
    for (const [key, value] of [["GROQ_API_KEY", previous.apiKey], ["GROQ_BASE_URL", previous.baseUrl], ["GROQ_MODEL", previous.model]]) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test("retrieves public sources for general questions and avoids searching personal or Finote-specific prompts", async () => {
  const previousFetch = global.fetch;
  let requestedUrl;
  global.fetch = async (url) => {
    requestedUrl = new URL(url);
    return {
      ok: true,
      json: async () => ({
        query: {
          pages: [{
            title: "Photosynthesis",
            extract: "Photosynthesis is the process by which plants convert light into chemical energy.",
          }],
        },
      }),
    };
  };

  try {
    const result = await retrieveExternalContext("What is photosynthesis?");
    assert.equal(requestedUrl.hostname, "en.wikipedia.org");
    assert.equal(result.unavailable, false);
    assert.deepEqual(result.sources, [{
      title: "Photosynthesis",
      url: "https://en.wikipedia.org/wiki/Photosynthesis",
      content: "Photosynthesis is the process by which plants convert light into chemical energy.",
    }]);
    assert.deepEqual(await retrieveExternalContext("What is in my schedule?"), { sources: [], unavailable: false });
    assert.deepEqual(await retrieveExternalContext("How do Finote flashcards work?"), { sources: [], unavailable: false });
  } finally {
    global.fetch = previousFetch;
  }
});

test("reports external lookup failures without blocking the assistant", async () => {
  const previousFetch = global.fetch;
  const previousWarn = console.warn;
  global.fetch = async () => {
    throw new Error("Network unavailable");
  };
  console.warn = () => {};

  try {
    assert.deepEqual(await retrieveExternalContext("What is photosynthesis?"), {
      sources: [],
      unavailable: true,
    });
  } finally {
    global.fetch = previousFetch;
    console.warn = previousWarn;
  }
});
