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

test('uses browser provider config over .env for OpenAI-compatible vendors', async () => {
  let capturedUrl;
  let capturedBody;
  let capturedAuth;
  const upstreamFetch = stubUpstream(
    JSON.stringify({ teacherReply: 'Great! Hot or iced?', expressionPairs: [] }),
    (url, body, options) => { capturedUrl = url; capturedBody = body; capturedAuth = options.headers.authorization; },
  );

  await withServer({ upstreamFetch }, async (base) => {
    const response = await fetch(`${base}/api/chat`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        scenarioId: 'cafe-order',
        provider: {
          providerId: 'deepseek',
          protocol: 'openai',
          baseUrl: 'https://api.deepseek.com/v1',
          apiKey: 'browser-deepseek-key',
          model: 'deepseek-chat',
        },
        turns: [{ role: 'learner', content: 'I would like a latte' }],
      }),
    });
    assert.equal(response.status, 200);
    const responseText = await response.text();
    assert.doesNotMatch(responseText, /browser-deepseek-key/);
  });

  assert.equal(capturedUrl, 'https://api.deepseek.com/v1/chat/completions');
  assert.equal(capturedAuth, 'Bearer browser-deepseek-key');
  assert.equal(capturedBody.model, 'deepseek-chat');
});

test('speaks Anthropic Messages protocol and normalizes its text blocks', async () => {
  let capturedUrl;
  let capturedBody;
  let capturedHeaders;
  const upstreamFetch = async (url, options) => {
    capturedUrl = url;
    capturedBody = JSON.parse(options.body);
    capturedHeaders = options.headers;
    return new Response(JSON.stringify({
      content: [{ type: 'text', text: JSON.stringify({ teacherReply: 'Nice! What size?', expressionPairs: [] }) }],
    }), { status: 200, headers: { 'content-type': 'application/json' } });
  };

  await withServer({ upstreamFetch }, async (base) => {
    const response = await fetch(`${base}/api/chat`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        scenarioId: 'cafe-order',
        provider: {
          providerId: 'anthropic',
          protocol: 'anthropic',
          baseUrl: 'https://api.anthropic.com/v1',
          apiKey: 'browser-claude-key',
          model: 'claude-sonnet-4-5',
        },
        turns: [
          { role: 'teacher', content: 'Hi there, what can I get for you today?' },
          { role: 'learner', content: 'I want a coffee' },
        ],
      }),
    });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).teacherReply, 'Nice! What size?');
  });

  assert.equal(capturedUrl, 'https://api.anthropic.com/v1/messages');
  assert.equal(capturedHeaders['x-api-key'], 'browser-claude-key');
  assert.equal(capturedHeaders['anthropic-version'], '2023-06-01');
  assert.equal(capturedBody.model, 'claude-sonnet-4-5');
  assert.equal(capturedBody.messages[0].role, 'user');
  assert.equal(capturedBody.output_config.format.type, 'json_schema');
  assert.match(capturedBody.system, /B1/);
});

test('rejects unsafe base URLs and missing browser keys', async () => {
  let unsafe;
  await withServer({ upstreamFetch: stubUpstream('{}') }, async (base) => {
    const response = await fetch(`${base}/api/chat`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        scenarioId: 'cafe-order',
        provider: { providerId: 'custom', baseUrl: 'http://192.168.1.10/v1', apiKey: 'k', model: 'm' },
        turns: [{ role: 'learner', content: 'hello' }],
      }),
    });
    unsafe = { status: response.status, body: await response.json() };
  });
  assert.equal(unsafe.status, 400);
  assert.match(unsafe.body.error, /https:\/\//);

  let missingKey;
  await withServer({ config: testConfig({ llmApiKey: '' }), upstreamFetch: stubUpstream('{}') }, async (base) => {
    const response = await fetch(`${base}/api/chat`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        scenarioId: 'cafe-order',
        provider: { providerId: 'openai', baseUrl: 'https://api.openai.com/v1', apiKey: '', model: 'gpt-4o-mini' },
        turns: [{ role: 'learner', content: 'hello' }],
      }),
    });
    missingKey = { status: response.status, body: await response.json() };
  });
  assert.equal(missingKey.status, 400);
  assert.match(missingKey.body.error, /API Key/);
});

