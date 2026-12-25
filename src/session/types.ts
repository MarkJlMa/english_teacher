export type Role = 'teacher' | 'learner';

export interface Turn {
  role: Role;
  content: string;
}

export interface ExpressionPair {
  learner: string;
  teacher: string;
}

export interface Persona {
  id: string;
  label: string;
  description: string;
  image: string;
}

export interface Scenario {
  id: string;
  title: string;
  tagline: string;
  counterpartRole?: string;
  openingLine: string;
  guidanceAngles?: string[];
}

export type Protocol = 'openai' | 'anthropic';

export interface ProviderInfo {
  id: string;
  name: string;
  group: string;
  protocol: Protocol;
  baseUrl: string;
  defaultModel: string;
  suggestedModels?: string[];
  keyOptional?: boolean;
  modelHint?: string;
}

export interface ProviderConfig {
  providerId: string;
  protocol: Protocol;
  baseUrl: string;
  model: string;
  apiKey: string;
  keyOptional?: boolean;
}

export interface ProviderPayload {
  providerId: string;
  protocol: Protocol;
  baseUrl: string;
  apiKey: string;
  model: string;
  keyOptional: boolean;
}

export interface Catalog {
  personas: Persona[];
  scenarios: Scenario[];
  providers: ProviderInfo[];
}

/** The in-memory practice run: one Teacher Persona, one Scenario, turns and pairs. */
export type SessionView = 'persona' | 'scenarios' | 'chat';

/**
 * idle: nothing pending.
 * listening: browser recognition is capturing speech.
 * confirming: a transcript sits in the input waiting for the Learner to confirm/edit.
 * waiting: a chat request is in flight; no other turn may start.
 */
export type SessionPhase = 'idle' | 'listening' | 'confirming' | 'waiting';

export type StatusKind = '' | 'listening' | 'error';

export interface SessionStatus {
  text: string;
  kind: StatusKind;
}

export interface SessionState {
  catalog: Catalog | null;
  envHasKey: boolean;
  view: SessionView;
  personaId: string | null;
  scenarioId: string | null;
  turns: Turn[];
  pairs: ExpressionPair[];
  phase: SessionPhase;
  transcript: string;
  /** True once speech recognition has produced text for the current draft (drives re-record). */
  hasTranscript: boolean;
  muted: boolean;
  /** True while the Teacher's TTS utterance is playing; drives the presence layer. */
  speaking: boolean;
  /** The utterance currently being spoken, used to time mouth frames. */
  speakingText: string | null;
  /** True while the Learner is picking a replacement Teacher Persona without leaving the chat. */
  switchingPersona: boolean;
  settingsOpen: boolean;
  /** Bumped whenever the settings form must remount with fresh initial values. */
  settingsNonce: number;
  providerConfig: ProviderConfig | null;
  pendingRequestId: number | null;
  pendingLearnerText: string | null;
  nextRequestId: number;
  error: string | null;
  status: SessionStatus;
}

/**
 * Closed set of commands the Session emits for host adapters to execute.
 * Rendering is driven by state snapshots, not by an effect.
 */
export type Effect =
  | { type: 'speak'; text: string; personaId: string | null }
  | { type: 'cancelSpeech' }
  | { type: 'startRecognition' }
  | { type: 'stopRecognition'; invalidate?: boolean }
  | {
      type: 'sendChat';
      requestId: number;
      scenarioId: string;
      turns: Turn[];
      provider: ProviderPayload | undefined;
      learnerText: string;
    }
  | { type: 'showError'; message: string }
  | { type: 'clearError' };

export type SessionAction =
  | {
      type: 'catalogLoaded';
      catalog: Catalog;
      envHasKey: boolean;
      providerConfig: ProviderConfig | null;
    }
  | { type: 'catalogFailed' }
  | { type: 'speechUnsupported' }
  | { type: 'speechStarted'; text: string }
  | { type: 'speechEnded' }
  | { type: 'personaSelected'; personaId: string }
  | { type: 'scenarioSelected'; scenarioId: string }
  | { type: 'backToChat' }
  | { type: 'switchPersonaRequested' }
  | { type: 'switchScenarioRequested' }
  | { type: 'settingsOpened' }
  | { type: 'settingsClosed' }
  | { type: 'settingsSaved'; config: ProviderConfig }
  | { type: 'providerKeyCleared' }
  | { type: 'providerConfigReset' }
  | { type: 'errorRaised'; message: string }
  | { type: 'muteToggled' }
  | { type: 'micPressed' }
  | { type: 'recognitionStarted' }
  | { type: 'recognitionTranscript'; text: string }
  | { type: 'recognitionFailed'; message: string }
  | { type: 'recognitionEnded'; hadError: boolean }
  | { type: 'transcriptChanged'; text: string }
  | { type: 'rerecordRequested' }
  | { type: 'sendRequested' }
  | {
      type: 'chatSucceeded';
      requestId: number;
      teacherReply: string;
      expressionPairs: ExpressionPair[];
    }
  | {
      type: 'chatFailed';
      requestId: number;
      message: string;
      learnerText?: string;
      openSettings?: boolean;
    };

export interface ReduceResult {
  state: SessionState;
  effects: Effect[];
}
