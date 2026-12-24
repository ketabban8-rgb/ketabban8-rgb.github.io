const encoder = new TextEncoder();
const decoder = new TextDecoder();

function jsonResponse(status: number, body: Record<string, unknown>, origin: string | null, allowedOrigin: string): Response {
  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Vary": "Origin",
  });
  if (origin === allowedOrigin) {
    headers.set("Access-Control-Allow-Origin", allowedOrigin);
    headers.set("Access-Control-Allow-Headers", "apikey, authorization, content-type, x-client-info");
    headers.set("Access-Control-Allow-Methods", "POST, OPTIONS");
  }
  return new Response(status === 204 ? null : JSON.stringify(body), { status, headers });
}

async function readLimitedBody(request: Request, maxBytes: number): Promise<string> {
  if (!request.body) throw new Error("EMPTY_BODY");
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new Error("BODY_TOO_LARGE");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return decoder.decode(bytes);
}

function stringField(value: unknown, maxLength: number): string | null {
  if (typeof value !== "string") return null;
  const clean = value.trim();
  return clean.length <= maxLength ? clean : null;
}

async function fingerprint(ip: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const digest = await crypto.subtle.sign("HMAC", key, encoder.encode(ip));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (request: Request) => {
  const allowedOrigin = Deno.env.get("ALLOWED_SITE_ORIGIN")?.trim() ?? "";
  const origin = request.headers.get("origin");
  if (!allowedOrigin || !origin || origin !== allowedOrigin) {
    return jsonResponse(403, { ok: false, error: "origin_not_allowed" }, origin, allowedOrigin);
  }
  if (request.method === "OPTIONS") return jsonResponse(204, {}, origin, allowedOrigin);
  if (request.method !== "POST") return jsonResponse(405, { ok: false, error: "method_not_allowed" }, origin, allowedOrigin);

  const supabaseUrl = Deno.env.get("SUPABASE_URL")?.trim() ?? "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")?.trim() ?? "";
  const rateLimitSecret = Deno.env.get("INQUIRY_RATE_LIMIT_SECRET") ?? "";
  if (!supabaseUrl || !serviceRoleKey || rateLimitSecret.length < 32) {
    return jsonResponse(503, { ok: false, error: "service_unavailable" }, origin, allowedOrigin);
  }

  const declaredLength = Number(request.headers.get("content-length") ?? "0");
  if (declaredLength > 8192) return jsonResponse(413, { ok: false, error: "request_too_large" }, origin, allowedOrigin);

  let payload: unknown;
  try {
    payload = JSON.parse(await readLimitedBody(request, 8192));
  } catch (error) {
    const tooLarge = error instanceof Error && error.message === "BODY_TOO_LARGE";
    return jsonResponse(tooLarge ? 413 : 400, { ok: false, error: tooLarge ? "request_too_large" : "invalid_json" }, origin, allowedOrigin);
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return jsonResponse(400, { ok: false, error: "invalid_payload" }, origin, allowedOrigin);
  }
  const body = payload as Record<string, unknown>;

  // Quietly accept honeypot submissions without storing them.
  if (typeof body.website === "string" && body.website.trim()) {
    return jsonResponse(202, { ok: true }, origin, allowedOrigin);
  }

  const name = stringField(body.name, 120);
  const email = stringField(body.email, 254);
  const phone = stringField(body.phone ?? "", 40);
  const category = stringField(body.category ?? "", 80);
  const budget = stringField(body.budget ?? "", 80);
  const message = stringField(body.message, 5000);
  if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !message || message.length < 10) {
    return jsonResponse(400, { ok: false, error: "invalid_fields" }, origin, allowedOrigin);
  }

  // Use only the proxy-provided single-client address; do not trust a caller-controlled
  // X-Forwarded-For value, which could let a client rotate identities to evade limits.
  const forwarded = request.headers.get("cf-connecting-ip")?.trim() ?? "";
  if (!forwarded) return jsonResponse(503, { ok: false, error: "rate_limit_unavailable" }, origin, allowedOrigin);

  try {
    const ipFingerprint = await fingerprint(forwarded, rateLimitSecret);
    const rpcResponse = await fetch(`${supabaseUrl}/rest/v1/rpc/submit_public_inquiry`, {
      method: "POST",
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      },
      body: JSON.stringify({
        p_name: name,
        p_email: email,
        p_phone: phone,
        p_category: category,
        p_budget: budget,
        p_message: message,
        p_ip_fingerprint: ipFingerprint,
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!rpcResponse.ok) return jsonResponse(503, { ok: false, error: "submission_unavailable" }, origin, allowedOrigin);
    const accepted: unknown = await rpcResponse.json();
    if (accepted !== true) return jsonResponse(429, { ok: false, error: "rate_limited" }, origin, allowedOrigin);
    return jsonResponse(201, { ok: true }, origin, allowedOrigin);
  } catch {
    return jsonResponse(503, { ok: false, error: "submission_unavailable" }, origin, allowedOrigin);
  }
});
