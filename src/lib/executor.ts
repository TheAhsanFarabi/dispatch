/**
 * Shared node execution logic — single source of truth.
 * Used by both runScenario (BFS) and runSingleNode.
 * Fix #5: eliminates ~80 lines of duplicated code.
 */
import { evalPath } from "./jsonpath";
import type { FlowNode, Environment, NodeResponse, AssertResult, AssertOp } from "@/types";

export interface ExecResult {
  response: NodeResponse;
  ms: number;
  assertResults: AssertResult[];
  extractedVars: Record<string, string | number | boolean>;
  nodeOk: boolean;
  logs: Array<{ type: "ok" | "err" | "warn" | "info"; msg: string }>;
}

function resolveVars(str: string, env: Environment): string {
  return str.replace(/\{\{(\w+)\}\}/g, (_, k) =>
    env[k] !== undefined ? String(env[k]) : `{{${k}}}`
  );
}

export async function executeNode(
  node: FlowNode,
  env: Environment
): Promise<ExecResult> {
  const logs: ExecResult["logs"] = [];
  const url = resolveVars(node.url, env);

  let headersObj: Record<string, string> = { "Content-Type": "application/json" };
  try {
    if (node.headers.trim()) {
      const parsed = JSON.parse(resolveVars(node.headers, env));
      headersObj = { ...headersObj, ...parsed };
    }
  } catch { /* ignore parse errors */ }

  const fetchBody =
    ["POST", "PUT", "PATCH"].includes(node.method) && node.body.trim()
      ? resolveVars(node.body, env)
      : undefined;

  const t0 = Date.now();

  const resp = await fetch("/api/proxy", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url, method: node.method, headers: headersObj, body: fetchBody }),
  });

  const ms = Date.now() - t0;
  const proxyData = await resp.json() as {
    status: number; statusText: string;
    body: unknown; headers: Record<string, string>;
  };

  const nodeResponse: NodeResponse = {
    status: proxyData.status,
    statusText: proxyData.statusText,
    body: proxyData.body,
    headers: proxyData.headers,
  };

  // ── Assertions ──────────────────────────────────────────────────────────
  let nodeOk = true;
  const assertResults: AssertResult[] = node.asserts.map((as) => {
    let actual: string;
    if (as.path === "status") {
      actual = String(proxyData.status);
    } else {
      const val = evalPath(proxyData.body, as.path);
      actual = val !== undefined ? String(val) : "undefined";
    }

    let passed = false;
    switch (as.op as AssertOp) {
      case "eq":       passed = actual === as.value; break;
      case "neq":      passed = actual !== as.value; break;
      case "contains": passed = actual.includes(as.value); break;
      case "exists":   passed = actual !== "undefined" && actual !== ""; break;
      case "gt":       passed = parseFloat(actual) > parseFloat(as.value); break;
      case "lt":       passed = parseFloat(actual) < parseFloat(as.value); break;
    }

    if (!passed) nodeOk = false;
    logs.push({
      type: passed ? "ok" : "err",
      msg: `[${node.name}] assert ${as.path} ${as.op} ${as.value} → ${passed ? "pass" : `fail (got "${actual}")`}`,
    });
    return { path: as.path, op: as.op, expected: as.value, actual, passed };
  });

  // ── Variable extraction ──────────────────────────────────────────────────
  const extractedVars: Record<string, string | number | boolean> = {};
  for (const ex of node.extracts) {
    if (!ex.key) continue;
    const val =
      ex.path === "status"
        ? proxyData.status
        : evalPath(proxyData.body, ex.path);
    if (val !== undefined) {
      extractedVars[ex.key] = val as string | number | boolean;
      logs.push({ type: "ok", msg: `[${node.name}] extracted {{${ex.key}}} = ${String(val).substring(0, 60)}` });
    } else {
      logs.push({ type: "err", msg: `[${node.name}] extract failed: ${ex.path} not found` });
    }
  }

  const finalStatus = resp.ok && nodeOk ? "ok" : "error";
  logs.push({
    type: finalStatus === "ok" ? "ok" : "err",
    msg: `[${node.name}] ${proxyData.status} ${proxyData.statusText} — ${ms}ms`,
  });

  return { response: nodeResponse, ms, assertResults, extractedVars, nodeOk: resp.ok && nodeOk, logs };
}
