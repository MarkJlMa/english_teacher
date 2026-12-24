const el = (id) => document.getElementById(id);

const state = {
  personas: [],
  scenarios: [],
  persona: null,
  scenario: null,
  turns: [],
  pairs: [],
  waiting: false,
  muted: false,
  listening: false,
  hasTranscript: false,
  switchingPersonaFromChat: false,
  recognition: null,
  recognitionSeq: 0,
  voices: [],
};

const RecognitionClass = window.SpeechRecognition || window.webkitSpeechRecognition;
const synth = window.speechSynthesis;

function setStatus(text, kind = '') {
  const node = el('status');
  node.textContent = text;
  node.className = `status ${kind}`.trim();
}

function showError(message) {
  el('error-text').textContent = message;
  el('error-banner').hidden = false;
}

function clearError() {
  el('error-banner').hidden = true;
}

function showView(name) {
  for (const view of ['persona', 'scenarios', 'chat']) {
    el(`view-${view}`).hidden = view !== name;
  }
}

function renderPersonas() {
  const grid = el('persona-grid');
  grid.replaceChildren();
  for (const persona of state.personas) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'persona-card card';
    if (state.persona?.id === persona.id) card.classList.add('selected');
    card.innerHTML = `
      <img class="persona-photo" src="${persona.image}" alt="${persona.label}" />
      <h3>${persona.label}</h3>
      <p>${persona.description}</p>
      <span class="persona-cta">${state.switchingPersonaFromChat ? '换成这位老师' : '选她 / 他开始'}</span>
    `;
    card.addEventListener('click', () => selectPersona(persona));
    grid.append(card);
  }
  el('btn-back-to-chat').hidden = !state.switchingPersonaFromChat || !state.scenario;
}

function renderScenarios() {
  const grid = el('scenario-grid');
  grid.replaceChildren();
  state.scenarios.forEach((scenario, index) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'scenario-card card';
    card.innerHTML = `
      <span class="scenario-index">SCENARIO ${String(index + 1).padStart(2, '0')}</span>
      <h3>${scenario.title}</h3>
      <p>${scenario.tagline}</p>
      <span class="scenario-go">进入情景 →</span>
    `;
    card.addEventListener('click', () => selectScenario(scenario));
    grid.append(card);
  });
}

function selectPersona(persona) {
  state.persona = persona;
  cancelSpeech();
  const returning = state.switchingPersonaFromChat && state.scenario;
  state.switchingPersonaFromChat = false;
  if (returning) {
    renderMessages();
    showChatView();
    return;
  }
  renderPersonas();
  showView('scenarios');
}

function selectScenario(scenario) {
  state.scenario = scenario;
  state.turns = [{ role: 'teacher', content: scenario.openingLine }];
  state.pairs = [];
  state.switchingPersonaFromChat = false;
  clearError();
  el('transcript').value = '';
  state.hasTranscript = false;
  renderMessages();
  renderPairs();
  showChatView();
  speak(scenario.openingLine);
  setStatus('老师已开口，点「说英语」开始回答。');
}

function showChatView() {
  const persona = state.persona ?? state.personas[0];
  el('chat-portrait').src = persona.image;
  el('chat-teacher-name').textContent = `${persona.label} · English Teacher`;
  el('chat-scenario-badge').textContent = state.scenario.title;
  el('chat-scenario-tagline').textContent = state.scenario.tagline;
  showView('chat');
}

function renderMessages() {
  const container = el('messages');
  container.replaceChildren();
  const portraitSrc = state.persona?.image ?? state.personas[0]?.image ?? '';
  for (const turn of state.turns) {
    const row = document.createElement('div');
    row.className = `msg-row ${turn.role}`;
    const label = document.createElement('div');
    label.className = 'msg-role';
    label.textContent = turn.role === 'teacher' ? 'Teacher' : 'You';
    const bubble = document.createElement('div');
    bubble.className = 'bubble';
    bubble.textContent = turn.content;
    const portrait = document.createElement('div');
    if (turn.role === 'teacher') {
      portrait.className = 'msg-portrait';
      const img = document.createElement('img');
      img.src = portraitSrc;
      img.alt = 'Teacher';
      portrait.append(img);
    } else {
      portrait.className = 'msg-portrait learner-portrait';
      portrait.textContent = 'You';
    }
    const content = document.createElement('div');
    content.append(label, bubble);
    row.append(portrait, content);
    container.append(row);
  }
  container.scrollTop = container.scrollHeight;
}