test('tolerates wrapped or slightly malformed JSON on later turns', async () => {
  const secondTurn = [
    { role: 'teacher', content: 'Hi there, welcome to Bean & Brew! What can I get for you today?' },
    { role: 'learner', content: 'I want a latte' },
    { role: 'teacher', content: "I'd like a latte, please. Would you like it hot or iced?" },
    { role: 'learner', content: 'Hot, please' },
  ];
  const cases = [
    {
      content: 'Sure, here is the next turn:\n```json\n{"teacherReply": "Great! Anything to eat with that?", "expressionPairs": []}\n```',
      expected: 'Great! Anything to eat with that?',
    },
    {
      content: '{"teacherReply": "Great! Anything to eat with that?", "expressionPairs": [],}',
      expected: 'Great! Anything to eat with that?',
    },
    {
      content: '{"teacherReply": "Great! Anything\nto eat with that?", "expressionPairs": []}\n{"teacherReply": "ignore this second object"}',
      expected: 'Great! Anything\nto eat with that?',
    },
  ];

  for (const { content, expected } of cases) {
    await withServer({ upstreamFetch: stubUpstream(content) }, async (base) => {
      const response = await fetch(`${base}/api/chat`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ scenarioId: 'cafe-order', turns: secondTurn }),
      });
      assert.equal(response.status, 200);
      assert.equal((await response.json()).teacherReply, expected);
    });
  }
});

test('GET /api/catalog exposes current per-vendor model choices', async () => {
  await withServer({}, async (base) => {
    const response = await fetch(`${base}/api/catalog`);
    assert.equal(response.status, 200);
    const { providers } = await response.json();
    assert.equal(providers.length, 16);
    const byId = Object.fromEntries(providers.map((provider) => [provider.id, provider]));
    assert.equal(byId.deepseek.defaultModel, 'deepseek-flash');
    assert.ok(byId.deepseek.suggestedModels.includes('deepseek-v4-pro'));
    assert.ok(!byId.deepseek.suggestedModels.includes('deepseek-chat'));
    assert.ok(byId.gemini.suggestedModels.every((model) => !/^gemini-2\./.test(model)));
    assert.ok(byId.kimi.suggestedModels.every((model) => model.startsWith('kimi-k3')));
    assert.ok(byId.anthropic.suggestedModels.includes('claude-sonnet-5-6'));
    assert.ok(byId.ark.suggestedModels.length > 0);
  });
});

test('explains why a model reply was rejected', async () => {
  const turns = [{ role: 'learner', content: 'I want a latte' }];

  await withServer(
    { upstreamFetch: stubUpstream(JSON.stringify({ teacherReply: '很好，你想加什么？', expressionPairs: [] })) },
    async (base) => {
      const response = await fetch(`${base}/api/chat`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ scenarioId: 'cafe-order', turns }),
      });
      assert.equal(response.status, 502);
      assert.match((await response.json()).error, /老师回复混入中文/);
    },
  );

  await withServer(
    { upstreamFetch: stubUpstream('I cannot output JSON today') },
    async (base) => {
      const response = await fetch(`${base}/api/chat`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ scenarioId: 'cafe-order', turns }),
      });
      assert.equal(response.status, 502);
      assert.match((await response.json()).error, /未能解析 JSON/);
    },
  );
});

