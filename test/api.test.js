import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from '../server/app.js';

function testConfig(overrides = {}) {
  return {
    llmBaseUrl: 'https://stub.example/v1',
    llmApiKey: 'test-secret-key',
    llmModel: 'test-model',
    ...overrides,
  };
}

async function withServer({ config = testConfig(), upstreamFetch } , run) {
  const server = createServer({ config, upstreamFetch });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  try {
    await run(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

function stubUpstream(content, onRequest) {
  return async (url, options) => {
    const body = JSON.parse(options.body);
    if (onRequest) onRequest(url, body, options);
    return new Response(JSON.stringify({
      choices: [{ message: { role: 'assistant', content } }],
    }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  };
}

test('POST /api/chat returns the reply and expression pair contract with prompt constraints', async () => {
  let capturedBody;
  const upstreamFetch = stubUpstream(JSON.stringify({
    teacherReply: 'Oh, you mean "I went to the cinema yesterday"? What did you watch?',
    expressionPairs: [{ learner: 'I have go to the cinema yesterday', teacher: 'I went to the cinema yesterday' }],
  }), (_url, body) => { capturedBody = body; });

  await withServer({ upstreamFetch }, async (base) => {
    const response = await fetch(`${base}/api/chat`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        scenarioId: 'cafe-order',
        persona: 'female',
        turns: [{ role: 'learner', content: 'I have go to the cinema yesterday' }],
      }),
    });
    assert.equal(response.status, 200);
    const data = await response.json();
    assert.deepEqual(data, {
      teacherReply: 'Oh, you mean "I went to the cinema yesterday"? What did you watch?',
      expressionPairs: [{ learner: 'I have go to the cinema yesterday', teacher: 'I went to the cinema yesterday' }],
    });
  });

  const systemPrompt = capturedBody.messages.find((m) => m.role === 'system').content;
  assert.match(systemPrompt, /B1/);
  assert.match(systemPrompt, /English only/i);
  assert.match(systemPrompt, /Scaffold/i);
  assert.match(systemPrompt, /Correction/i);
  assert.match(systemPrompt, /at most one/i);
  assert.match(systemPrompt, /teacherReply/i);
  assert.match(systemPrompt, /expressionPairs/i);
});

test('sends only the scenario plus the last 10 turns upstream and never leaks the key', async () => {
  let capturedBody;
  let capturedAuth;
  const upstreamFetch = stubUpstream(
    JSON.stringify({ teacherReply: 'Great! Would you like it hot or iced?', expressionPairs: [] }),
    (_url, body, options) => { capturedBody = body; capturedAuth = options.headers.authorization; },
  );
  const turns = Array.from({ length: 20 }, (_, index) => ({
    role: index % 2 === 0 ? 'learner' : 'teacher',
    content: `turn number ${index + 1}`,
  }));
  turns[turns.length - 1] = { role: 'learner', content: 'I would like a latte, please' };

  let responseBody;
  await withServer({ upstreamFetch }, async (base) => {
    const response = await fetch(`${base}/api/chat`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ scenarioId: 'cafe-order', persona: 'female', turns }),
    });
    assert.equal(response.status, 200);
    responseBody = await response.text();
  });

  assert.equal(capturedAuth, 'Bearer test-secret-key');
  assert.equal(capturedBody.messages.length, 11);
  assert.equal(capturedBody.messages[10].content, 'I would like a latte, please');
  assert.match(capturedBody.messages[0].content, /coffee|barista|Bean & Brew/i);
  assert.doesNotMatch(responseBody, /test-secret-key/);
});

test('scaffold turns stay English-only and produce no expression pairs', async () => {
  const upstreamFetch = stubUpstream(JSON.stringify({
    teacherReply: 'You can say "oat milk". Try: "I\'d like a latte with oat milk, please."',
    expressionPairs: [],
  }));

  await withServer({ upstreamFetch }, async (base) => {
    const response = await fetch(`${base}/api/chat`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        scenarioId: 'cafe-order',
        persona: 'male',
        turns: [{ role: 'learner', content: '我不知道燕麦奶怎么说' }],
      }),
    });
    assert.equal(response.status, 200);
    const data = await response.json();
    assert.deepEqual(data.expressionPairs, []);
    assert.doesNotMatch(data.teacherReply, /[\u3400-\u9fff]/);
  });
});

