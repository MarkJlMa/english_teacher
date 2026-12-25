import type { Scenario, SessionAction } from '../session/types.ts';

interface ScenarioCatalogProps {
  scenarios: Scenario[];
  dispatch(action: SessionAction): void;
}

export function ScenarioCatalog({ scenarios, dispatch }: ScenarioCatalogProps) {
  return (
    <section className="view">
      <div className="section-head">
        <span className="eyebrow">STEP 02 / CHOOSE A SCENARIO</span>
        <h2>选一个情景，开始用英语聊</h2>
        <p>老师会扮演情景中的对手角色，全程英文引导，直到你想换话题。</p>
      </div>
      <div className="scenario-grid">
        {scenarios.map((scenario, index) => (
          <button
            key={scenario.id}
            type="button"
            className="scenario-card card"
            onClick={() => dispatch({ type: 'scenarioSelected', scenarioId: scenario.id })}
          >
            <span className="scenario-index">SCENARIO {String(index + 1).padStart(2, '0')}</span>
            <h3>{scenario.title}</h3>
            <p>{scenario.tagline}</p>
            <span className="scenario-go">进入情景 →</span>
          </button>
        ))}
      </div>
    </section>
  );
}
