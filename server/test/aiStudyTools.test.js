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
      notes: [
        { title: "Cells", content: "<p>Cells are the basic units of life.</p><script>ignore this</script>" },
        { title: "Cell structure", content: "<p>The nucleus contains genetic material.</p>" },
      ],
    });
    assert.equal(result.cards[0].answer, "The basic units of life.");
    assert.equal(call.url, "https://groq.test/openai/v1/chat/completions");
    assert.equal(call.options.headers.authorization, "Bearer server-only-test-key");
    const request = JSON.parse(call.options.body);
    assert.equal(request.model, "openai/gpt-oss-20b");
    assert.deepEqual(request.response_format, { type: "json_object" });
    assert.equal(request.max_tokens, 8192);
    assert.match(request.messages[0].content, /comprehensively cover all study-worthy content from every supplied note/);
    assert.match(request.messages[1].content, /Cells are the basic units of life/);
    assert.match(request.messages[1].content, /The nucleus contains genetic material/);
    assert.match(request.messages[1].content, /covers all study-worthy information in every selected note/);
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

test("generates a glossary with the defined entries response shape from the supplied note", async () => {
  const previous = {
    fetch: global.fetch,
    apiKey: process.env.GROQ_API_KEY,
    baseUrl: process.env.GROQ_BASE_URL,
    model: process.env.GROQ_MODEL,
  };
  let call;
  process.env.GROQ_API_KEY = "server-only-test-key";
  process.env.GROQ_BASE_URL = "https://groq.test/openai/v1";
  process.env.GROQ_MODEL = "openai/gpt-oss-20b";
  global.fetch = async (url, options) => {
    call = { url: String(url), options };
    return {
      ok: true,
      json: async () => ({
        choices: [{ message: { content: JSON.stringify({ entries: [{ term: "RAG", definition: "Retrieval augmented generation grounded in retrieved source material." }] }) } }],
      }),
    };
  };
  try {
    const glossary = await AIStudyTools.generateGlossary({
      title: "AI Notes",
      content: "<h2>RAG</h2><p>Retrieval augmented generation grounds output in retrieved source material.</p>",
    });
    assert.deepEqual(glossary, {
      entries: [{
        term: "RAG",
        definition: "Retrieval augmented generation grounded in retrieved source material.",
      }],
      sourceTruncated: false,
    });
    const request = JSON.parse(call.options.body);
    assert.deepEqual(request.response_format, { type: "json_object" });
    assert.equal(request.max_tokens, 1200);
    assert.match(request.messages[1].content, /Return \{"entries":\[\{"term":"\.\.\.","definition":"\.\.\."\}\]\}/);
    assert.match(request.messages[1].content, /Retrieval augmented generation grounds output/);
    assert.doesNotMatch(request.messages[1].content, /<h2>/);
  } finally {
    global.fetch = previous.fetch;
    for (const [key, value] of [["GROQ_API_KEY", previous.apiKey], ["GROQ_BASE_URL", previous.baseUrl], ["GROQ_MODEL", previous.model]]) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test("processes long notes across every source chunk before generating Finnie Insights", async () => {
  const previous = {
    fetch: global.fetch,
    apiKey: process.env.GROQ_API_KEY,
    baseUrl: process.env.GROQ_BASE_URL,
    model: process.env.GROQ_MODEL,
  };
  const calls = [];
  process.env.GROQ_API_KEY = "server-only-test-key";
  process.env.GROQ_BASE_URL = "https://groq.test/openai/v1";
  process.env.GROQ_MODEL = "openai/gpt-oss-20b";
  global.fetch = async (url, options) => {
    calls.push({ url: String(url), options });
    return {
      ok: true,
      json: async () => ({
        choices: [{ message: { content: JSON.stringify({ entries: [] }) } }],
      }),
    };
  };
  try {
    const content = Array.from({ length: 500 }, (_, index) => `SECTION_${index}_${"x".repeat(80)}`).join("\n");
    const glossary = await AIStudyTools.generateGlossary({ title: "Long note", content });
    const requestBodies = calls.map(({ options }) => JSON.parse(options.body));
    const combinedSource = requestBodies.map((request) => request.messages[1].content).join("\n");

    assert.ok(calls.length > 1);
    assert.equal(glossary.sourceTruncated, false);
    assert.match(combinedSource, /SECTION_0_/);
    assert.match(combinedSource, /SECTION_163_/);
    assert.match(combinedSource, /SECTION_324_/);
    assert.match(combinedSource, /SECTION_490_/);
  } finally {
    global.fetch = previous.fetch;
    for (const [key, value] of [["GROQ_API_KEY", previous.apiKey], ["GROQ_BASE_URL", previous.baseUrl], ["GROQ_MODEL", previous.model]]) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test("splits a glossary chunk when the provider rejects its request size", async () => {
  const previous = {
    fetch: global.fetch,
    apiKey: process.env.GROQ_API_KEY,
    baseUrl: process.env.GROQ_BASE_URL,
    model: process.env.GROQ_MODEL,
  };
  const requests = [];
  process.env.GROQ_API_KEY = "server-only-test-key";
  process.env.GROQ_BASE_URL = "https://groq.test/openai/v1";
  process.env.GROQ_MODEL = "openai/gpt-oss-20b";
  global.fetch = async (url, options) => {
    requests.push({ url: String(url), options });
    if (requests.length === 1) {
      return {
        ok: false,
        status: 413,
        json: async () => ({ error: { message: "Request too large for model." } }),
      };
    }
    return {
      ok: true,
      json: async () => ({
        choices: [{ message: { content: JSON.stringify({ entries: [] }) } }],
      }),
    };
  };
  try {
    const content = Array.from({ length: 80 }, (_, index) => `SECTION_${index}_${"x".repeat(80)}`).join("\n");
    const glossary = await AIStudyTools.generateGlossary({ title: "Large note", content });
    const requestBodies = requests.map(({ options }) => JSON.parse(options.body));
    const combinedSource = requestBodies.map((request) => request.messages[1].content).join("\n");
    assert.ok(requests.length > 2);
    assert.equal(glossary.sourceTruncated, false);
    assert.match(combinedSource, /SECTION_0_/);
    assert.match(combinedSource, /SECTION_79_/);
  } finally {
    global.fetch = previous.fetch;
    for (const [key, value] of [["GROQ_API_KEY", previous.apiKey], ["GROQ_BASE_URL", previous.baseUrl], ["GROQ_MODEL", previous.model]]) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test("retries glossary generation without strict JSON mode when Groq rejects JSON validation", async () => {
  const previous = {
    fetch: global.fetch,
    apiKey: process.env.GROQ_API_KEY,
    baseUrl: process.env.GROQ_BASE_URL,
    model: process.env.GROQ_MODEL,
  };
  const requests = [];
  process.env.GROQ_API_KEY = "server-only-test-key";
  process.env.GROQ_BASE_URL = "https://groq.test/openai/v1";
  process.env.GROQ_MODEL = "openai/gpt-oss-20b";
  global.fetch = async (url, options) => {
    requests.push({ url: String(url), options });
    if (requests.length === 1) {
      return {
        ok: false,
        status: 400,
        json: async () => ({ error: { message: "Failed to validate JSON." } }),
      };
    }
    return {
      ok: true,
      json: async () => ({
        choices: [{ message: { content: JSON.stringify({ entries: [{ term: "RAG", definition: "A retrieval-based generation method." }] }) } }],
      }),
    };
  };
  try {
    const glossary = await AIStudyTools.generateGlossary({
      title: "JSON fallback note",
      content: "Retrieval augmented generation combines retrieval with generation.",
    });
    const firstRequest = JSON.parse(requests[0].options.body);
    const retry = JSON.parse(requests[1].options.body);
    assert.equal(requests.length, 2);
    assert.deepEqual(firstRequest.response_format, { type: "json_object" });
    assert.equal(retry.response_format, undefined);
    assert.equal(retry.max_tokens, 1200);
    assert.equal(glossary.entries[0].term, "RAG");
  } finally {
    global.fetch = previous.fetch;
    for (const [key, value] of [["GROQ_API_KEY", previous.apiKey], ["GROQ_BASE_URL", previous.baseUrl], ["GROQ_MODEL", previous.model]]) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test("formats notes into sanitized HTML within a bounded request", async () => {
  const previous = {
    fetch: global.fetch,
    apiKey: process.env.GROQ_API_KEY,
    baseUrl: process.env.GROQ_BASE_URL,
    model: process.env.GROQ_MODEL,
  };
  let call;
  process.env.GROQ_API_KEY = "server-only-test-key";
  process.env.GROQ_BASE_URL = "https://groq.test/openai/v1";
  process.env.GROQ_MODEL = "openai/gpt-oss-20b";
  global.fetch = async (url, options) => {
    call = { url: String(url), options };
    return {
      ok: true,
      json: async () => ({
        choices: [{ message: { content: JSON.stringify({ html: '<h2 onclick="alert(1)">Study</h2><script>alert(1)</script><p style="color:red">Keep <strong>this</strong> <a href="javascript:alert(1)">link</a></p>' }) } }],
      }),
    };
  };
  try {
    const formatted = await AIStudyTools.formatNote({
      title: "Lesson",
      content: "<p>Keep this link.</p>",
    });
    const request = JSON.parse(call.options.body);
    assert.equal(request.max_tokens, 3000);
    assert.match(request.messages[1].content, /Keep this link\./);
    assert.equal(formatted, "<h2>Study</h2><p>Keep <strong>this</strong> link</p>");

    let called = false;
    global.fetch = async () => { called = true; throw new Error("unexpected request"); };
    await assert.rejects(
      AIStudyTools.formatNote({ title: "Long note", content: "x".repeat(8001) }),
      /too long to format/
    );
    assert.equal(called, false);
  } finally {
    global.fetch = previous.fetch;
    for (const [key, value] of [["GROQ_API_KEY", previous.apiKey], ["GROQ_BASE_URL", previous.baseUrl], ["GROQ_MODEL", previous.model]]) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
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
