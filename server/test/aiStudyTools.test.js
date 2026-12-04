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
    assert.equal(request.max_completion_tokens, 8192);
    assert.equal(request.max_tokens, undefined);
    assert.equal(request.include_reasoning, false);
    assert.equal(request.reasoning_effort, "low");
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

test("chooses mock exam formats from the selected notes instead of forcing every format", async () => {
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
        choices: [{
          message: {
            content: JSON.stringify({
              questions: [{
                type: "Problem Solving",
                prompt: "Calculate the total using the supplied formula.",
                answer: "42",
                explanation: "Substitute the note's values into the formula.",
              }],
            }),
          },
        }],
      }),
    };
  };
  try {
    const result = await AIStudyTools.generateStudyMaterial({
      type: "mock-exams",
      title: "Math exam",
      subjectName: "Mathematics",
      notes: [{ title: "Linear formula", content: "Use y = 2x. When x = 21, y = 42." }],
      totalQuestions: 1,
    });
    const request = JSON.parse(call.options.body);
    const task = request.messages[1].content;

    assert.equal(result.questions[0].type, "Problem Solving");
    assert.match(task, /choose only the question formats that genuinely suit their content/i);
    assert.match(task, /smallest useful set of formats/i);
    assert.match(task, /Never include a format merely for variety or use every format by default/i);
    assert.match(task, /Problem Solving only when the notes provide formulas, rules, or procedures/i);
    assert.match(task, /include Problem Solving when the selected notes support it/i);
  } finally {
    global.fetch = previous.fetch;
    for (const [key, value] of [["GROQ_API_KEY", previous.apiKey], ["GROQ_BASE_URL", previous.baseUrl], ["GROQ_MODEL", previous.model]]) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test("retries rejected flashcard JSON mode without response-format constraints", async () => {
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
    const request = JSON.parse(options.body);
    requests.push(request);
    if (requests.length === 1) {
      return {
        ok: false,
        status: 400,
        json: async () => ({ error: { message: "Invalid response_format." } }),
      };
    }
    return {
      ok: true,
      json: async () => ({
        choices: [{
          message: {
            content: JSON.stringify({
              cards: [{ question: "What is a cell?", answer: "The basic unit of life." }],
            }),
          },
        }],
      }),
    };
  };
  try {
    const result = await AIStudyTools.generateStudyMaterial({
      type: "flashcards",
      title: "Cell cards",
      notes: [{ title: "Cells", content: "<p>A cell is the basic unit of life.</p>" }],
    });

    assert.equal(result.cards.length, 1);
    assert.deepEqual(requests[0].response_format, { type: "json_object" });
    assert.equal(requests[1].response_format, undefined);
    assert.equal(requests[1].max_completion_tokens, 8192);
  } finally {
    global.fetch = previous.fetch;
    for (const [key, value] of [["GROQ_API_KEY", previous.apiKey], ["GROQ_BASE_URL", previous.baseUrl], ["GROQ_MODEL", previous.model]]) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test("splits oversized flashcard notes into source-grounded sections after a 413 response", async () => {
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
    const request = JSON.parse(options.body);
    requests.push(request);
    const prompt = request.messages[1].content;
    if (prompt.length > 18000) {
      return {
        ok: false,
        status: 413,
        json: async () => ({ error: { message: "Request too large for model." } }),
      };
    }
    const section = prompt.includes("SECTION_A") ? "A" : "B";
    return {
      ok: true,
      json: async () => ({
        choices: [{
          message: {
            content: JSON.stringify({
              cards: [{
                question: `What is the key idea in section ${section}?`,
                answer: `Section ${section}.`,
              }],
            }),
          },
        }],
      }),
    };
  };
  try {
    const result = await AIStudyTools.generateStudyMaterial({
      type: "flashcards",
      title: "Long lesson cards",
      notes: [{
        title: "Long lesson",
        content: `<p>SECTION_A: ${"alpha ".repeat(2000)}</p><p>SECTION_B: ${"beta ".repeat(2000)}</p>`,
      }],
    });

    assert.equal(requests.length, 3);
    assert.deepEqual(result.cards.map((card) => card.answer), ["Section A.", "Section B."]);
    assert.ok(requests.some((request) => request.messages[1].content.includes("SECTION_A")));
    assert.ok(requests.some((request) => request.messages[1].content.includes("SECTION_B")));
  } finally {
    global.fetch = previous.fetch;
    for (const [key, value] of [["GROQ_API_KEY", previous.apiKey], ["GROQ_BASE_URL", previous.baseUrl], ["GROQ_MODEL", previous.model]]) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test("counts and generates matching glossary batches from the exact source section", async () => {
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
      json: async () => ({
        choices: [{
          message: {
            content: JSON.stringify({
              entries: [
                { term: "Second section", definition: "Its definition." },
                { term: "Social media", definition: "For example, reviewing engagement trends." },
              ],
            }),
          },
        }],
      }),
    };
  };
  try {
    const content = `<p>FIRST_SECTION ${"a".repeat(5100)} SECOND_SECTION</p>`;
    assert.equal(AIStudyTools.getGlossaryBatchCount(content), 2);

    const result = await AIStudyTools.generateGlossaryBatch({ title: "Long note", content, batchIndex: 1 });
    assert.deepEqual(result.entries, [{ term: "Second section", definition: "Its definition." }]);
    assert.doesNotMatch(request.messages[1].content, /FIRST_SECTION/);
    assert.match(request.messages[1].content, /SECOND_SECTION/);
    assert.match(request.messages[1].content, /Do not create pairs from examples/i);
  } finally {
    global.fetch = previous.fetch;
    for (const [key, value] of [["GROQ_API_KEY", previous.apiKey], ["GROQ_BASE_URL", previous.baseUrl], ["GROQ_MODEL", previous.model]]) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test("generates teacher-style Recall Rush questions from the complete saved note", async () => {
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
        choices: [{
          message: {
            content: JSON.stringify({
              questions: [{
                type: "Identification",
                prompt: "What type of network connects devices within a limited local area?",
                answer: "Local Area Network (LAN).",
                explanation: "The note describes a LAN as connecting devices within a limited local area.",
              }],
            }),
          },
        }],
      }),
    };
  };
  try {
    const result = await AIStudyTools.generateRecallQuestions({
      title: "Network types",
      content: "<h2>LAN</h2><p>A local area network connects devices in a limited local area.</p><script>ignore this</script>",
    });
    assert.equal(result.length, 1);
    assert.equal(result[0].type, "Identification");
    assert.equal(call.url, "https://groq.test/openai/v1/chat/completions");
    const request = JSON.parse(call.options.body);
    assert.deepEqual(request.response_format, { type: "json_object" });
    assert.match(request.messages[0].content, /analyze the entire supplied note/i);
    assert.match(request.messages[0].content, /experienced classroom teacher/i);
    assert.match(request.messages[0].content, /What type of example is this/i);
    assert.match(request.messages[1].content, /Identification, Enumeration, True or False/);
    assert.match(request.messages[1].content, /Network types/);
    assert.match(request.messages[1].content, /A local area network connects devices/);
    assert.doesNotMatch(request.messages[1].content, /ignore this/);
  } finally {
    global.fetch = previous.fetch;
    for (const [key, value] of [["GROQ_API_KEY", previous.apiKey], ["GROQ_BASE_URL", previous.baseUrl], ["GROQ_MODEL", previous.model]]) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test("accepts only Identification, Enumeration, and True or False question banks", () => {
  for (const type of ["Identification", "Enumeration", "True or False"]) {
    assert.equal(AIStudyTools.isRecallQuestionBankCompatible([{ type }]), true);
  }
  for (const type of ["Classification", "Understanding", "Application"]) {
    assert.equal(AIStudyTools.isRecallQuestionBankCompatible([{ type }]), false);
  }
});

test("retries weak example prompts and generates a valid True or False item", async () => {
  const previous = {
    fetch: global.fetch,
    apiKey: process.env.GROQ_API_KEY,
    baseUrl: process.env.GROQ_BASE_URL,
    model: process.env.GROQ_MODEL,
  };
  let callCount = 0;
  process.env.GROQ_API_KEY = "server-only-test-key";
  process.env.GROQ_BASE_URL = "https://groq.test/openai/v1";
  process.env.GROQ_MODEL = "openai/gpt-oss-20b";
  global.fetch = async () => {
    callCount += 1;
    const prompt = callCount === 1
      ? "What type of example is this?"
      : "A LAN connects devices within a limited local area.";
    return {
      ok: true,
      json: async () => ({
        choices: [{
          message: {
            content: JSON.stringify({
              questions: [{
                type: callCount === 1 ? "Identification" : "True or False",
                prompt,
                answer: "True",
                explanation: "The note defines a LAN as connecting devices within a limited local area.",
              }],
            }),
          },
        }],
      }),
    };
  };
  try {
    const questions = await AIStudyTools.generateRecallQuestions({
      title: "Network types",
      content: "A LAN connects devices within a limited local area.",
    });
    assert.equal(callCount, 2);
    assert.equal(questions[0].type, "True or False");
    assert.equal(questions[0].answer, "True");
  } finally {
    global.fetch = previous.fetch;
    for (const [key, value] of [["GROQ_API_KEY", previous.apiKey], ["GROQ_BASE_URL", previous.baseUrl], ["GROQ_MODEL", previous.model]]) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test("rejects True or False answers other than exact boolean values", async () => {
  const previous = {
    fetch: global.fetch,
    apiKey: process.env.GROQ_API_KEY,
    baseUrl: process.env.GROQ_BASE_URL,
    model: process.env.GROQ_MODEL,
  };
  let callCount = 0;
  process.env.GROQ_API_KEY = "server-only-test-key";
  process.env.GROQ_BASE_URL = "https://groq.test/openai/v1";
  process.env.GROQ_MODEL = "openai/gpt-oss-20b";
  global.fetch = async () => {
    callCount += 1;
    return {
      ok: true,
      json: async () => ({
        choices: [{
          message: {
            content: JSON.stringify({
              questions: [{
                type: "True or False",
                prompt: "A LAN connects devices within a limited local area.",
                answer: "True.",
                explanation: "The note defines a LAN as connecting devices within a limited local area.",
              }],
            }),
          },
        }],
      }),
    };
  };
  try {
    await assert.rejects(
      AIStudyTools.generateRecallQuestions({
        title: "Network types",
        content: "A LAN connects devices within a limited local area.",
      }),
      (error) => error.code === "AI_INVALID_OUTPUT",
    );
    assert.equal(callCount, 2);
  } finally {
    global.fetch = previous.fetch;
    for (const [key, value] of [["GROQ_API_KEY", previous.apiKey], ["GROQ_BASE_URL", previous.baseUrl], ["GROQ_MODEL", previous.model]]) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test("generates more than ten Recall Rush questions when the note supports them", async () => {
  const previous = {
    fetch: global.fetch,
    apiKey: process.env.GROQ_API_KEY,
    baseUrl: process.env.GROQ_BASE_URL,
    model: process.env.GROQ_MODEL,
  };
  let request;
  let callCount = 0;
  process.env.GROQ_API_KEY = "server-only-test-key";
  process.env.GROQ_BASE_URL = "https://groq.test/openai/v1";
  process.env.GROQ_MODEL = "openai/gpt-oss-20b";
  global.fetch = async (url, options) => {
    callCount += 1;
    request = JSON.parse(options.body);
    return {
      ok: true,
      json: async () => ({
        choices: [{
          message: {
            content: JSON.stringify({
              questions: Array.from({ length: 12 }, (_, index) => ({
                type: "Identification",
                prompt: `Identify supported concept ${index + 1}.`,
                answer: `Concept ${index + 1}.`,
                explanation: `The note supports concept ${index + 1}.`,
              })),
            }),
          },
        }],
      }),
    };
  };
  try {
    const source = "concept ".repeat(600);
    const result = await AIStudyTools.generateRecallQuestions({
      title: "Detailed lesson",
      content: `<p>${source}</p>`,
    });

    assert.equal(result.length, 12);
    assert.equal(callCount, 1);
    assert.match(request.messages[1].content, /generate up to 12 distinct/i);
    assert.ok(request.messages[1].content.endsWith(source.trim()));
    assert.equal(request.max_tokens, 5400);
  } finally {
    global.fetch = previous.fetch;
    for (const [key, value] of [["GROQ_API_KEY", previous.apiKey], ["GROQ_BASE_URL", previous.baseUrl], ["GROQ_MODEL", previous.model]]) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test("splits Recall Rush sections further when the provider rejects oversized chunks", async () => {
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
    const request = JSON.parse(options.body);
    requests.push(request);
    const prompt = request.messages[1].content;
    const source = prompt.split(/\n(?:Complete note|Note section):\n/).pop();
    if (source.length > 1000) {
      return {
        ok: false,
        status: 413,
        json: async () => ({ error: { message: "Request too large for model." } }),
      };
    }
    const section = source.includes("SECTION_A") ? "A" : "B";
    return {
      ok: true,
      json: async () => ({
        choices: [{
          message: {
            content: JSON.stringify({
              questions: [{
                type: "Identification",
                prompt: `Identify the key idea in section ${section}.`,
                answer: `Section ${section}.`,
                explanation: `The note's section ${section} describes this idea.`,
              }],
            }),
          },
        }],
      }),
    };
  };
  try {
    const questions = await AIStudyTools.generateRecallQuestions({
      title: "Long lesson",
      content: `<p>SECTION_A: ${"alpha ".repeat(2000)}</p><p>SECTION_B: ${"beta ".repeat(2000)}</p>`,
    });

    assert.ok(requests.length > 3);
    assert.ok(requests.some((request) => {
      const source = request.messages[1].content.split(/\n(?:Complete note|Note section):\n/).pop();
      return source.length > 1000;
    }));
    assert.ok(requests.some((request) => {
      const source = request.messages[1].content.split(/\n(?:Complete note|Note section):\n/).pop();
      return source.length <= 1000;
    }));
    assert.equal(questions.length, 2);
    assert.match(questions[0].prompt + questions[1].prompt, /section A/i);
    assert.match(questions[0].prompt + questions[1].prompt, /section B/i);
    assert.ok(requests.some((request) => request.messages[1].content.includes("SECTION_A")));
    assert.ok(requests.some((request) => request.messages[1].content.includes("SECTION_B")));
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
    assert.match(request.messages[1].content, /Keep each term concise and label-like.*main idea from the notes/);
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

test("generates teacher-style, specific concepts grounded in the selected note", async () => {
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
        choices: [{
          message: {
            content: JSON.stringify({
              glossary: [{ term: "Router", definition: "A device that moves data between networks." }],
              keyConcepts: [{
                title: "How a router moves data between networks",
                detail: "A router connects separate networks and forwards data between them. For example, it helps devices on a home network reach services on the internet.",
              }],
            }),
          },
        }],
      }),
    };
  };
  try {
    const guide = await AIStudyTools.generateStudyGuide({
      title: "Fundamentals",
      content: "<p>A router connects separate networks and forwards data between them.</p>",
    });

    assert.equal(guide.keyConcepts[0].title, "How a router moves data between networks");
    const request = JSON.parse(call.options.body);
    assert.match(request.messages[0].content, /patient subject teacher/i);
    assert.match(request.messages[1].content, /do not merely turn its headings into a summary/i);
    assert.match(request.messages[1].content, /Avoid generic titles such as "Introduction to/i);
    assert.match(request.messages[1].content, /how or why it works in 2-4 clear, student-friendly sentences/i);
    assert.match(request.messages[1].content, /A router connects separate networks/);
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
    assert.match(request.messages[0].content, /benefit of the doubt for minor omissions/);
    assert.match(request.messages[0].content, /one accurate central reason can be sufficient/);
    assert.match(request.messages[0].content, /at least about two-thirds of the requested items/);
    assert.match(request.messages[0].content, /six of seven/);
    assert.match(request.messages[0].content, /programming.*R Programming/);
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
