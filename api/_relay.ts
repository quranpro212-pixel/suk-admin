/**
 * Relay logic for /api/v1/* → Render API (used by the Vercel Function in api/proxy.ts).
 *
 * vercel.json rewrites `/api/v1/:path*` to `/api/proxy?__path=:path*`, so the original path
 * arrives in `__path` and any other query parameters are passed through unchanged.
 *
 * Security properties:
 *  - only an allow-list of client headers is forwarded (spoofed x-suk-* headers are dropped);
 *  - the shared secret + client IP let the API rate-limit per admin IP, not per Vercel IP;
 *  - the target is fixed to API_ORIGIN, the path is constrained to /api/v1/..., and redirects
 *    are never followed, so this cannot be used as an open proxy.
 */

const FORWARDED_REQUEST_HEADERS = [
  'accept',
  'accept-language',
  'authorization',
  'content-type',
  'cookie',
  'origin',
  'user-agent',
  'x-request-id',
];

const HOP_BY_HOP_RESPONSE_HEADERS = new Set([
  'connection',
  'keep-alive',
  'transfer-encoding',
  'content-encoding',
  'content-length',
  'set-cookie', // re-added individually below
]);

const SAFE_PATH = /^[A-Za-z0-9\-._~/%]*$/;

export interface RelayOptions {
  apiOrigin: string;
  secret?: string;
  clientIp?: string;
  fetchImpl?: typeof fetch;
}

function json(status: number, message: string): Response {
  return new Response(JSON.stringify({ statusCode: status, error: 'Proxy Error', message }), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

export async function relay(request: Request, opts: RelayOptions): Promise<Response> {
  const incoming = new URL(request.url);
  const path = incoming.searchParams.get('__path') ?? '';
  if (!SAFE_PATH.test(path) || path.split('/').some((seg) => seg === '..')) {
    return json(400, 'Invalid API path.');
  }

  const target = new URL(`/api/v1/${path.replace(/^\/+/, '')}`, opts.apiOrigin);
  incoming.searchParams.forEach((value, key) => {
    if (key !== '__path') target.searchParams.append(key, value);
  });

  const headers = new Headers();
  for (const name of FORWARDED_REQUEST_HEADERS) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  if (opts.secret && opts.clientIp) {
    headers.set('x-suk-proxy-secret', opts.secret);
    headers.set('x-suk-client-ip', opts.clientIp);
  }

  const hasBody = !['GET', 'HEAD'].includes(request.method);
  let upstream: Response;
  try {
    upstream = await (opts.fetchImpl ?? fetch)(target, {
      method: request.method,
      headers,
      body: hasBody ? await request.arrayBuffer() : undefined,
      redirect: 'manual',
      // Generous: on Render's free plan the API sleeps when idle and takes up to ~1 minute to wake.
      signal: AbortSignal.timeout(70_000),
    });
  } catch {
    return json(502, 'The SUK API is unreachable. It may be starting up — try again in a moment.');
  }

  const out = new Headers();
  upstream.headers.forEach((value, key) => {
    if (!HOP_BY_HOP_RESPONSE_HEADERS.has(key.toLowerCase())) out.set(key, value);
  });
  // Multiple Set-Cookie headers must be preserved individually.
  for (const cookie of upstream.headers.getSetCookie()) out.append('set-cookie', cookie);
  out.set('cache-control', 'no-store');

  return new Response(upstream.status === 204 || upstream.status === 304 ? null : upstream.body, {
    status: upstream.status,
    headers: out,
  });
}
