import { personaPortrait } from '../adapters/assets.ts';
import type { Persona, SessionAction } from '../session/types.ts';

interface PersonaPickerProps {
  personas: Persona[];
  personaId: string | null;
  switchingPersona: boolean;
  hasScenario: boolean;
  dispatch(action: SessionAction): void;
}

export function PersonaPicker({
  personas,
  personaId,
  switchingPersona,
  hasScenario,
  dispatch,
}: PersonaPickerProps) {
  return (
    <section className="view">
      <div className="section-head">
        <span className="eyebrow">STEP 01 / CHOOSE YOUR TEACHER</span>
        <h2>先选一位陪你开口的老师</h2>
        <p>形象与朗读音色会一起生效，进入对话后也可以随时更换。</p>
      </div>
      <div className="persona-grid">
        {personas.map((persona) => (
          <button
            key={persona.id}
            type="button"
            className={`persona-card card${personaId === persona.id ? ' selected' : ''}`}
            onClick={() => dispatch({ type: 'personaSelected', personaId: persona.id })}
          >
            <img className="persona-photo" src={personaPortrait(persona)} alt={persona.label} />
            <h3>{persona.label}</h3>
            <p>{persona.description}</p>
            <span className="persona-cta">
              {switchingPersona ? '换成这位老师' : '选她 / 他开始'}
            </span>
          </button>
        ))}
      </div>
      <div className="persona-footer">
        {switchingPersona && hasScenario ? (
          <button
            className="btn btn-ghost"
            type="button"
            onClick={() => dispatch({ type: 'backToChat' })}
          >
            返回当前对话
          </button>
        ) : null}
      </div>
    </section>
  );
}
