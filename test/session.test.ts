import test from 'node:test';
import assert from 'node:assert/strict';
import { initialSessionState, reduceSession } from '../src/session/reducer.ts';
import { providerBadgeFor, providerPayloadFor } from '../src/session/selectors.ts';
import type {
  Catalog,
  Effect,
  ExpressionPair,
  ProviderConfig,
  SessionAction,
  SessionState,
} from '../src/session/types.ts';

const catalog: Catalog = {
  personas: [
    { id: 'female', label: '女老师', description: '温和', image: '/assets/teacher-female.png' },
    { id: 'male', label: '男老师', description: '帅气', image: '/assets/teacher-male.png' },
  ],
  scenarios: [
    {
      id: 'cafe-order',
      title: '咖啡店点单',
      tagline: '点一杯拿铁',
      openingLine: 'Hi there, what can I get for you today?',
    },
    {
      id: 'hotel-checkin',
      title: '酒店入住',
      tagline: '办理入住',
      openingLine: 'Good evening, welcome to the hotel.',
    },
  ],
  providers: [
    {
      id: 'openai',
      name: 'OpenAI',
      group: '国际主流',
      protocol: 'openai',
      baseUrl: 'https://api.openai.com/v1',
      defaultModel: 'gpt-4o-mini',
    },
    {
      id: 'anthropic',
      name: 'Anthropic Claude',
      group: '国际主流',
      protocol: 'anthropic',
      baseUrl: 'https://api.anthropic.com/v1',
      defaultModel: 'claude-sonnet-4-5',
    },
    {
      id: 'deepseek',
      name: 'DeepSeek 深度求索',
      group: '国内主流',
      protocol: 'openai',
      baseUrl: 'https://api.deepseek.com/v1',
      defaultModel: 'deepseek-chat',
      suggestedModels: ['deepseek-chat'],
    },
    {
      id: 'ollama',
      name: '本地 Ollama',
      group: '自定义 / 本地',
      protocol: 'openai',
      baseUrl: 'http://127.0.0.1:11434/v1',
      defaultModel: 'llama3.2',
      keyOptional: true,
    },
  ],
};

const female = catalog.personas[0]!;
const cafe = catalog.scenarios[0]!;
const hotel = catalog.scenarios[1]!;

function apply(state: SessionState, action: SessionAction): SessionState {
  return reduceSession(state, action).state;
}

function loaded(options: { providerConfig?: ProviderConfig | null; envHasKey?: boolean } = {}): SessionState {
  return apply(initialSessionState, {
    type: 'catalogLoaded',
    catalog,
    envHasKey: options.envHasKey ?? false,
    providerConfig: options.providerConfig ?? null,
  });
}

function inChat(options: { providerConfig?: ProviderConfig | null; envHasKey?: boolean } = {}): SessionState {
  let state = loaded(options);
  state = apply(state, { type: 'personaSelected', personaId: 'female' });
  state = apply(state, { type: 'scenarioSelected', scenarioId: 'cafe-order' });
  return state;
}

function sendFlow(state: SessionState, text: string): { state: SessionState; effects: Effect[] } {
  let current = apply(state, { type: 'transcriptChanged', text });
  const result = reduceSession(current, { type: 'sendRequested' });
  current = result.state;
  return { state: current, effects: result.effects };
}

test('catalog load, persona choice and scenario entry follow the views', () => {
  assert.equal(initialSessionState.view, 'persona');
  assert.equal(initialSessionState.phase, 'idle');

  let state = loaded({ envHasKey: true });
  assert.equal(state.view, 'persona');
  assert.equal(state.envHasKey, true);
  assert.deepEqual(state.turns, []);

  const personaResult = reduceSession(state, { type: 'personaSelected', personaId: 'female' });
  assert.equal(personaResult.state.personaId, 'female');
  assert.equal(personaResult.state.view, 'scenarios');
  assert.deepEqual(personaResult.effects, [{ type: 'cancelSpeech' }]);

  state = personaResult.state;
  const scenarioResult = reduceSession(state, { type: 'scenarioSelected', scenarioId: 'cafe-order' });
  state = scenarioResult.state;
  assert.equal(state.view, 'chat');
  assert.equal(state.scenarioId, 'cafe-order');
  assert.deepEqual(state.turns, [{ role: 'teacher', content: cafe.openingLine }]);
  assert.deepEqual(state.pairs, []);
  assert.equal(state.phase, 'idle');
  assert.equal(state.transcript, '');
  assert.equal(state.status.text, '老师已开口，点「说英语」开始回答。');
  assert.deepEqual(scenarioResult.effects, [
    { type: 'speak', text: cafe.openingLine, personaId: 'female' },
  ]);

  const unknownPersona = reduceSession(state, { type: 'personaSelected', personaId: 'nobody' });
  assert.equal(unknownPersona.state, state);
  assert.deepEqual(unknownPersona.effects, []);

  const unknownScenario = reduceSession(state, { type: 'scenarioSelected', scenarioId: 'nope' });
  assert.equal(unknownScenario.state, state);
});

