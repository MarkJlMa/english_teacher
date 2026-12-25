import type { SessionClient } from '../adapters/client.ts';
import { providerBadgeFor } from '../session/selectors.ts';
import { ChatView } from './ChatView.tsx';
import { PersonaPicker } from './PersonaPicker.tsx';
import { ScenarioCatalog } from './ScenarioCatalog.tsx';
import { SettingsModal } from './SettingsModal.tsx';
import { useSessionState } from './useSessionState.ts';

export function App({ client }: { client: SessionClient }) {
  const state = useSessionState(client.store);
  const dispatch = client.dispatch;
  const badge = providerBadgeFor(state);
  const personas = state.catalog?.personas ?? [];
  const scenarios = state.catalog?.scenarios ?? [];
  const providers = state.catalog?.providers ?? [];

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">ET</span>
          <div>
            <h1>English Teacher</h1>
            <p>情景口语陪练 · B1</p>
          </div>
        </div>
        <div className="topbar-right">
          <span className={`provider-badge${badge.configured ? ' configured' : ''}`}>
            {badge.text}
          </span>
          <button
            className="btn btn-subtle"
            type="button"
            onClick={() => dispatch({ type: 'settingsOpened' })}
          >
            模型设置
          </button>
        </div>
      </header>

      {state.error ? (
        <div className="error-banner" role="alert">
          <span>{state.error}</span>
        </div>
      ) : null}

      <main>
        {state.view === 'persona' ? (
          <PersonaPicker
            personas={personas}
            personaId={state.personaId}
            switchingPersona={state.switchingPersona}
            hasScenario={Boolean(state.scenarioId)}
            dispatch={dispatch}
          />
        ) : null}
        {state.view === 'scenarios' ? (
          <ScenarioCatalog scenarios={scenarios} dispatch={dispatch} />
        ) : null}
        {state.view === 'chat' && state.catalog ? (
          <ChatView
            state={state}
            dispatch={dispatch}
            store={client.store}
            speechSupported={client.speechSupported}
          />
        ) : null}
      </main>

      {state.settingsOpen ? (
        <SettingsModal
          key={state.settingsNonce}
          providers={providers}
          providerConfig={state.providerConfig}
          dispatch={dispatch}
          onSave={client.saveProviderConfig}
          onClearKey={client.clearProviderKey}
          onReset={client.resetProviderConfig}
          onFetchModels={client.fetchModels}
        />
      ) : null}
    </div>
  );
}
