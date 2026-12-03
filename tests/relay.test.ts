import { describe, expect, it, vi } from 'vitest';
import { relay } from '../api/_relay.js';

const API = 'https://api.example.test';

function capture() {
  const calls: { url: string; init: RequestInit }[] = [];
  const fetchImpl = vi.fn(async (url: URL | string, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    const headers = new Headers({ 'content-type': 'application/json' });
    headers.append('set-cookie', 'suk_admin_rt=abc; Path=/api/v1/admin/auth; HttpOnly');
    headers.append('set-cookie', 'other=1; Path=/');
    return new Response(JSON.stringify({ ok: true }), { status: 200, headers });
  }) as unknown as typeof fetch;
  return { calls, fetchImpl };
}

describe('admin API relay', () => {
  it('forwards path, query, allowed headers, body, secret and client IP', async () => {
    const { calls, fetchImpl } = capture();
    const req = new Request('https://admin.example.test/api/proxy?__path=admin/users&q=ade&page=2', {
      method: 'POST',
      headers: {
        authorization: 'Bearer t',
        origin: 'https://admin.example.test',
        'content-type': 'application/json',
        'x-suk-proxy-secret': 'spoofed',
        'x-suk-client-ip': '6.6.6.6',
        'x-evil': '1',
      },
      body: JSON.stringify({ a: 1 }),
    });
    const res = await relay(req, { apiOrigin: API, secret: 'real-secret', clientIp: '102.89.1.7', fetchImpl });

    expect(res.status).toBe(200);
    expect(calls[0].url).toBe(`${API}/api/v1/admin/users?q=ade&page=2`);
    const h = new Headers(calls[0].init.headers);
    expect(h.get('authorization')).toBe('Bearer t');
    expect(h.get('origin')).toBe('https://admin.example.test');
    expect(h.get('x-suk-proxy-secret')).toBe('real-secret');
    expect(h.get('x-suk-client-ip')).toBe('102.89.1.7');
    expect(h.get('x-evil')).toBeNull();
    expect(new TextDecoder().decode(calls[0].init.body as ArrayBuffer)).toBe('{"a":1}');
    expect(calls[0].init.redirect).toBe('manual');
  });

  it('passes every Set-Cookie header back to the browser', async () => {
    const { fetchImpl } = capture();
    const res = await relay(new Request('https://admin.example.test/api/proxy?__path=admin/auth/login', { method: 'POST' }), {
      apiOrigin: API,
      fetchImpl,
    });
    expect(res.headers.getSetCookie()).toEqual(['suk_admin_rt=abc; Path=/api/v1/admin/auth; HttpOnly', 'other=1; Path=/']);
    expect(res.headers.get('cache-control')).toBe('no-store');
  });

  it('never forwards client-supplied proxy headers when no secret is configured', async () => {
    const { calls, fetchImpl } = capture();
    await relay(new Request('https://admin.example.test/api/proxy?__path=health', { headers: { 'x-suk-proxy-secret': 'spoofed' } }), {
      apiOrigin: API,
      fetchImpl,
    });
    expect(new Headers(calls[0].init.headers).get('x-suk-proxy-secret')).toBeNull();
  });

  it('rejects path traversal and stays pinned to the API origin', async () => {
    const { calls, fetchImpl } = capture();
    for (const bad of ['../../etc', 'admin/../../x', 'http://evil.test/x', 'a?b']) {
      const res = await relay(new Request(`https://admin.example.test/api/proxy?__path=${encodeURIComponent(bad)}`), { apiOrigin: API, fetchImpl });
      expect(res.status).toBe(400);
    }
    expect(calls).toHaveLength(0);
  });

  it('returns a clean 502 when the API is unreachable', async () => {
    const fetchImpl = vi.fn(async () => {
      throw new Error('ECONNREFUSED');
    }) as unknown as typeof fetch;
    const res = await relay(new Request('https://admin.example.test/api/proxy?__path=health'), { apiOrigin: API, fetchImpl });
    expect(res.status).toBe(502);
  });
});