function renderPairs() {
  const list = el('pairs-list');
  list.replaceChildren();
  el('pairs-count').textContent = String(state.pairs.length);
  el('pairs-empty').hidden = state.pairs.length > 0;
  for (const pair of state.pairs) {
    const item = document.createElement('div');
    item.className = 'pair-item';
    const before = document.createElement('div');
    before.className = 'pair-before';
    before.textContent = pair.learner;
    const arrow = document.createElement('div');
    arrow.className = 'pair-arrow';
    arrow.textContent = '↓';
    const after = document.createElement('div');
    after.className = 'pair-after';
    after.textContent = pair.teacher;
    item.append(before, arrow, after);
    list.append(item);
  }
  list.scrollTop = list.scrollHeight;
}

function pickVoice(gender) {
  if (!synth) return null;
  const voices = state.voices.length ? state.voices : synth.getVoices();
  const english = voices.filter((v) => /^en(-|_)/i.test(v.lang));
  const femaleHints = ['female', 'samantha', 'zira', 'aria', 'jenny', 'karen', 'moira', 'tessa', 'victoria', 'susan', 'linda'];
  const maleHints = ['male', 'daniel', 'david', 'mark', 'guy', 'ryan', 'george', 'alex', 'fred', 'thomas'];
  const hints = gender === 'male' ? maleHints : femaleHints;
  const opposite = gender === 'male' ? /female/i : /\bmale\b/i;
  const candidates = english.filter((v) => {
    const name = v.name.toLowerCase();
    return gender === 'female'
      ? (name.includes('female') || !/(?:^|[\s-])male\b/.test(name))
      : !name.includes('female');
  });
  const pool = candidates.length ? candidates : english;
  const us = pool.filter((v) => /en-US/i.test(v.lang));
  const gb = pool.filter((v) => /en-GB/i.test(v.lang));
  const preferred = us.length ? us : gb.length ? gb : pool;
  return preferred.find((v) => hints.some((hint) => v.name.toLowerCase().includes(hint))) ?? preferred[0] ?? null;
}

function cancelSpeech() {
  if (synth) synth.cancel();
}

function speak(text) {
  if (!synth || state.muted || !text) return;
  cancelSpeech();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'en-US';
  utterance.rate = 0.92;
  const voice = pickVoice(state.persona?.id);
  if (voice) utterance.voice = voice;
  synth.speak(utterance);
}

function setRecordingUi(isRecording) {
  state.listening = isRecording;
  el('btn-mic').classList.toggle('recording', isRecording);
  el('mic-label').textContent = isRecording ? '停止' : '说英语';
  el('btn-rerecord').hidden = !(isRecording || state.hasTranscript);
  el('btn-send').disabled = state.waiting || isRecording;
}

function mapRecognitionError(error) {
  switch (error.error) {
    case 'not-allowed':
    case 'service-not-allowed':
      return '麦克风权限被拒绝，请在浏览器地址栏允许麦克风，或直接在输入框打字。';
    case 'audio-capture':
      return '没有检测到可用的麦克风，请检查设备或直接打字。';
    case 'network':
      return '语音识别网络异常，请重试或直接在输入框打字。';
    case 'no-speech':
      return '没有听到声音，请再试一次或直接打字。';
    default:
      return '语音识别未完成，请重试或直接在输入框打字。';
  }
}

function stopRecognition(invalidate = false) {
  if (invalidate) state.recognitionSeq += 1;
  if (state.recognition && state.listening) {
    try { state.recognition.stop(); } catch { /* already stopped */ }
  }
  if (invalidate) {
    state.recognition = null;
    setRecordingUi(false);
  }
}

function startRecognition() {
  if (!RecognitionClass) return;
  if (state.listening) {
    stopRecognition();
    return;
  }
  cancelSpeech();
  clearError();
  const seq = ++state.recognitionSeq;
  const recognition = new RecognitionClass();
  recognition.lang = 'en-US';
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;
  let hadError = false;

  recognition.onstart = () => {
    if (seq !== state.recognitionSeq) return;
    setRecordingUi(true);
    setStatus('正在听你说英语…', 'listening');
  };
  recognition.onresult = (event) => {
    if (seq !== state.recognitionSeq) return;
    let finalText = '';
    let interim = '';
    for (let i = 0; i < event.results.length; i += 1) {
      const result = event.results[i];
      if (result.isFinal) finalText += result[0].transcript;
      else interim += result[0].transcript;
    }
    el('transcript').value = `${finalText}${interim ? ` ${interim}` : ''}`.trim();
    state.hasTranscript = true;
    el('btn-rerecord').hidden = false;
  };
  recognition.onerror = (event) => {
    if (seq !== state.recognitionSeq) return;
    hadError = true;
    showError(mapRecognitionError(event));
    setStatus('语音识别未完成', 'error');
  };
  recognition.onend = () => {
    if (seq !== state.recognitionSeq) return;
    state.recognition = null;
    setRecordingUi(false);
    if (hadError) return;
    if (el('transcript').value.trim()) {
      setStatus('识别完成：请确认或微调文字后点发送。');
      el('transcript').focus();
    } else {
      setStatus('点「说英语」开始，或直接在输入框打字。');
    }
  };

  state.recognition = recognition;
  try {
    recognition.start();
  } catch {
    showError('无法启动语音识别，请直接在输入框打字。');
    setRecordingUi(false);
  }
}

