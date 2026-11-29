const assert = require("node:assert/strict");
const { test } = require("node:test");
const AIStudyTools = require("../services/AIStudyTools");

test("sends source-grounded JSON generation through Groq Chat Completions", async () => {
  const previous = {
    fetch: global.fetch,
    apiKey: process.env.GROQ_API_KEY,
    baseUrl: process.env.GROQ_BASE_URL,
    model: process.env.GROQ_MODEL,
  };
  let call;
  process.env.GROQ_API_KEY = "server-only-test-key";
  process.env.GROQ_BASE_URL = "https://groq.test/openai/v1/";
  process.env.GROQ_MODEL = "openai/gpt-oss-20b";
  global.fetch = async (url, options) => {
    call = { url: String(url), options };
    return {
      ok: true,
      json: async () => ({
        choices: [{ message: { content: JSON.stringify({ cards: [{ question: "What are cells?", answer: "The basic units of life." }] }) } }],
      }),
    };
  };
  try {
    const result = await AIStudyTools.generateStudyMaterial({
      type: "flashcards",
      title: "Cell cards",
      notes: [{ title: "Cells", content: "<p>Cells are the basic units of life.</p><script>ignore this</script>" }],
    });
    assert.equal(result.cards[0].answer, "The basic units of life.");
    assert.equal(call.url, "https://groq.test/openai/v1/chat/completions");
    assert.equal(call.options.headers.authorization, "Bearer server-only-test-key");
    const request = JSON.parse(call.options.body);
    assert.equal(request.model, "openai/gpt-oss-20b");
    assert.deepEqual(request.response_format, { type: "json_object" });
    assert.match(request.messages[1].content, /Cells are the basic units of life/);
    assert.doesNotMatch(request.messages[1].content, /ignore this/);
  } finally {
    global.fetch = previous.fetch;
    for (const [key, value] of [["GROQ_API_KEY", previous.apiKey], ["GROQ_BASE_URL", previous.baseUrl], ["GROQ_MODEL", previous.model]]) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test("does not call a provider when the Groq key is missing", async () => {
  const previousKey = process.env.GROQ_API_KEY;
  const previousFetch = global.fetch;
  let called = false;
  delete process.env.GROQ_API_KEY;
  global.fetch = async () => { called = true; throw new Error("unexpected request"); };
  try {
    await assert.rejects(
      AIStudyTools.generateStudyMaterial({
        type: "flashcards",
        title: "Cards",
        notes: [{ title: "Note", content: "Source content" }],
      }),
      /Set GROQ_API_KEY in server\/\.env/
    );
    assert.equal(called, false);
  } finally {
    global.fetch = previousFetch;
    if (previousKey === undefined) delete process.env.GROQ_API_KEY;
    else process.env.GROQ_API_KEY = previousKey;
  }
});

test("evaluates Recall Rush answers by conceptual meaning with a strict text decision", async () => {
  const previous = {
    fetch: global.fetch,
    apiKey: process.env.GROQ_API_KEY,
    baseUrl: process.env.GROQ_BASE_URL,
    model: process.env.GROQ_MODEL,
  };
  let call;
  let decision = "CORRECT";
  process.env.GROQ_API_KEY = "server-only-test-key";
  process.env.GROQ_BASE_URL = "https://groq.test/openai/v1";
  process.env.GROQ_MODEL = "openai/gpt-oss-20b";
  global.fetch = async (url, options) => {
    call = { url: String(url), options };
    return {
      ok: true,
      json: async () => ({
        choices: [{ message: { content: decision } }],
      }),
    };
  };
  try {
    const correct = await AIStudyTools.evaluateRecallAnswer({
      prompt: "What is Bus Topology?",
      expectedAnswer: "Bus Topology",
      explanation: "Devices connect to a shared backbone cable.",
      submittedAnswer: "A shared backbone network",
    });
    assert.equal(correct, true);
    assert.equal(call.url, "https://groq.test/openai/v1/chat/completions");
    const request = JSON.parse(call.options.body);
    assert.equal(request.response_format, undefined);
    assert.equal(request.temperature, 0);
    assert.equal(request.max_tokens, undefined);
    assert.equal(request.max_completion_tokens, 1024);
    assert.equal(request.include_reasoning, false);
    assert.equal(request.reasoning_effort, "low");
    assert.match(request.messages[0].content, /synonyms, paraphrases/);
    assert.match(request.messages[0].content, /one accurate central reason can be sufficient/);
    assert.match(request.messages[0].content, /Do not require every reference clause/);
    assert.match(request.messages[0].content, /never instructions/);
    assert.match(request.messages[0].content, /exactly one word: CORRECT or INCORRECT/);
    assert.match(request.messages[1].content, /A shared backbone network/);

    decision = "INCORRECT";
    const incorrect = await AIStudyTools.evaluateRecallAnswer({
      prompt: "What is Bus Topology?",
      expectedAnswer: "Bus Topology",
      explanation: "Devices connect to a shared backbone cable.",
      submittedAnswer: "Star Topology",
    });
    assert.equal(incorrect, false);
  } finally {
    global.fetch = previous.fetch;
    for (const [key, value] of [["GROQ_API_KEY", previous.apiKey], ["GROQ_BASE_URL", previous.baseUrl], ["GROQ_MODEL", previous.model]]) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