test('switching persona mid-chat keeps turns and pairs and returns to chat', () => {
  let state = inChat();
  const sent = sendFlow(state, 'I want a latte');
  state = apply(sent.state, {
    type: 'chatSucceeded',
    requestId: sent.state.pendingRequestId!,
    teacherReply: 'Sure! What size would you like?',
    expressionPairs: [{ learner: 'I want a latte', teacher: "I'd like a latte, please" }],
  });
  assert.equal(state.turns.length, 3);
  assert.equal(state.pairs.length, 1);

  const opened = reduceSession(state, { type: 'switchPersonaRequested' });
  state = opened.state;
  assert.equal(state.view, 'persona');
  assert.equal(state.switchingPersona, true);
  assert.deepEqual(opened.effects, []);

  const picked = reduceSession(state, { type: 'personaSelected', personaId: 'male' });
  state = picked.state;
  assert.equal(state.personaId, 'male');
  assert.equal(state.view, 'chat');
  assert.equal(state.switchingPersona, false);
  assert.equal(state.turns.length, 3);
  assert.equal(state.pairs.length, 1);
  assert.deepEqual(picked.effects, [{ type: 'cancelSpeech' }]);
  assert.equal(state.scenarioId, 'cafe-order');

  state = reduceSession(state, { type: 'switchPersonaRequested' }).state;
  const back = reduceSession(state, { type: 'backToChat' });
  assert.equal(back.state.view, 'chat');
  assert.equal(back.state.switchingPersona, false);
  assert.equal(back.state.personaId, 'male');

  const ignored = reduceSession(back.state, { type: 'backToChat' });
  assert.equal(ignored.state, back.state);
});

test('voice capture moves through listening, confirming, waiting and success', () => {
  let state = inChat();

  const mic = reduceSession(state, { type: 'micPressed' });
  state = mic.state;
  assert.deepEqual(mic.effects, [{ type: 'cancelSpeech' }, { type: 'startRecognition' }]);

  state = apply(state, { type: 'recognitionStarted' });
  assert.equal(state.phase, 'listening');
  assert.deepEqual(state.status, { text: '正在听你说英语…', kind: 'listening' });

  state = apply(state, { type: 'recognitionTranscript', text: 'I want a latte' });
  assert.equal(state.transcript, 'I want a latte');
  assert.equal(state.hasTranscript, true);
  assert.equal(state.phase, 'listening');

  const toggleStop = reduceSession(state, { type: 'micPressed' });
  assert.deepEqual(toggleStop.effects, [{ type: 'stopRecognition', invalidate: false }]);
  assert.equal(toggleStop.state, state);

  state = apply(state, { type: 'recognitionEnded', hadError: false });
  assert.equal(state.phase, 'confirming');
  assert.equal(state.status.text, '识别完成：请确认或微调文字后点发送。');
  assert.equal(state.hasTranscript, true);

  state = apply(state, { type: 'transcriptChanged', text: 'I want a latte, please' });
  assert.equal(state.phase, 'confirming');

  const sending = reduceSession(state, { type: 'sendRequested' });
  state = sending.state;
  assert.equal(state.phase, 'waiting');
  assert.equal(state.transcript, '');
  assert.equal(state.hasTranscript, false);
  assert.equal(state.pendingRequestId, 1);
  assert.equal(state.pendingLearnerText, 'I want a latte, please');
  assert.equal(state.status.text, '老师正在回复…');
  assert.deepEqual(sending.effects, [
    {
      type: 'sendChat',
      requestId: 1,
      scenarioId: 'cafe-order',
      turns: [
        { role: 'teacher', content: cafe.openingLine },
        { role: 'learner', content: 'I want a latte, please' },
      ],
      provider: undefined,
      learnerText: 'I want a latte, please',
    },
  ]);

  const blockedSend = reduceSession(state, { type: 'sendRequested' });
  assert.equal(blockedSend.state, state);
  assert.deepEqual(blockedSend.effects, []);
  const blockedTyping = reduceSession(state, { type: 'transcriptChanged', text: 'next' });
  assert.equal(blockedTyping.state, state);
  const blockedMic = reduceSession(state, { type: 'micPressed' });
  assert.equal(blockedMic.state, state);
  assert.deepEqual(blockedMic.effects, []);

  const pairs: ExpressionPair[] = [{ learner: 'I want a latte, please', teacher: "I'd like a latte, please" }];
  const success = reduceSession(state, {
    type: 'chatSucceeded',
    requestId: 1,
    teacherReply: 'Of course! Hot or iced?',
    expressionPairs: pairs,
  });
  state = success.state;
  assert.equal(state.phase, 'idle');
  assert.equal(state.pendingRequestId, null);
  assert.equal(state.pendingLearnerText, null);
  assert.deepEqual(state.turns, [
    { role: 'teacher', content: cafe.openingLine },
    { role: 'learner', content: 'I want a latte, please' },
    { role: 'teacher', content: 'Of course! Hot or iced?' },
  ]);
  assert.deepEqual(state.pairs, pairs);
  assert.equal(state.status.text, '轮到你了：点「说英语」回答老师。');
  assert.deepEqual(success.effects, [
    { type: 'speak', text: 'Of course! Hot or iced?', personaId: 'female' },
  ]);

  const stale = reduceSession(state, {
    type: 'chatSucceeded',
    requestId: 1,
    teacherReply: 'late duplicate',
    expressionPairs: [],
  });
  assert.equal(stale.state, state);
  assert.deepEqual(stale.effects, []);
});

