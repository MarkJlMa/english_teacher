import type { Effect, SessionAction } from '../session/types.ts';
import type { SessionStore } from '../session/store.ts';
import type { SpeechAdapter } from './speech.ts';
import { TransportError } from './transport.ts';
import type { Transport } from './transport.ts';

export interface EffectRunner {
  dispatch(action: SessionAction): void;
  run(effects: Effect[]): void;
}

/**
 * Executes Session effects against host adapters and feeds device outcomes back as actions.
 * This is the only place where async transport work is wired to the pure state machine.
 */
export function createEffectRunner({
  store,
  speech,
  transport,
}: {
  store: SessionStore;
  speech: SpeechAdapter;
  transport: Transport;
}): EffectRunner {
  const runner: EffectRunner = {
    dispatch(action) {
      runner.run(store.dispatch(action));
    },

    run(effects) {
      for (const effect of effects) {
        switch (effect.type) {
          case 'speak':
            speech.speak(effect.text, effect.personaId);
            break;
          case 'cancelSpeech':
            speech.cancelSpeech();
            break;
          case 'startRecognition':
            speech.startRecognition();
            break;
          case 'stopRecognition':
            speech.stopRecognition(Boolean(effect.invalidate));
            break;
          case 'sendChat': {
            const { requestId, scenarioId, turns, provider, learnerText } = effect;
            transport
              .requestChat({ scenarioId, turns, provider })
              .then((result) => {
                runner.dispatch({
                  type: 'chatSucceeded',
                  requestId,
                  teacherReply: result.teacherReply,
                  expressionPairs: result.expressionPairs,
                });
              })
              .catch((error: unknown) => {
                const isTransportError = error instanceof TransportError;
                const rawMessage = error instanceof Error ? error.message : '';
                runner.dispatch({
                  type: 'chatFailed',
                  requestId,
                  message: rawMessage || '老师暂时无法回复，请稍后重试。',
                  learnerText,
                  openSettings: isTransportError && error.status === 503,
                });
              });
            break;
          }
          case 'showError':
          case 'clearError':
            // Errors are rendered from the Session snapshot; these effects exist for other hosts.
            break;
        }
      }
    },
  };

  return runner;
}
