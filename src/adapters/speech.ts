import type { SessionAction } from '../session/types.ts';

export interface SpeechAdapter {
  readonly recognitionSupported: boolean;
  speak(text: string, personaId: string | null): void;
  cancelSpeech(): void;
  startRecognition(): void;
  stopRecognition(invalidate?: boolean): void;
}

interface RecognitionAlternative {
  transcript: string;
}

interface RecognitionResult {
  isFinal: boolean;
  0: RecognitionAlternative;
}

interface RecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: { results: ArrayLike<RecognitionResult> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}

type RecognitionCtor = new () => RecognitionInstance;

interface SpeechCapableWindow {
  SpeechRecognition?: RecognitionCtor;
  webkitSpeechRecognition?: RecognitionCtor;
  speechSynthesis?: SpeechSynthesis;
}

export function mapRecognitionError(errorCode: string): string {
  switch (errorCode) {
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

function pickVoice(list: SpeechSynthesisVoice[], personaId: string | null): SpeechSynthesisVoice | null {
  const male = personaId === 'male';
  const english = list.filter((voice) => /^en(-|_)/i.test(voice.lang));
  const femaleHints = [
    'female', 'samantha', 'zira', 'aria', 'jenny', 'karen', 'moira', 'tessa', 'victoria', 'susan', 'linda',
  ];
  const maleHints = [
    'male', 'daniel', 'david', 'mark', 'guy', 'ryan', 'george', 'alex', 'fred', 'thomas',
  ];
  const hints = male ? maleHints : femaleHints;
  const candidates = english.filter((voice) => {
    const name = voice.name.toLowerCase();
    return male ? !name.includes('female') : name.includes('female') || !/(?:^|[\s-])male\b/.test(name);
  });
  const pool = candidates.length ? candidates : english;
  const us = pool.filter((voice) => /en-US/i.test(voice.lang));
  const gb = pool.filter((voice) => /en-GB/i.test(voice.lang));
  const preferred = us.length ? us : gb.length ? gb : pool;
  return (
    preferred.find((voice) =>
      hints.some((hint) => voice.name.toLowerCase().includes(hint)),
    ) ??
    preferred[0] ??
    null
  );
}

export function createSpeechAdapter(emit: (action: SessionAction) => void): SpeechAdapter {
  const win = (typeof window !== 'undefined' ? window : {}) as unknown as SpeechCapableWindow;
  const RecognitionClass = win.SpeechRecognition || win.webkitSpeechRecognition;
  const synth = win.speechSynthesis ?? null;

  let voices: SpeechSynthesisVoice[] = [];
  const refreshVoices = () => {
    if (synth) voices = synth.getVoices();
  };
  if (synth) {
    refreshVoices();
    synth.addEventListener?.('voiceschanged', refreshVoices);
  }

  let recognition: RecognitionInstance | null = null;
  let recognitionSeq = 0;
  let speakSeq = 0;
  let speakTimer: ReturnType<typeof setTimeout> | null = null;

  function cancelSpeech() {
    speakSeq += 1;
    const wasSpeaking = speakTimer !== null;
    if (speakTimer) {
      clearTimeout(speakTimer);
      speakTimer = null;
    }
    synth?.cancel();
    if (wasSpeaking) emit({ type: 'speechEnded' });
  }

  function endSpeech(seq: number) {
    if (seq !== speakSeq) return;
    if (speakTimer) {
      clearTimeout(speakTimer);
      speakTimer = null;
    }
    emit({ type: 'speechEnded' });
  }

  function speak(text: string, personaId: string | null) {
    cancelSpeech();
    if (!synth || !text) return;
    const seq = ++speakSeq;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    utterance.rate = 0.92;
    const list = voices.length ? voices : synth.getVoices();
    const voice = pickVoice(list, personaId);
    if (voice) utterance.voice = voice;
    utterance.onend = () => endSpeech(seq);
    utterance.onerror = () => endSpeech(seq);
    emit({ type: 'speechStarted', text });
    // Word-count timing keeps mouth motion driven even when the browser omits utterance events.
    const words = text.trim().split(/\s+/).length;
    const estimatedMs = Math.min(14000, Math.max(1200, words * 420));
    speakTimer = setTimeout(() => endSpeech(seq), estimatedMs);
    synth.speak(utterance);
  }

  function startRecognition() {
    if (!RecognitionClass) return;
    if (recognition) return;

    recognitionSeq += 1;
    const seq = recognitionSeq;
    let hadError = false;
    const current = new RecognitionClass();
    current.lang = 'en-US';
    current.continuous = false;
    current.interimResults = true;
    current.maxAlternatives = 1;

    current.onstart = () => {
      if (seq !== recognitionSeq) return;
      emit({ type: 'recognitionStarted' });
    };

    current.onresult = (event) => {
      if (seq !== recognitionSeq) return;
      let finalText = '';
      let interim = '';
      for (let index = 0; index < event.results.length; index += 1) {
        const result = event.results[index]!;
        if (result.isFinal) finalText += result[0].transcript;
        else interim += result[0].transcript;
      }
      const text = `${finalText}${interim ? ` ${interim}` : ''}`.trim();
      emit({ type: 'recognitionTranscript', text });
    };

    current.onerror = (event) => {
      if (seq !== recognitionSeq) return;
      hadError = true;
      emit({ type: 'recognitionFailed', message: mapRecognitionError(event.error) });
    };

    current.onend = () => {
      if (seq !== recognitionSeq) return;
      recognition = null;
      emit({ type: 'recognitionEnded', hadError });
    };

    recognition = current;
    try {
      current.start();
    } catch {
      recognition = null;
      emit({ type: 'recognitionFailed', message: '无法启动语音识别，请直接在输入框打字。' });
      emit({ type: 'recognitionEnded', hadError: true });
    }
  }

  function stopRecognition(invalidate = false) {
    if (invalidate) recognitionSeq += 1;
    const current = recognition;
    if (current) {
      try {
        current.stop();
      } catch {
        // already stopped
      }
    }
    if (invalidate) recognition = null;
  }

  return {
    recognitionSupported: Boolean(RecognitionClass),
    speak,
    cancelSpeech,
    startRecognition,
    stopRecognition,
  };
}