test('a failed reply restores the learner text and opens settings on 503', () => {
  let state = inChat();
  const sent = sendFlow(state, 'I would like a latte');
  state = sent.state;
  const nonceBefore = state.settingsNonce;

  const failed = reduceSession(state, {
    type: 'chatFailed',
    requestId: 1,
    message: '未配置模型服务：请填写设置或配置 LLM_API_KEY。',
    openSettings: true,
  });
  state = failed.state;
  assert.equal(state.phase, 'confirming');
  assert.equal(state.transcript, 'I would like a latte');
  assert.equal(state.hasTranscript, true);
  assert.equal(state.error, '未配置模型服务：请填写设置或配置 LLM_API_KEY。');
  assert.deepEqual(state.status, { text: '发送失败，请重试', kind: 'error' });
  assert.equal(state.pendingRequestId, null);
  assert.equal(state.turns.length, 1);
  assert.equal(state.settingsOpen, true);
  assert.equal(state.settingsNonce, nonceBefore + 1);
  assert.deepEqual(failed.effects, [
    { type: 'showError', message: '未配置模型服务：请填写设置或配置 LLM_API_KEY。' },
  ]);

  const retried = reduceSession(state, { type: 'sendRequested' });
  assert.equal(retried.state.pendingRequestId, 2);
  assert.equal(retried.state.error, null);
  assert.deepEqual(retried.effects[0], { type: 'clearError' });
  const sendEffect = retried.effects[1];
  assert.equal(sendEffect?.type, 'sendChat');
  if (sendEffect?.type === 'sendChat') {
    assert.equal(sendEffect.requestId, 2);
    assert.equal(sendEffect.turns.at(-1)?.content, 'I would like a latte');
  }

  const staleFailure = reduceSession(retried.state, {
    type: 'chatFailed',
    requestId: 1,
    message: 'old',
  });
  assert.equal(staleFailure.state, retried.state);
});

