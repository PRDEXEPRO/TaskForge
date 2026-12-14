/** Sunucunun `{ error: { code, message, details } }` biçimindeki hatası. */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
  }
}

type TokenProvider = () => string | null;
type UnauthorizedHandler = () => void;

/**
 * Tüm HTTP çağrılarının geçtiği tek nokta (Adapter): fetch ayrıntılarını,
 * kimlik doğrulama başlığını ve hata dönüşümünü bileşenlerden gizler.
 */
class HttpClient {
  private getToken: TokenProvider = () => null;
  private onUnauthorized: UnauthorizedHandler = () => undefined;

  configure(getToken: TokenProvider, onUnauthorized: UnauthorizedHandler): void {
    this.getToken = getToken;
    this.onUnauthorized = onUnauthorized;
  }

  get<T>(path: string): Promise<T> {
    return this.request<T>('GET', path);
  }

  post<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>('POST', path, body);
  }

  patch<T>(path: string, body: unknown): Promise<T> {
    return this.request<T>('PATCH', path, body);
  }

  delete(path: string): Promise<void> {
    return this.request<void>('DELETE', path);
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    const token = this.getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body !== undefined) headers['Content-Type'] = 'application/json';

    let response: Response;
    try {
      response = await fetch(`/api${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new ApiError(0, 'NETWORK_ERROR', 'Sunucuya ulaşılamadı. Bağlantınızı kontrol edin.');
    }

    if (response.status === 204) return undefined as T;

    const data = await response.json().catch(() => null);
    if (!response.ok) {
      if (response.status === 401 && token) this.onUnauthorized();
      const error = data?.error;
      throw new ApiError(
        response.status,
        error?.code ?? 'UNKNOWN',
        error?.message ?? `İstek başarısız (${response.status}).`,
        error?.details,
      );
    }
    return data as T;
  }
}

export const http = new HttpClient();
