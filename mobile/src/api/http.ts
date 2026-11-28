export type HttpOptions = Omit<RequestInit, 'body'> & {
  body?: unknown;
  token?: string;
  protected?: boolean;
};

export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string | undefined,
    message: string,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

export class NetworkError extends Error {
  constructor() {
    super('Não foi possível conectar à API. Verifique sua conexão e tente novamente.');
    this.name = 'NetworkError';
  }
}

let unauthorizedHandler: ((token: string | undefined) => void) | undefined;

export function setUnauthorizedHandler(handler: ((token: string | undefined) => void) | undefined): void {
  unauthorizedHandler = handler;
}

export function apiOrigin(value = process.env.EXPO_PUBLIC_API_URL): string {
  if (!value) throw new Error('Configure EXPO_PUBLIC_API_URL para uma origem alcançável pelo dispositivo.');
  const url = new URL(value);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash || url.pathname !== '/') {
    throw new Error('EXPO_PUBLIC_API_URL deve conter apenas a origem HTTP(S), sem credenciais ou caminho.');
  }
  return url.origin;
}

function messageFrom(payload: unknown, fallback: string): string {
  if (payload && typeof payload === 'object' && 'message' in payload) {
    const value = payload.message;
    if (typeof value === 'string') return value;
    if (Array.isArray(value) && value.every((item) => typeof item === 'string')) return value.join('\n');
  }
  return fallback;
}

export async function request<T>(path: `/${string}`, options: HttpOptions = {}): Promise<T> {
  const { body, token, protected: isProtected = false, headers, ...rest } = options;
  const target = `${apiOrigin()}${path}`;
  let response: Response;
  try {
    response = await fetch(target, {
      ...rest,
      headers: {
        Accept: 'application/json',
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new NetworkError();
  }

  const contentType = response.headers.get('content-type') ?? '';
  let payload: unknown;
  try {
    payload = contentType.includes('application/json') ? await response.json() : await response.text();
  } catch {
    payload = undefined;
  }
  if (!response.ok) {
    if (response.status === 401 && isProtected) unauthorizedHandler?.(token);
    const code = payload && typeof payload === 'object' && 'code' in payload && typeof payload.code === 'string'
      ? payload.code : undefined;
    throw new HttpError(response.status, code, messageFrom(payload, `Erro HTTP ${response.status}`));
  }
  return payload as T;
}