test('recognition errors and re-record keep typed fallback usable', () => {
  let state = inChat();
  state = apply(state, { type: 'micPressed' });
  state = apply(state, { type: 'recognitionStarted' });
  state = apply(state, { type: 'recognitionTranscript', text: 'I wan' });

  const failed = reduceSession(state, {
    type: 'recognitionFailed',
    message: '没有检测到可用的麦克风，请检查设备或直接打字。',
  });
  state = failed.state;
  assert.equal(state.error, '没有检测到可用的麦克风，请检查设备或直接打字。');
  assert.deepEqual(state.status, { text: '语音识别未完成', kind: 'error' });
  assert.equal(state.phase, 'confirming');
  assert.deepEqual(failed.effects, [
    { type: 'showError', message: '没有检测到可用的麦克风，请检查设备或直接打字。' },
  ]);

  const ended = reduceSession(state, { type: 'recognitionEnded', hadError: true });
  state = ended.state;
  assert.equal(state.phase, 'confirming');
  assert.equal(state.error, '没有检测到可用的麦克风，请检查设备或直接打字。');
  assert.deepEqual(ended.effects, []);

  const rerecord = reduceSession(state, { type: 'rerecordRequested' });
  state = rerecord.state;
  assert.equal(state.transcript, '');
  assert.equal(state.hasTranscript, false);
  assert.equal(state.phase, 'idle');
  assert.equal(state.error, null);
  assert.deepEqual(rerecord.effects, [
    { type: 'stopRecognition', invalidate: true },
    { type: 'clearError' },
    { type: 'startRecognition' },
  ]);

  state = apply(state, { type: 'recognitionStarted' });
  const silent = reduceSession(
    apply(state, { type: 'recognitionEnded', hadError: false }),
    { type: 'transcriptChanged', text: '   ' },
  );
  assert.equal(silent.state.phase, 'idle');
  assert.equal(silent.state.status.text, '点「说英语」开始，或直接在输入框打字。');

  // Typing alone still works when speech is unavailable.
  let typed = inChat();
  typed = apply(typed, { type: 'transcriptChanged', text: 'A cappuccino, please' });
  assert.equal(typed.phase, 'confirming');
  const typedSend = reduceSession(typed, { type: 'sendRequested' });
  assert.equal(typedSend.state.phase, 'waiting');
});

test('send validates scenario, text and listening state', () => {
  let state = loaded();
  assert.equal(reduceSession(state, { type: 'sendRequested' }).state, state);

  state = apply(state, { type: 'personaSelected', personaId: 'female' });
  assert.equal(reduceSession(state, { type: 'sendRequested' }).state, state);

  state = apply(state, { type: 'scenarioSelected', scenarioId: 'cafe-order' });
  assert.equal(reduceSession(state, { type: 'transcriptChanged', text: '   ' }).state.phase, 'idle');
  assert.equal(reduceSession(state, { type: 'sendRequested' }).state, state);

  state = apply(state, { type: 'micPressed' });
  state = apply(state, { type: 'recognitionStarted' });
  state = apply(state, { type: 'recognitionTranscript', text: 'hello' });
  const earlySend = reduceSession(state, { type: 'sendRequested' });
  assert.equal(earlySend.state, state);
  assert.deepEqual(earlySend.effects, []);
});

test('changing scenario mid-capture stops recognition and resets the chat', () => {
  let state = inChat();
  state = apply(state, { type: 'micPressed' });
  state = apply(state, { type: 'recognitionStarted' });
  state = apply(state, { type: 'recognitionTranscript', text: 'partial' });

  const leaving = reduceSession(state, { type: 'switchScenarioRequested' });
  state = leaving.state;
  assert.equal(state.view, 'scenarios');
  assert.equal(state.phase, 'confirming');
  assert.deepEqual(leaving.effects, [{ type: 'stopRecognition', invalidate: true }]);

  const chosen = reduceSession(state, { type: 'scenarioSelected', scenarioId: 'hotel-checkin' });
  state = chosen.state;
  assert.equal(state.scenarioId, 'hotel-checkin');
  assert.equal(state.transcript, '');
  assert.equal(state.hasTranscript, false);
  assert.deepEqual(state.turns, [{ role: 'teacher', content: hotel.openingLine }]);
  assert.equal(state.phase, 'idle');
  assert.deepEqual(chosen.effects, [
    { type: 'speak', text: hotel.openingLine, personaId: 'female' },
  ]);

  // A late reply for a previous scenario's pending request must be dropped.
  const pending = sendFlow(state, 'hello').state;
  const switched = apply(pending, { type: 'scenarioSelected', scenarioId: 'cafe-order' });
  assert.equal(switched.pendingRequestId, null);
  const late = reduceSession(switched, {
    type: 'chatSucceeded',
    requestId: pending.pendingRequestId!,
    teacherReply: 'late reply',
    expressionPairs: [],
  });
  assert.equal(late.state, switched);
});

