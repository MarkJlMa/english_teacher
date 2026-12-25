import { useEffect, useRef } from 'react';
import { personaPortrait } from '../adapters/assets.ts';
import { PresenceStage } from '../presence/PresenceStage.tsx';
import type { SessionStore } from '../session/store.ts';
import type { SessionAction, SessionState } from '../session/types.ts';
import { ExpressionPairs } from './ExpressionPairs.tsx';

interface ChatViewProps {
  state: SessionState;
  dispatch(action: SessionAction): void;
  store: SessionStore;
  speechSupported: boolean;
}

export function ChatView({ state, dispatch, store, speechSupported }: ChatViewProps) {
  const messagesRef = useRef<HTMLDivElement>(null);
  const catalog = state.catalog;
  const persona = catalog?.personas.find((item) => item.id === state.personaId) ?? catalog?.personas[0];
  const scenario = catalog?.scenarios.find((item) => item.id === state.scenarioId);

  useEffect(() => {
    const node = messagesRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [state.turns]);

  if (!persona || !scenario) return null;

  const portraitSrc = personaPortrait(persona);
  const listening = state.phase === 'listening';
  const waiting = state.phase === 'waiting';
  const showRerecord = listening || state.hasTranscript;
  const canSend = !waiting && !listening && Boolean(state.transcript.trim());
  const statusClass = `status${state.status.kind ? ` ${state.status.kind}` : ''}`;

  return (
    <section className="view">
      <div className="chat-layout">
        <div className="chat-main card">
          <PresenceStage store={store} />
          <div className="teacher-bar">
            <img className="teacher-portrait" src={portraitSrc} alt="Teacher" />
            <div className="teacher-meta">
              <div className="teacher-name-row">
                <strong>{`${persona.label} · English Teacher`}</strong>
                <span className="badge">{scenario.title}</span>
              </div>
              <p>{scenario.tagline}</p>
            </div>
            <div className="teacher-actions">
              <button
                className="btn btn-subtle"
                type="button"
                disabled={waiting}
                onClick={() => dispatch({ type: 'switchPersonaRequested' })}
              >
                换老师
              </button>
              <button
                className="btn btn-subtle"
                type="button"
                disabled={waiting}
                onClick={() => dispatch({ type: 'switchScenarioRequested' })}
              >
                换情景
              </button>
              <button
                className="btn btn-subtle"
                type="button"
                aria-pressed={state.muted}
                onClick={() => dispatch({ type: 'muteToggled' })}
              >
                {state.muted ? '恢复朗读' : '静音'}
              </button>
            </div>
          </div>

          <div ref={messagesRef} className="messages" role="log" aria-live="polite">
            {state.turns.map((turn, index) => (
              <div key={index} className={`msg-row ${turn.role}`}>
                {turn.role === 'teacher' ? (
                  <img className="msg-portrait" src={portraitSrc} alt="Teacher" />
                ) : (
                  <div className="msg-portrait learner-portrait">You</div>
                )}
                <div>
                  <div className="msg-role">{turn.role === 'teacher' ? 'Teacher' : 'You'}</div>
                  <div className="bubble">{turn.content}</div>
                </div>
              </div>
            ))}
          </div>

          <div className="composer">
            <div className={statusClass}>{state.status.text}</div>
            <div className="input-row">
              <button
                className={`mic-btn${listening ? ' recording' : ''}`}
                type="button"
                title={
                  speechSupported
                    ? '语音输入'
                    : '当前浏览器不支持语音识别，请直接打字（推荐 Chrome / Edge）'
                }
                disabled={!speechSupported || waiting}
                onClick={() => dispatch({ type: 'micPressed' })}
              >
                <svg
                  className="mic-icon"
                  viewBox="0 0 24 24"
                  width="18"
                  height="18"
                  aria-hidden="true"
                >
                  <path
                    d="M12 14a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v5a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0M12 19v3m-4 0h8"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <span>{listening ? '停止' : '说英语'}</span>
              </button>
              <input
                type="text"
                placeholder="说出的话会落在这里，确认后发送；也可以直接打字"
                autoComplete="off"
                value={state.transcript}
                disabled={waiting}
                onChange={(event) => dispatch({ type: 'transcriptChanged', text: event.target.value })}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                    dispatch({ type: 'sendRequested' });
                  }
                }}
              />
              {showRerecord ? (
                <button
                  className="btn btn-subtle"
                  type="button"
                  disabled={waiting}
                  onClick={() => dispatch({ type: 'rerecordRequested' })}
                >
                  重录
                </button>
              ) : null}
              <button
                className="btn btn-primary"
                type="button"
                disabled={!canSend}
                onClick={() => dispatch({ type: 'sendRequested' })}
              >
                发送
              </button>
            </div>
          </div>
        </div>

        <ExpressionPairs pairs={state.pairs} />
      </div>
    </section>
  );
}
