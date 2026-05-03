/**
 * Auth lifecycle simulator — Fix #2.
 * Tests the full token lifecycle: login → use → expire → refresh → concurrent → logout → post-logout.
 */
import type { AuthStep, AuthPhase } from "@/types";

export interface AuthConfig {
  loginUrl: string;
  loginBody: string;
  protectedUrl: string;
  refreshUrl: string;
  logoutUrl: string;
  tokenPath: string;       // JSONPath to token in login response e.g. $.token
  refreshTokenPath: string;
  tokenHeader: string;     // e.g. "Authorization"
  tokenPrefix: string;     // e.g. "Bearer "
}

function makeStep(phase: AuthPhase, note: string): AuthStep {
  return { phase, status: "pending", statusCode: null, ms: null, note };
}

async function proxyFetch(
  url: string,
  method: string,
  headers: Record<string, string>,
  body?: string
): Promise<{ status: number; body: unknown; ms: number }> {
  const t0 = Date.now();
  const resp = await fetch("/api/proxy", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url, method, headers, body }),
  });
  const ms = Date.now() - t0;
  const data = await resp.json() as { status: number; body: unknown };
  return { status: data.status, body: data.body, ms };
}

function extractValue(body: unknown, path: string): string | undefined {
  const parts = path.replace(/^\$\./, "").split(".");
  let cur: unknown = body;
  for (const p of parts) {
    if (cur == null || typeof cur !== "object") return undefined;
    cur = (cur as Record<string, unknown>)[p];
  }
  return cur !== undefined ? String(cur) : undefined;
}