test('switching persona while listening stops recognition before returning', () => {
  let state = inChat();
  state = apply(state, { type: 'micPressed' });
  state = apply(state, { type: 'recognitionStarted' });
  state = apply(state, { type: 'recognitionTranscript', text: 'hel' });

  const opened = reduceSession(state, { type: 'switchPersonaRequested' });
  state = opened.state;
  assert.equal(state.view, 'persona');
  assert.equal(state.switchingPersona, true);
  assert.deepEqual(opened.effects, [{ type: 'stopRecognition', invalidate: true }]);

  state = apply(state, { type: 'personaSelected', personaId: 'male' });
  assert.equal(state.view, 'chat');
  assert.equal(state.personaId, 'male');
  assert.equal(state.transcript, 'hel');
});

test('mute suppresses speech and cancels the current utterance', () => {
  let state = inChat();
  const muted = reduceSession(state, { type: 'muteToggled' });
  state = muted.state;
  assert.equal(state.muted, true);
  assert.deepEqual(muted.effects, [{ type: 'cancelSpeech' }]);

  const scenario = reduceSession(
    apply(state, { type: 'switchScenarioRequested' }),
    { type: 'scenarioSelected', scenarioId: 'hotel-checkin' },
  );
  assert.deepEqual(scenario.effects, []);
  state = scenario.state;

  const sent = sendFlow(state, 'I need a room');
  const done = reduceSession(sent.state, {
    type: 'chatSucceeded',
    requestId: 1,
    teacherReply: 'Of course. Your name, please?',
    expressionPairs: [],
  });
  assert.deepEqual(done.effects, []);

  const unmuted = reduceSession(done.state, { type: 'muteToggled' });
  assert.equal(unmuted.state.muted, false);
  assert.deepEqual(unmuted.effects, []);
});

test('browser provider configuration becomes the request payload only when usable', () => {
  const deepseek: ProviderConfig = {
    providerId: 'deepseek',
    protocol: 'openai',
    baseUrl: 'https://api.deepseek.com/v1',
    model: 'deepseek-chat',
    apiKey: 'sk-browser-secret',
  };
  assert.deepEqual(providerPayloadFor(inChat({ providerConfig: deepseek })), {
    providerId: 'deepseek',
    protocol: 'openai',
    baseUrl: 'https://api.deepseek.com/v1',
    apiKey: 'sk-browser-secret',
    model: 'deepseek-chat',
    keyOptional: false,
  });

  let state = inChat({ providerConfig: deepseek });
  const sent = reduceSession(apply(state, { type: 'transcriptChanged', text: 'hello' }), {
    type: 'sendRequested',
  });
  const effect = sent.effects.find((item) => item.type === 'sendChat');
  assert.ok(effect && effect.type === 'sendChat');
  if (effect?.type === 'sendChat') {
    assert.deepEqual(effect.provider, providerPayloadFor(state));
  }

  // Empty key on a normal vendor falls back to .env (undefined payload).
  const noKey: ProviderConfig = { ...deepseek, apiKey: '' };
  state = inChat({ providerConfig: noKey, envHasKey: true });
  assert.equal(providerPayloadFor(state), undefined);
  assert.deepEqual(providerBadgeFor(state), { text: '使用 .env 配置', configured: false });

  // Key-optional local providers still use the browser config with an empty key.
  const ollama: ProviderConfig = {
    providerId: 'ollama',
    protocol: 'openai',
    baseUrl: '',
    model: '',
    apiKey: '',
    keyOptional: true,
  };
  assert.deepEqual(providerPayloadFor(inChat({ providerConfig: ollama })), {
    providerId: 'ollama',
    protocol: 'openai',
    baseUrl: 'http://127.0.0.1:11434/v1',
    apiKey: '',
    model: 'llama3.2',
    keyOptional: true,
  });

  assert.deepEqual(providerBadgeFor(inChat({ providerConfig: deepseek })), {
    text: 'DeepSeek 深度求索 · deepseek-chat',
    configured: true,
  });
  assert.deepEqual(
    providerBadgeFor(
      inChat({
        providerConfig: {
          providerId: 'custom',
          protocol: 'openai',
          baseUrl: 'https://example.com/v1',
          model: '',
          apiKey: 'k',
        },
      }),
    ),
    { text: 'custom · 待填模型', configured: true },
  );
  assert.deepEqual(
    providerBadgeFor(inChat({ providerConfig: { ...deepseek, model: '' } })),
    { text: 'DeepSeek 深度求索 · deepseek-chat', configured: true },
  );
  assert.deepEqual(providerBadgeFor(inChat({ envHasKey: false })), {
    text: '未配置模型 · 点击设置',
    configured: false,
  });
});

