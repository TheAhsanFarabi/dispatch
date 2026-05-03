import type { FuzzStrategy, FuzzResult, FuzzAnomaly } from "@/types";

const XSS_STRINGS = [
  '<script>alert(1)</script>',
  '"><img src=x onerror=alert(1)>',
  "'; DROP TABLE users; --",
  "${7*7}",
  "{{7*7}}",
];

const SQL_STRINGS = [
  "' OR '1'='1",
  "1; DROP TABLE users--",
  "' UNION SELECT null,null,null--",
  "admin'--",
  "' OR 1=1--",
];

const BOUNDARY_NUMBERS = [0, -1, 1, 2147483647, -2147483648, 9007199254740991, -9007199254740991, 0.000000001, 999999999999999];

type Mutation = { strategy: FuzzStrategy; body: string };

function set_(obj: Record<string, unknown>, key: string, value: unknown): Record<string, unknown> {
  return { ...obj, [key]: value };
}

function nullAllFields(obj: Record<string, unknown>): Mutation[] {
  return Object.keys(obj).map((k) => ({ strategy: "null_fields" as FuzzStrategy, body: JSON.stringify(set_(obj, k, null)) }));
}
function emptyStrings(obj: Record<string, unknown>): Mutation[] {
  return Object.keys(obj).map((k) => ({ strategy: "empty_strings" as FuzzStrategy, body: JSON.stringify(set_(obj, k, "")) }));
}
function xssFields(obj: Record<string, unknown>): Mutation[] {
  return Object.keys(obj).flatMap((k) => XSS_STRINGS.slice(0, 2).map((xss) => ({ strategy: "xss_strings" as FuzzStrategy, body: JSON.stringify(set_(obj, k, xss)) })));
}
function sqlFields(obj: Record<string, unknown>): Mutation[] {
  return Object.keys(obj).flatMap((k) => SQL_STRINGS.slice(0, 2).map((s) => ({ strategy: "sql_injection" as FuzzStrategy, body: JSON.stringify(set_(obj, k, s)) })));
}
function boundaryFields(obj: Record<string, unknown>): Mutation[] {
  return Object.keys(obj).flatMap((k) => BOUNDARY_NUMBERS.slice(0, 3).map((n) => ({ strategy: "boundary_numbers" as FuzzStrategy, body: JSON.stringify(set_(obj, k, n)) })));
}
function typeConfusion(obj: Record<string, unknown>): Mutation[] {
  const out: Mutation[] = [];
  for (const k of Object.keys(obj)) {
    const v = obj[k];
    if (typeof v === "string") out.push({ strategy: "type_confusion", body: JSON.stringify(set_(obj, k, 12345)) });
    if (typeof v === "number") out.push({ strategy: "type_confusion", body: JSON.stringify(set_(obj, k, "not_a_number")) });
    if (typeof v === "boolean") out.push({ strategy: "type_confusion", body: JSON.stringify(set_(obj, k, "yes")) });
    out.push({ strategy: "type_confusion", body: JSON.stringify(set_(obj, k, [])) });
  }
  return out;
}
function extraFields(obj: Record<string, unknown>): Mutation[] {
  return [
    { strategy: "extra_fields" as FuzzStrategy, body: JSON.stringify({ ...obj, admin: true, role: "superuser" }) },
    { strategy: "extra_fields" as FuzzStrategy, body: JSON.stringify({ ...obj, id: 99999, userId: 1 }) },
    { strategy: "extra_fields" as FuzzStrategy, body: JSON.stringify({ ...obj, isAdmin: true, isStaff: true }) },
  ];
}
function missingFields(obj: Record<string, unknown>): Mutation[] {
  return Object.keys(obj).map((k) => {
    const copy = { ...obj };
    delete copy[k];
    return { strategy: "missing_fields" as FuzzStrategy, body: JSON.stringify(copy) };
  });
}

export function generateMutations(baseBody: string, strategies: FuzzStrategy[]): Mutation[] {
  let parsed: Record<string, unknown> = {};
  try {
    parsed = JSON.parse(baseBody) as Record<string, unknown>;
  } catch {
    const out: Mutation[] = [];
    if (strategies.includes("xss_strings")) out.push(...XSS_STRINGS.map((s) => ({ strategy: "xss_strings" as FuzzStrategy, body: s })));
    if (strategies.includes("sql_injection")) out.push(...SQL_STRINGS.map((s) => ({ strategy: "sql_injection" as FuzzStrategy, body: s })));
    return out.slice(0, 40);
  }

  const out: Mutation[] = [];
  if (strategies.includes("null_fields"))      out.push(...nullAllFields(parsed));
  if (strategies.includes("empty_strings"))    out.push(...emptyStrings(parsed));
  if (strategies.includes("xss_strings"))      out.push(...xssFields(parsed));
  if (strategies.includes("sql_injection"))    out.push(...sqlFields(parsed));
  if (strategies.includes("boundary_numbers")) out.push(...boundaryFields(parsed));
  if (strategies.includes("type_confusion"))   out.push(...typeConfusion(parsed));
  if (strategies.includes("extra_fields"))     out.push(...extraFields(parsed));
  if (strategies.includes("missing_fields"))   out.push(...missingFields(parsed));
  return out.slice(0, 40);
}

export function classifyAnomaly(status: number, body: unknown, ms: number, baselineStatus: number): FuzzAnomaly | null {
  const bodyStr = typeof body === "string" ? body : JSON.stringify(body ?? "");
  if (ms > 5000) return "slow_response";
  if (status >= 500) {
    const lower = bodyStr.toLowerCase();
    if (["at object.", "stack trace", "traceback", "at line", "at module."].some((m) => lower.includes(m))) return "stack_trace_leak";
    return "server_error";
  }
  if (status < 300 && baselineStatus >= 400) return "unexpected_2xx";
  return null;
}

export async function sendFuzzProbe(url: string, method: string, headers: Record<string, string>, mutatedBody: string, strategy: FuzzStrategy, baselineStatus: number): Promise<FuzzResult> {
  const t0 = Date.now();
  try {
    const resp = await fetch("/api/proxy", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url, method, headers, body: mutatedBody }) });
    const ms = Date.now() - t0;
    const data = await resp.json() as { status: number; body: unknown };
    const bodyStr = typeof data.body === "string" ? data.body : JSON.stringify(data.body ?? "");
    return { id: crypto.randomUUID(), strategy, mutatedBody, status: data.status, ms, anomaly: classifyAnomaly(data.status, data.body, ms, baselineStatus), responseSnippet: bodyStr.substring(0, 120) };
  } catch (err) {
    return { id: crypto.randomUUID(), strategy, mutatedBody, status: 0, ms: Date.now() - t0, anomaly: "server_error", responseSnippet: (err as Error).message };
  }
}
