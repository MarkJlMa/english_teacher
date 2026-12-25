import { providerPayloadFor } from './selectors.ts';
import type {
  Effect,
  ExpressionPair,
  ReduceResult,
  Scenario,
  SessionAction,
  SessionState,
} from './types.ts';

export const initialSessionState: SessionState = {
  catalog: null,
  envHasKey: false,
  view: 'persona',
  personaId: null,
  scenarioId: null,
  turns: [],
  pairs: [],
  phase: 'idle',
  transcript: '',
  hasTranscript: false,
  muted: false,
  speaking: false,
  speakingText: null,
  switchingPersona: false,
  settingsOpen: false,
  settingsNonce: 0,
  providerConfig: null,
  pendingRequestId: null,
  pendingLearnerText: null,
  nextRequestId: 0,
  error: null,
  status: { text: '', kind: '' },
};

function findScenario(state: SessionState, id: string | null): Scenario | undefined {
  if (!id) return undefined;
  return state.catalog?.scenarios.find((scenario) => scenario.id === id);
}

/** Leaves the listening phase cleanly when the Learner navigates away from the chat. */
function stopListeningOnLeave(state: SessionState): { phase: SessionState['phase']; effects: Effect[] } {
  if (state.phase !== 'listening') return { phase: state.phase, effects: [] };
  return {
    phase: state.transcript.trim() ? 'confirming' : 'idle',
    effects: [{ type: 'stopRecognition', invalidate: true }],
  };
}

function settleAfterRecognitionEnds(
  state: SessionState,
  hadError: boolean,
): ReduceResult {
  const trimmed = state.transcript.trim();
  const phase = trimmed ? 'confirming' : 'idle';
  if (hadError) {
    if (state.phase !== 'listening') return { state, effects: [] };
    return { state: { ...state, phase }, effects: [] };
  }
  return {
    state: {
      ...state,
      phase,
      status: trimmed
        ? { text: '识别完成：请确认或微调文字后点发送。', kind: '' }
        : { text: '点「说英语」开始，或直接在输入框打字。', kind: '' },
    },
    effects: [],
  };
}

function cleanPairs(pairs: ExpressionPair[]): ExpressionPair[] {
  return Array.isArray(pairs) ? pairs : [];
}