async function sendTurn(text) {
  if (state.waiting || !state.scenario || !text.trim()) return;
  clearError();
  const scenarioId = state.scenario.id;
  const learnerTurn = { role: 'learner', content: text.trim() };
  const requestTurns = [...state.turns, learnerTurn];

  state.waiting = true;
  el('btn-send').disabled = true;
  el('btn-mic').disabled = true;
  el('btn-rerecord').disabled = true;
  el('btn-switch-persona').disabled = true;
  el('btn-switch-scenario').disabled = true;
  setStatus('老师正在回复…');
  el('transcript').value = '';
  state.hasTranscript = false;
  el('btn-rerecord').hidden = true;

  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ scenarioId, turns: requestTurns }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || '老师暂时无法回复，请稍后重试。');
    if (scenarioId !== state.scenario?.id) return;

    state.turns = [...requestTurns, { role: 'teacher', content: data.teacherReply }];
    state.pairs.push(...(Array.isArray(data.expressionPairs) ? data.expressionPairs : []));
    renderMessages();
    renderPairs();
    speak(data.teacherReply);
    setStatus('轮到你了：点「说英语」回答老师。');
  } catch (error) {
    el('transcript').value = learnerTurn.content;
    showError(error.message || '老师暂时无法回复，请稍后重试。');
    setStatus('发送失败，请重试', 'error');
  } finally {
    state.waiting = false;
    el('btn-send').disabled = state.listening;
    el('btn-mic').disabled = !RecognitionClass;
    el('btn-rerecord').disabled = false;
    el('btn-switch-persona').disabled = false;
    el('btn-switch-scenario').disabled = false;
  }
}

function bindEvents() {
  el('btn-mic').addEventListener('click', startRecognition);
  el('btn-send').addEventListener('click', () => sendTurn(el('transcript').value));
  el('transcript').addEventListener('keydown', (event) => {
    if (event.key === 'Enter') sendTurn(el('transcript').value);
  });
  el('btn-rerecord').addEventListener('click', () => {
    stopRecognition(true);
    el('transcript').value = '';
    state.hasTranscript = false;
    el('btn-rerecord').hidden = true;
    if (RecognitionClass) startRecognition();
    else el('transcript').focus();
  });
  el('btn-switch-persona').addEventListener('click', () => {
    state.switchingPersonaFromChat = true;
    renderPersonas();
    showView('persona');
  });
  el('btn-back-to-chat').addEventListener('click', () => {
    state.switchingPersonaFromChat = false;
    showChatView();
  });
  el('btn-switch-scenario').addEventListener('click', () => {
    state.switchingPersonaFromChat = false;
    showView('scenarios');
  });
  el('btn-mute').addEventListener('click', () => {
    state.muted = !state.muted;
    el('btn-mute').setAttribute('aria-pressed', String(state.muted));
    el('btn-mute').textContent = state.muted ? '恢复朗读' : '静音';
    if (state.muted) cancelSpeech();
  });
}

async function init() {
  bindEvents();
  if (!RecognitionClass) {
    el('btn-mic').disabled = true;
    el('btn-mic').title = '当前浏览器不支持语音识别，请直接打字（推荐 Chrome / Edge）';
    setStatus('当前浏览器不支持语音识别，已切换为打字输入（推荐 Chrome / Edge）。');
  }
  if (synth) {
    const refreshVoices = () => { state.voices = synth.getVoices(); };
    refreshVoices();
    synth.addEventListener?.('voiceschanged', refreshVoices);
  }
  try {
    const response = await fetch('/api/catalog');
    if (!response.ok) throw new Error('catalog failed');
    const catalog = await response.json();
    state.personas = catalog.personas;
    state.scenarios = catalog.scenarios;
    renderPersonas();
    renderScenarios();
    showView('persona');
  } catch {
    showError('无法加载课程目录，请确认本地服务正在运行。');
  }
}

init();
