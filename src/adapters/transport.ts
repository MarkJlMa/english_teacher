import type {
  Catalog,
  ExpressionPair,
  ProviderConfig,
  ProviderPayload,
  Turn,
} from '../session/types.ts';

export class TransportError extends Error {
  status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = 'TransportError';
    this.status = status;
  }
}

export interface ChatRequestPayload {
  scenarioId: string;
  turns: Turn[];
  provider?: ProviderPayload;
}

export interface ChatResult {
  teacherReply: string;
  expressionPairs: ExpressionPair[];
}

export interface CatalogResult {
  catalog: Catalog;
  envHasKey: boolean;
}

export interface ModelListRequest {
  provider?: ProviderConfig;
}

export interface Transport {
  loadCatalog(): Promise<CatalogResult>;
  requestChat(payload: ChatRequestPayload): Promise<ChatResult>;
  listModels(payload: ModelListRequest): Promise<string[]>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isPair(value: unknown): value is ExpressionPair {
  return (
    isRecord(value) && typeof value.learner === 'string' && typeof value.teacher === 'string'
  );
}

function toCatalog(data: unknown): Catalog {
  const value = isRecord(data) ? data : {};
  return {
    personas: Array.isArray(value.personas) ? value.personas : [],
    scenarios: Array.isArray(value.scenarios) ? value.scenarios : [],
    providers: Array.isArray(value.providers) ? value.providers : [],
  };
}

export function createTransport(options: { fetchImpl?: typeof fetch } = {}): Transport {
  const fetchImpl: typeof fetch =
    options.fetchImpl ?? ((input, init) => globalThis.fetch(input, init));

  return {
    async loadCatalog() {
      let response: Response;
      try {
        response = await fetchImpl('/api/catalog');
      } catch {
        throw new TransportError('无法加载课程目录，请确认本地服务正在运行。');
      }
      if (!response.ok) {
        throw new TransportError('无法加载课程目录，请确认本地服务正在运行。');
      }
      let data: unknown;
      try {
        data = await response.json();
      } catch {
        throw new TransportError('无法加载课程目录，请确认本地服务正在运行。');
      }

      let envHasKey = false;
      try {
        const statusResponse = await fetchImpl('/api/config-status');
        if (statusResponse.ok) {
          const status: unknown = await statusResponse.json();
          envHasKey = isRecord(status) && Boolean(status.hasEnvKey);
        }
      } catch {
        envHasKey = false;
      }

      return { catalog: toCatalog(data), envHasKey };
    },

    async requestChat({ scenarioId, turns, provider }) {
      let response: Response;
      try {
        response = await fetchImpl('/api/chat', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ scenarioId, turns, provider }),
        });
      } catch {
        throw new TransportError('无法连接本地服务，请确认服务正在运行后重试。');
      }

      let data: unknown = null;
      try {
        data = await response.json();
      } catch {
        data = null;
      }

      if (!response.ok) {
        const message =
          isRecord(data) && typeof data.error === 'string' && data.error
            ? data.error
            : '老师暂时无法回复，请稍后重试。';
        throw new TransportError(message, response.status);
      }

      if (!isRecord(data) || typeof data.teacherReply !== 'string' || !data.teacherReply) {
        throw new TransportError('老师返回内容格式异常，请重试一轮。');
      }

      const expressionPairs = Array.isArray(data.expressionPairs)
        ? data.expressionPairs.filter(isPair)
        : [];
      return { teacherReply: data.teacherReply, expressionPairs };
    },

    async listModels({ provider }) {
      let response: Response;
      try {
        response = await fetchImpl('/api/models', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ provider }),
        });
      } catch {
        throw new TransportError('无法连接本地服务，请确认服务正在运行后重试。');
      }
      let data: unknown = null;
      try {
        data = await response.json();
      } catch {
        data = null;
      }
      if (!response.ok) {
        const message =
          isRecord(data) && typeof data.error === 'string' && data.error
            ? data.error
            : '获取模型列表失败，请直接填写模型名。';
        throw new TransportError(message, response.status);
      }
      const models =
        isRecord(data) && Array.isArray(data.models)
          ? data.models.filter((item): item is string => typeof item === 'string')
          : [];
      return models;
    },
  };
}
