/**
 * CORS for the edge functions.
 *
 * `Access-Control-Allow-Origin` must be exactly one origin or `*`; a
 * comma-separated list is invalid and a literal `null` matches no page at all.
 * The previous version fell back to `null` when `APP_ORIGIN` was unset, which
 * silently blocked every browser request with "Failed to send a request to the
 * Edge Function" — the same symptom as a missing function.
 *
 * Behaviour:
 *   - `APP_ORIGIN` unset  → echo the caller's origin. Safe because the endpoint
 *                            still requires a valid Supabase JWT; CORS is not
 *                            the authorization boundary here.
 *   - `APP_ORIGIN` set    → allow only the listed origins (comma-separated).
 */

const configuredOrigins = (Deno.env.get('APP_ORIGIN') ?? '')
  .split(',')
  .map((value) => value.trim())
  .filter(Boolean)

export function corsHeadersFor(request: Request): Record<string, string> {
  const origin = request.headers.get('Origin') ?? ''
  const allowOrigin = configuredOrigins.length === 0
    ? origin || '*'
    : configuredOrigins.includes(origin)
      ? origin
      : configuredOrigins[0]

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    Vary: 'Origin',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Content-Type': 'application/json',
  }
}

export function jsonResponse(body: unknown, request: Request, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: corsHeadersFor(request) })
}
