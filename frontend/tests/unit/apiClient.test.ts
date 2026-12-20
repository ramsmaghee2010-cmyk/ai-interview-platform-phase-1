/** API client and ApiError handling (S9-02, S7-07). */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError, request } from '@/lib/api/client';

function mockFetch(impl: (url: string, init: RequestInit) => Promise<Response>) {
  vi.stubGlobal('fetch', vi.fn(impl));
}
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

afterEach(() => vi.unstubAllGlobals());

describe('request()', () => {
  it('sends bearer token and JSON body, returns parsed data', async () => {
    let seen: { url: string; init: RequestInit } | null = null;
    mockFetch(async (url, init) => {
      seen = { url, init };
      return json(200, { ok: true });
    });
    const out = await request<{ ok: boolean }>('POST', '/x', { token: 't0k', body: { a: 1 }, query: { q: '1' } });
    expect(out.ok).toBe(true);
    expect(seen!.url).toBe('http://localhost:8000/api/v1/x?q=1');
    const h = seen!.init.headers as Record<string, string>;
    expect(h.Authorization).toBe('Bearer t0k');
    expect(h['Content-Type']).toBe('application/json');
    expect(seen!.init.body).toBe('{"a":1}');
  });

  it('parses the error envelope into a typed ApiError', async () => {
    mockFetch(async () =>
      json(409, { error: { code: 'CONSENT_REQUIRED', message: 'Please accept first.', recoverable: true, retry_after_s: null, field: null } }),
    );
    const err = await request('GET', '/x').catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ code: 'CONSENT_REQUIRED', status: 409, message: 'Please accept first.', recoverable: true, field: null });
  });

  it('keeps field, recoverable and retry_after_s', async () => {
    mockFetch(async () =>
      json(422, { error: { code: 'VALIDATION_FAILED', message: 'bad', recoverable: false, retry_after_s: 7, field: 'name' } }),
    );
    const err = (await request('GET', '/x').catch((e) => e)) as ApiError;
    expect(err.field).toBe('name');
    expect(err.recoverable).toBe(false);
    expect(err.retryAfterS).toBe(7);
  });

  it('flags a vanished session', async () => {
    for (const status of [401, 404, 410]) {
      mockFetch(async () => json(status, { error: { code: 'NOT_FOUND', message: 'gone', recoverable: false, retry_after_s: null, field: null } }));
      const err = (await request('GET', '/x').catch((e) => e)) as ApiError;
      expect(err.isSessionGone).toBe(true);
    }
    mockFetch(async () => json(422, { error: { code: 'VALIDATION_FAILED', message: 'x', recoverable: true, retry_after_s: null, field: null } }));
    expect(((await request('GET', '/x').catch((e) => e)) as ApiError).isSessionGone).toBe(false);
  });

  it('handles a non-envelope error body without leaking it', async () => {
    mockFetch(async () => new Response('<html>stack trace</html>', { status: 502 }));
    const err = (await request('GET', '/x').catch((e) => e)) as ApiError;
    expect(err.code).toBe('UNKNOWN');
    expect(err.message).not.toContain('stack');
  });

  it('maps a network failure to a plain-language NETWORK_ERROR', async () => {
    mockFetch(async () => {
      throw new TypeError('Failed to fetch');
    });
    const err = (await request('GET', '/x').catch((e) => e)) as ApiError;
    expect(err.code).toBe('NETWORK_ERROR');
    expect(err.message).toMatch(/couldn.t reach the server/);
    expect(err.recoverable).toBe(true);
  });

  it('times out', async () => {
    mockFetch((_u, init) => new Promise((_res, rej) => init.signal!.addEventListener('abort', () => rej(new DOMException('x', 'AbortError')))));
    const err = (await request('GET', '/x', { timeoutMs: 20 }).catch((e) => e)) as ApiError;
    expect(err.code).toBe('TIMEOUT');
  });

  it('returns undefined for 204', async () => {
    mockFetch(async () => new Response(null, { status: 204 }));
    expect(await api.deleteData('s', 't')).toBeUndefined();
  });
});

describe('api helpers use the documented paths', () => {
  it('builds the level-suggestion query', async () => {
    const urls: string[] = [];
    mockFetch(async (u) => {
      urls.push(u);
      return json(200, { years: 1, bands: ['fresher', 'junior'], preselected: null, must_choose: true });
    });
    await api.getLevelSuggestion('sid', 'tok', '1');
    expect(urls[0]).toBe('http://localhost:8000/api/v1/sessions/sid/level-suggestion?years=1');
  });
});