test('drops expression pairs that contain Chinese glosses', async () => {
  const upstreamFetch = stubUpstream(JSON.stringify({
    teacherReply: 'Oh, you mean "I went there yesterday"? Why did you go?',
    expressionPairs: [
      { learner: 'I have go there yesterday', teacher: 'I went there yesterday' },
      { learner: 'I have go there yesterday', teacher: '我昨天去了那里' },
    ],
  }));

  await withServer({ upstreamFetch }, async (base) => {
    const response = await fetch(`${base}/api/chat`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        scenarioId: 'cafe-order',
        turns: [{ role: 'learner', content: 'I have go there yesterday' }],
      }),
    });
    const data = await response.json();
    assert.deepEqual(data.expressionPairs, [
      { learner: 'I have go there yesterday', teacher: 'I went there yesterday' },
    ]);
  });
});

test('returns readable errors for missing key and broken upstream responses', async () => {
  await withServer({ config: testConfig({ llmApiKey: '' }), upstreamFetch: stubUpstream('{}') }, async (base) => {
    const response = await fetch(`${base}/api/chat`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ scenarioId: 'cafe-order', turns: [{ role: 'learner', content: 'hello' }] }),
    });
    assert.equal(response.status, 503);
    assert.match((await response.json()).error, /LLM_API_KEY/);
  });

  await withServer({ upstreamFetch: async () => new Response('not json', { status: 200 }) }, async (base) => {
    const response = await fetch(`${base}/api/chat`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ scenarioId: 'cafe-order', turns: [{ role: 'learner', content: 'hello' }] }),
    });
    assert.equal(response.status, 502);
    assert.match((await response.json()).error, /格式不正确/);
  });

  await withServer({ upstreamFetch: async () => { throw new Error('network down'); } }, async (base) => {
    const response = await fetch(`${base}/api/chat`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ scenarioId: 'cafe-order', turns: [{ role: 'learner', content: 'hello' }] }),
    });
    assert.equal(response.status, 502);
    assert.match((await response.json()).error, /无法连接/);
  });

  await withServer({ upstreamFetch: async () => new Response(null, { status: 429 }) }, async (base) => {
    const response = await fetch(`${base}/api/chat`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ scenarioId: 'cafe-order', turns: [{ role: 'learner', content: 'hello' }] }),
    });
    assert.equal(response.status, 502);
    assert.match((await response.json()).error, /429/);
  });
});

test('rejects Chinese teacher replies and drops pairs with no actual correction', async () => {
  const chineseReply = stubUpstream(JSON.stringify({
    teacherReply: '很好，你想喝点什么？',
    expressionPairs: [],
  }));
  await withServer({ upstreamFetch: chineseReply }, async (base) => {
    const response = await fetch(`${base}/api/chat`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ scenarioId: 'cafe-order', turns: [{ role: 'learner', content: 'hello' }] }),
    });
    assert.equal(response.status, 502);
    assert.match((await response.json()).error, /格式不正确/);
  });

  const unchangedPair = stubUpstream(JSON.stringify({
    teacherReply: 'Nice! Would you like anything else?',
    expressionPairs: [{ learner: 'I would like a latte, please', teacher: 'I would like a latte, please' }],
  }));
  await withServer({ upstreamFetch: unchangedPair }, async (base) => {
    const response = await fetch(`${base}/api/chat`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ scenarioId: 'cafe-order', turns: [{ role: 'learner', content: 'I would like a latte, please' }] }),
    });
    assert.equal(response.status, 200);
    assert.deepEqual((await response.json()).expressionPairs, []);
  });
});