export async function runAuthLifecycle(
  config: AuthConfig,
  onStep: (steps: AuthStep[]) => void
): Promise<AuthStep[]> {
  const steps: AuthStep[] = [
    makeStep("login", "POST credentials, capture access token"),
    makeStep("use_token", "GET protected resource with valid token"),
    makeStep("expired_token", "Request with deliberately invalid/expired token → expect 401"),
    makeStep("refresh", "Exchange refresh token for new access token"),
    makeStep("concurrent_refresh", "Fire two refresh requests simultaneously → both should succeed or one should win"),
    makeStep("logout", "POST to logout endpoint, invalidate token"),
    makeStep("post_logout", "Re-use old token after logout → expect 401"),
  ];

  const emit = (i: number, patch: Partial<AuthStep>) => {
    Object.assign(steps[i], patch);
    onStep([...steps]);
  };

  let accessToken = "";
  let refreshToken = "";

  // ── Phase 0: Login ──────────────────────────────────────────────────────
  emit(0, { status: "running" });
  try {
    const r = await proxyFetch(config.loginUrl, "POST", { "Content-Type": "application/json" }, config.loginBody);
    accessToken = extractValue(r.body, config.tokenPath) ?? "";
    refreshToken = extractValue(r.body, config.refreshTokenPath) ?? "";
    const ok = r.status < 300 && !!accessToken;
    emit(0, { status: ok ? "ok" : "fail", statusCode: r.status, ms: r.ms,
      note: ok ? `Token captured (${accessToken.substring(0, 16)}…)` : `Login failed — status ${r.status}` });
    if (!ok) { steps.slice(1).forEach((_, i) => emit(i + 1, { status: "skip" })); return steps; }
  } catch (e) {
    emit(0, { status: "fail", note: `Network error: ${(e as Error).message}` });
    steps.slice(1).forEach((_, i) => emit(i + 1, { status: "skip" }));
    return steps;
  }

  // ── Phase 1: Use valid token ─────────────────────────────────────────────
  emit(1, { status: "running" });
  try {
    const authHeader = { [config.tokenHeader]: `${config.tokenPrefix}${accessToken}` };
    const r = await proxyFetch(config.protectedUrl, "GET", { "Content-Type": "application/json", ...authHeader });
    const ok = r.status < 300;
    emit(1, { status: ok ? "ok" : "fail", statusCode: r.status, ms: r.ms,
      note: ok ? "Protected resource returned 2xx" : `Unexpected ${r.status} with valid token` });
  } catch (e) { emit(1, { status: "fail", note: (e as Error).message }); }

  // ── Phase 2: Expired/invalid token ──────────────────────────────────────
  emit(2, { status: "running" });
  try {
    const fakeToken = "INVALID.TOKEN.VALUE";
    const authHeader = { [config.tokenHeader]: `${config.tokenPrefix}${fakeToken}` };
    const r = await proxyFetch(config.protectedUrl, "GET", { "Content-Type": "application/json", ...authHeader });
    const ok = r.status === 401 || r.status === 403;
    emit(2, { status: ok ? "ok" : "fail", statusCode: r.status, ms: r.ms,
      note: ok ? "Correctly rejected invalid token (401/403)" : `Danger: server returned ${r.status} for invalid token` });
  } catch (e) { emit(2, { status: "fail", note: (e as Error).message }); }

  // ── Phase 3: Refresh ─────────────────────────────────────────────────────
  if (config.refreshUrl && refreshToken) {
    emit(3, { status: "running" });
    try {
      const r = await proxyFetch(config.refreshUrl, "POST",
        { "Content-Type": "application/json" },
        JSON.stringify({ refresh_token: refreshToken, refreshToken }));
      const newToken = extractValue(r.body, config.tokenPath) ?? "";
      const ok = r.status < 300 && !!newToken;
      if (ok) accessToken = newToken;
      emit(3, { status: ok ? "ok" : "fail", statusCode: r.status, ms: r.ms,
        note: ok ? "New access token obtained" : `Refresh failed — ${r.status}` });
    } catch (e) { emit(3, { status: "fail", note: (e as Error).message }); }
  } else {
    emit(3, { status: "skip", note: "No refresh URL configured" });
  }

  // ── Phase 4: Concurrent refresh race ─────────────────────────────────────
  if (config.refreshUrl && refreshToken) {
    emit(4, { status: "running" });
    try {
      const body = JSON.stringify({ refresh_token: refreshToken, refreshToken });
      const [r1, r2] = await Promise.all([
        proxyFetch(config.refreshUrl, "POST", { "Content-Type": "application/json" }, body),
        proxyFetch(config.refreshUrl, "POST", { "Content-Type": "application/json" }, body),
      ]);
      const bothOk = r1.status < 300 && r2.status < 300;
      const oneOk = r1.status < 300 || r2.status < 300;
      emit(4, { status: oneOk ? "ok" : "fail", statusCode: r1.status, ms: Math.max(r1.ms, r2.ms),
        note: bothOk
          ? `Both succeeded (${r1.status}/${r2.status}) — check if tokens are identical or distinct`
          : oneOk
          ? `One succeeded, one rejected (${r1.status}/${r2.status}) — correct single-use behaviour`
          : `Both failed (${r1.status}/${r2.status})` });
    } catch (e) { emit(4, { status: "fail", note: (e as Error).message }); }
  } else {
    emit(4, { status: "skip", note: "No refresh URL configured" });
  }

  // ── Phase 5: Logout ──────────────────────────────────────────────────────
  if (config.logoutUrl) {
    emit(5, { status: "running" });
    try {
      const authHeader = { [config.tokenHeader]: `${config.tokenPrefix}${accessToken}` };
      const r = await proxyFetch(config.logoutUrl, "POST", { "Content-Type": "application/json", ...authHeader });
      const ok = r.status < 300;
      emit(5, { status: ok ? "ok" : "fail", statusCode: r.status, ms: r.ms,
        note: ok ? "Logout succeeded" : `Logout returned ${r.status}` });
    } catch (e) { emit(5, { status: "fail", note: (e as Error).message }); }
  } else {
    emit(5, { status: "skip", note: "No logout URL configured" });
  }

  // ── Phase 6: Post-logout token reuse ─────────────────────────────────────
  emit(6, { status: "running" });
  try {
    const authHeader = { [config.tokenHeader]: `${config.tokenPrefix}${accessToken}` };
    const r = await proxyFetch(config.protectedUrl, "GET", { "Content-Type": "application/json", ...authHeader });
    const ok = r.status === 401 || r.status === 403;
    emit(6, { status: ok ? "ok" : "fail", statusCode: r.status, ms: r.ms,
      note: ok
        ? "Token correctly invalidated after logout (401/403)"
        : `SECURITY RISK: Old token still works after logout (${r.status})` });
  } catch (e) { emit(6, { status: "fail", note: (e as Error).message }); }

  return steps;
}