export function reduceSession(state: SessionState, action: SessionAction): ReduceResult {
  switch (action.type) {
    case 'catalogLoaded': {
      const effects: Effect[] = state.error ? [{ type: 'clearError' }] : [];
      return {
        state: {
          ...state,
          catalog: action.catalog,
          envHasKey: action.envHasKey,
          providerConfig: action.providerConfig,
          view: 'persona',
          personaId: null,
          scenarioId: null,
          turns: [],
          pairs: [],
          phase: 'idle',
          transcript: '',
          hasTranscript: false,
          switchingPersona: false,
          pendingRequestId: null,
          pendingLearnerText: null,
          error: null,
          settingsOpen: false,
        },
        effects,
      };
    }

    case 'catalogFailed': {
      const message = '无法加载课程目录，请确认本地服务正在运行。';
      return {
        state: { ...state, error: message },
        effects: [{ type: 'showError', message }],
      };
    }

    case 'speechUnsupported': {
      return {
        state: {
          ...state,
          status: {
            text: '当前浏览器不支持语音识别，已切换为打字输入（推荐 Chrome / Edge）。',
            kind: '',
          },
        },
        effects: [],
      };
    }

    case 'speechStarted': {
      return {
        state: { ...state, speaking: true, speakingText: action.text },
        effects: [],
      };
    }

    case 'speechEnded': {
      if (!state.speaking) return { state, effects: [] };
      return {
        state: { ...state, speaking: false, speakingText: null },
        effects: [],
      };
    }

    case 'personaSelected': {
      const persona = state.catalog?.personas.find((item) => item.id === action.personaId);
      if (!persona) return { state, effects: [] };
      const returning = state.switchingPersona && Boolean(state.scenarioId && findScenario(state, state.scenarioId));
      return {
        state: {
          ...state,
          personaId: persona.id,
          switchingPersona: false,
          view: returning ? 'chat' : 'scenarios',
        },
        effects: [{ type: 'cancelSpeech' }],
      };
    }

    case 'scenarioSelected': {
      const scenario = findScenario(state, action.scenarioId);
      if (!scenario) return { state, effects: [] };
      const effects: Effect[] = [];
      if (state.phase === 'listening') {
        effects.push({ type: 'stopRecognition', invalidate: true });
      }
      if (state.error) effects.push({ type: 'clearError' });
      if (!state.muted) {
        effects.push({ type: 'speak', text: scenario.openingLine, personaId: state.personaId });
      }
      return {
        state: {
          ...state,
          view: 'chat',
          scenarioId: scenario.id,
          turns: [{ role: 'teacher', content: scenario.openingLine }],
          pairs: [],
          phase: 'idle',
          transcript: '',
          hasTranscript: false,
          speaking: false,
          speakingText: null,
          switchingPersona: false,
          pendingRequestId: null,
          pendingLearnerText: null,
          error: null,
          status: { text: '老师已开口，点「说英语」开始回答。', kind: '' },
        },
        effects,
      };
    }

    case 'backToChat': {
      if (!state.switchingPersona || !state.scenarioId) return { state, effects: [] };
      return {
        state: { ...state, switchingPersona: false, view: 'chat' },
        effects: [],
      };
    }

    case 'switchPersonaRequested': {
      if (!state.scenarioId) return { state, effects: [] };
      const leaving = stopListeningOnLeave(state);
      return {
        state: {
          ...state,
          switchingPersona: true,
          view: 'persona',
          phase: leaving.phase,
        },
        effects: leaving.effects,
      };
    }

    case 'switchScenarioRequested': {
      const leaving = stopListeningOnLeave(state);
      return {
        state: {
          ...state,
          switchingPersona: false,
          view: 'scenarios',
          phase: leaving.phase,
        },
        effects: leaving.effects,
      };
    }

    case 'settingsOpened': {
      return {
        state: { ...state, settingsOpen: true, settingsNonce: state.settingsNonce + 1 },
        effects: [],
      };
    }

    case 'settingsClosed': {
      if (!state.settingsOpen) return { state, effects: [] };
      return { state: { ...state, settingsOpen: false }, effects: [] };
    }

    case 'settingsSaved': {
      const providerName =
        state.catalog?.providers.find((provider) => provider.id === action.config.providerId)?.name ||
        action.config.providerId;
      const effects: Effect[] = state.error ? [{ type: 'clearError' }] : [];
      return {
        state: {
          ...state,
          providerConfig: action.config,
          settingsOpen: false,
          error: null,
          status: { text: `已保存模型设置：${providerName}`, kind: '' },
        },
        effects,
      };
    }

    case 'providerKeyCleared': {
      if (!state.providerConfig) return { state, effects: [] };
      return {
        state: {
          ...state,
          providerConfig: { ...state.providerConfig, apiKey: '' },
          status: { text: '已清除浏览器 Key。', kind: '' },
        },
        effects: [],
      };
    }

    case 'providerConfigReset': {
      return {
        state: {
          ...state,
          providerConfig: null,
          settingsOpen: true,
          settingsNonce: state.settingsNonce + 1,
          status: { text: '已恢复 .env 兜底配置。', kind: '' },
        },
        effects: [],
      };
    }

    case 'errorRaised': {
      return {
        state: { ...state, error: action.message },
        effects: [{ type: 'showError', message: action.message }],
      };
    }

    case 'muteToggled': {
      const muted = !state.muted;
      return {
        state: { ...state, muted, ...(muted ? { speaking: false, speakingText: null } : {}) },
        effects: muted ? [{ type: 'cancelSpeech' }] : [],
      };
    }

    case 'micPressed': {
      if (state.phase === 'waiting') return { state, effects: [] };
      if (state.phase === 'listening') {
        return { state, effects: [{ type: 'stopRecognition', invalidate: false }] };
      }
      const effects: Effect[] = [{ type: 'cancelSpeech' }];
      if (state.error) effects.push({ type: 'clearError' });
      effects.push({ type: 'startRecognition' });
      return {
        state: state.error ? { ...state, error: null } : state,
        effects,
      };
    }

    case 'recognitionStarted': {
      return {
        state: {
          ...state,
          phase: 'listening',
          status: { text: '正在听你说英语…', kind: 'listening' },
        },
        effects: [],
      };
    }

    case 'recognitionTranscript': {
      if (state.phase === 'waiting') return { state, effects: [] };
      const nextPhase =
        state.phase === 'listening'
          ? 'listening'
          : action.text.trim()
            ? 'confirming'
            : 'idle';
      return {
        state: {
          ...state,
          transcript: action.text,
          hasTranscript: true,
          phase: nextPhase,
        },
        effects: [],
      };
    }

    case 'recognitionFailed': {
      const nextPhase =
        state.phase === 'listening' ? (state.transcript.trim() ? 'confirming' : 'idle') : state.phase;
      return {
        state: {
          ...state,
          phase: nextPhase,
          error: action.message,
          status: { text: '语音识别未完成', kind: 'error' },
        },
        effects: [{ type: 'showError', message: action.message }],
      };
    }

    case 'recognitionEnded': {
      return settleAfterRecognitionEnds(state, action.hadError);
    }

    case 'transcriptChanged': {
      if (state.phase === 'waiting') return { state, effects: [] };
      const nextPhase =
        state.phase === 'listening' ? 'listening' : action.text.trim() ? 'confirming' : 'idle';
      return {
        state: { ...state, transcript: action.text, phase: nextPhase },
        effects: [],
      };
    }

    case 'rerecordRequested': {
      if (state.phase === 'waiting') return { state, effects: [] };
      const effects: Effect[] = [{ type: 'stopRecognition', invalidate: true }];
      if (state.error) effects.push({ type: 'clearError' });
      effects.push({ type: 'startRecognition' });
      return {
        state: {
          ...state,
          transcript: '',
          hasTranscript: false,
          phase: 'idle',
          error: null,
        },
        effects,
      };
    }

    case 'sendRequested': {
      if (state.phase === 'waiting' || state.phase === 'listening') {
        return { state, effects: [] };
      }
      if (!state.scenarioId) return { state, effects: [] };
      const text = state.transcript.trim();
      if (!text) return { state, effects: [] };

      const requestId = state.nextRequestId + 1;
      const turns = [...state.turns, { role: 'learner' as const, content: text }];
      const effects: Effect[] = [];
      if (state.error) effects.push({ type: 'clearError' });
      effects.push({
        type: 'sendChat',
        requestId,
        scenarioId: state.scenarioId,
        turns,
        provider: providerPayloadFor(state),
        learnerText: text,
      });
      return {
        state: {
          ...state,
          phase: 'waiting',
          transcript: '',
          hasTranscript: false,
          pendingRequestId: requestId,
          pendingLearnerText: text,
          nextRequestId: requestId,
          error: null,
          status: { text: '老师正在回复…', kind: '' },
        },
        effects,
      };
    }

    case 'chatSucceeded': {
      if (state.pendingRequestId === null || action.requestId !== state.pendingRequestId) {
        return { state, effects: [] };
      }
      const learnerText = state.pendingLearnerText ?? '';
      const effects: Effect[] = [];
      if (!state.muted && action.teacherReply) {
        effects.push({ type: 'speak', text: action.teacherReply, personaId: state.personaId });
      }
      return {
        state: {
          ...state,
          turns: [
            ...state.turns,
            { role: 'learner', content: learnerText },
            { role: 'teacher', content: action.teacherReply },
          ],
          pairs: [...state.pairs, ...cleanPairs(action.expressionPairs)],
          phase: 'idle',
          pendingRequestId: null,
          pendingLearnerText: null,
          status: { text: '轮到你了：点「说英语」回答老师。', kind: '' },
        },
        effects,
      };
    }

    case 'chatFailed': {
      if (state.pendingRequestId === null || action.requestId !== state.pendingRequestId) {
        return { state, effects: [] };
      }
      const learnerText = action.learnerText ?? state.pendingLearnerText ?? '';
      const hasText = Boolean(learnerText.trim());
      const openSettings = Boolean(action.openSettings);
      const settingsWasOpen = state.settingsOpen;
      return {
        state: {
          ...state,
          transcript: learnerText,
          hasTranscript: hasText,
          phase: hasText ? 'confirming' : 'idle',
          pendingRequestId: null,
          pendingLearnerText: null,
          error: action.message,
          status: { text: '发送失败，请重试', kind: 'error' },
          settingsOpen: openSettings ? true : state.settingsOpen,
          settingsNonce: openSettings && !settingsWasOpen ? state.settingsNonce + 1 : state.settingsNonce,
        },
        effects: [{ type: 'showError', message: action.message }],
      };
    }
  }
}
