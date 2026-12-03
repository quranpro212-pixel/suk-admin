import { ipAddress } from '@vercel/functions';
import { relay } from './_relay.js';

/**
 * Vercel Function: same-origin relay from the admin console to the Render API.
 * Configure API_ORIGIN and SUK_PROXY_SECRET in the Vercel project settings.
 */
function handle(request: Request): Promise<Response> | Response {
  const apiOrigin = process.env.API_ORIGIN;
  if (!apiOrigin) {
    return new Response(JSON.stringify({ statusCode: 503, error: 'Service Unavailable', message: 'API_ORIGIN is not configured.' }), {
      status: 503,
      headers: { 'content-type': 'application/json' },
    });
  }
  return relay(request, {
    apiOrigin,
    secret: process.env.SUK_PROXY_SECRET,
    clientIp: ipAddress(request),
  });
}

export const GET = handle;
export const POST = handle;
export const PATCH = handle;
export const DELETE = handle;
