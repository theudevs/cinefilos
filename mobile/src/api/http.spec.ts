import { apiOrigin, HttpError, NetworkError, request, setUnauthorizedHandler } from './http';

describe('cliente HTTP', () => {
  const originalUrl = process.env.EXPO_PUBLIC_API_URL;
  const originalFetch = global.fetch;

  beforeEach(() => { process.env.EXPO_PUBLIC_API_URL = 'http://10.0.2.2:3000'; });
  afterEach(() => {
    process.env.EXPO_PUBLIC_API_URL = originalUrl;
    global.fetch = originalFetch;
    setUnauthorizedHandler(undefined);
    jest.clearAllMocks();
  });

  it('aceita apenas origem sem caminho ou credenciais', () => {
    expect(apiOrigin('http://10.0.2.2:3000')).toBe('http://10.0.2.2:3000');
    expect(() => apiOrigin('http://user:password@host:3000')).toThrow();
    expect(() => apiOrigin('http://host:3000/api')).toThrow();
  });

  it('envia Bearer e conteúdo JSON', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      headers: { get: () => 'application/json' },
      json: async () => ({ id: 3 }),
    });
    global.fetch = fetchMock;
    await expect(request('/pedidos', { method: 'POST', token: 'jwt', protected: true, body: { ingressos: [] } })).resolves.toEqual({ id: 3 });
    expect(fetchMock).toHaveBeenCalledWith('http://10.0.2.2:3000/pedidos', expect.objectContaining({
      headers: expect.objectContaining({ Authorization: 'Bearer jwt', 'Content-Type': 'application/json' }),
      body: JSON.stringify({ ingressos: [] }),
    }));
  });

  it('sinaliza 401 apenas em recurso protegido e conserva código HTTP', async () => {
    const onUnauthorized = jest.fn();
    setUnauthorizedHandler(onUnauthorized);
    global.fetch = jest.fn().mockResolvedValue({
      ok: false, status: 401,
      headers: { get: () => 'application/json' },
      json: async () => ({ code: 'TOKEN_EXPIRADO', message: 'Sessão expirada' }),
    });
    await expect(request('/pedidos', { token: 'antigo', protected: true })).rejects.toMatchObject({
      status: 401, code: 'TOKEN_EXPIRADO', message: 'Sessão expirada',
    } satisfies Partial<HttpError>);
    expect(onUnauthorized).toHaveBeenCalledWith('antigo');
    await expect(request('/auth/login', { method: 'POST' })).rejects.toBeInstanceOf(HttpError);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('normaliza falha de conexão', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('socket'));
    await expect(request('/filmes')).rejects.toBeInstanceOf(NetworkError);
  });
});