test('settings actions update config, badge inputs and nonce', () => {
  let state = inChat({ envHasKey: true });
  const opened = reduceSession(state, { type: 'settingsOpened' });
  state = opened.state;
  assert.equal(state.settingsOpen, true);
  assert.equal(state.settingsNonce, 1);

  const closed = reduceSession(state, { type: 'settingsClosed' });
  assert.equal(closed.state.settingsOpen, false);

  const config: ProviderConfig = {
    providerId: 'anthropic',
    protocol: 'anthropic',
    baseUrl: 'https://api.anthropic.com/v1',
    model: 'claude-sonnet-4-5',
    apiKey: 'sk-ant',
  };
  const saved = reduceSession(closed.state, { type: 'settingsSaved', config });
  state = saved.state;
  assert.deepEqual(state.providerConfig, config);
  assert.equal(state.settingsOpen, false);
  assert.equal(state.status.text, '已保存模型设置：Anthropic Claude');
  assert.deepEqual(saved.effects, []);

  const cleared = reduceSession(state, { type: 'providerKeyCleared' });
  assert.deepEqual(cleared.state.providerConfig, { ...config, apiKey: '' });
  assert.equal(cleared.state.status.text, '已清除浏览器 Key。');
  assert.equal(cleared.state.settingsOpen, false);

  const nonceBefore = cleared.state.settingsNonce;
  const reset = reduceSession(cleared.state, { type: 'providerConfigReset' });
  assert.equal(reset.state.providerConfig, null);
  assert.equal(reset.state.settingsOpen, true);
  assert.equal(reset.state.settingsNonce, nonceBefore + 1);
  assert.equal(reset.state.status.text, '已恢复 .env 兜底配置。');

  assert.equal(reduceSession(initialSessionState, { type: 'providerKeyCleared' }).state, initialSessionState);
});

test('catalog failure and raised errors surface messages', () => {
  const failed = reduceSession(initialSessionState, { type: 'catalogFailed' });
  assert.equal(failed.state.error, '无法加载课程目录，请确认本地服务正在运行。');
  assert.deepEqual(failed.effects, [
    { type: 'showError', message: '无法加载课程目录，请确认本地服务正在运行。' },
  ]);

  const raised = reduceSession(failed.state, {
    type: 'errorRaised',
    message: '无法写入浏览器本地存储，请检查浏览器隐私设置。',
  });
  assert.equal(raised.state.error, '无法写入浏览器本地存储，请检查浏览器隐私设置。');

  const recovered = reduceSession(raised.state, {
    type: 'catalogLoaded',
    catalog,
    envHasKey: false,
    providerConfig: null,
  });
  assert.equal(recovered.state.error, null);
  assert.deepEqual(recovered.effects, [{ type: 'clearError' }]);

  const unsupported = reduceSession(initialSessionState, { type: 'speechUnsupported' });
  assert.match(unsupported.state.status.text, /不支持语音识别/);
});

test('speech playback facts feed back into the session for the presence layer', () => {
  const started = reduceSession(initialSessionState, {
    type: 'speechStarted',
    text: 'Welcome to Bean and Brew! What can I get for you?',
  });
  assert.equal(started.state.speaking, true);
  assert.equal(started.state.speakingText, 'Welcome to Bean and Brew! What can I get for you?');
  assert.deepEqual(started.effects, []);

  const ended = reduceSession(started.state, { type: 'speechEnded' });
  assert.equal(ended.state.speaking, false);
  assert.equal(ended.state.speakingText, null);

  const repeatedEnd = reduceSession(ended.state, { type: 'speechEnded' });
  assert.equal(repeatedEnd.state, ended.state);

  const muted = reduceSession(started.state, { type: 'muteToggled' });
  assert.equal(muted.state.muted, true);
  assert.equal(muted.state.speaking, false);
  assert.equal(muted.state.speakingText, null);
  assert.deepEqual(muted.effects, [{ type: 'cancelSpeech' }]);
});