test('POST /api/models fetches and normalizes the vendor model list', async () => {
  let capturedUrl;
  let capturedAuth;
  const upstreamFetch = async (url, options) => {
    capturedUrl = url;
    capturedAuth = options.headers.authorization;
    return new Response(
      JSON.stringify({ data: [{ id: 'z-model' }, { id: 'a-model' }, { id: 'a-model' }] }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    );
  };

  await withServer({ upstreamFetch }, async (base) => {
    const response = await fetch(`${base}/api/models`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        provider: {
          providerId: 'deepseek',
          baseUrl: 'https://api.deepseek.com/v1',
          apiKey: 'sk-list-test',
          model: 'deepseek-flash',
        },
      }),
    });
    assert.equal(response.status, 200);
    assert.deepEqual((await response.json()).models, ['a-model', 'z-model']);
  });

  assert.equal(capturedUrl, 'https://api.deepseek.com/v1/models');
  assert.equal(capturedAuth, 'Bearer sk-list-test');
});

test('POST /api/models rejects unsafe base URLs and missing keys', async () => {
  await withServer({}, async (base) => {
    const unsafe = await fetch(`${base}/api/models`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        provider: { providerId: 'custom', baseUrl: 'http://192.168.1.10/v1', apiKey: 'k' },
      }),
    });
    assert.equal(unsafe.status, 400);
    assert.match((await unsafe.json()).error, /https:\/\//);

    const missingKey = await fetch(`${base}/api/models`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ provider: { providerId: 'openai' } }),
    });
    assert.equal(missingKey.status, 400);
    assert.match((await missingKey.json()).error, /API Key/);

    const unsupported = await fetch(`${base}/api/models`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        provider: { providerId: 'custom', baseUrl: 'https://example.com/v1', apiKey: 'k' },
      }),
    });
    assert.equal(unsupported.status, 502);
  });
});

test('requests native JSON mode and falls back when a vendor rejects response_format', async () => {
  let call = 0;
  const bodies = [];
  const upstreamFetch = async (_url, options) => {
    const body = JSON.parse(options.body);
    bodies.push(body);
    call += 1;
    if (call === 1) {
      return new Response(JSON.stringify({ error: { message: 'response_format is not supported' } }), {
        status: 400,
        headers: { 'content-type': 'application/json' },
      });
    }
    return new Response(
      JSON.stringify({
        choices: [{ message: { role: 'assistant', content: '{"teacherReply": "Sure! Anything else?", "expressionPairs": []}' } }],
      }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    );
  };

  await withServer({ upstreamFetch }, async (base) => {
    const response = await fetch(`${base}/api/chat`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        scenarioId: 'cafe-order',
        turns: [{ role: 'learner', content: 'I want a cappuccino' }],
      }),
    });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).teacherReply, 'Sure! Anything else?');
  });

  assert.deepEqual(bodies[0].response_format, { type: 'json_object' });
  assert.equal(bodies[1].response_format, undefined);
});

test('recovers when a model replies in plain English instead of JSON', async () => {
  let call = 0;
  const upstreamFetch = async (_url, options) => {
    call += 1;
    const content =
      call === 1
        ? 'Great choice! A more natural way to order is "Could I have a cappuccino, please?"'
        : JSON.stringify({
            teacherReply: 'Great choice! Could I have a cappuccino, please? Anything to eat?',
            expressionPairs: [
              { learner: 'I want a cappuccino', teacher: 'Could I have a cappuccino, please?' },
            ],
          });
    return new Response(
      JSON.stringify({ choices: [{ message: { role: 'assistant', content } }] }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    );
  };

  await withServer({ upstreamFetch }, async (base) => {
    const response = await fetch(`${base}/api/chat`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        scenarioId: 'cafe-order',
        turns: [
          { role: 'teacher', content: 'Hi there, what can I get for you today?' },
          { role: 'learner', content: 'I want a cappuccino' },
        ],
      }),
    });
    assert.equal(response.status, 200);
    const data = await response.json();
    assert.match(data.teacherReply, /cappuccino/);
    assert.equal(data.expressionPairs.length, 1);
  });

  assert.equal(call, 2);
});
