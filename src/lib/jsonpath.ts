import { JSONPath } from "jsonpath-plus";

/**
 * Evaluate a JSONPath expression against a value.
 * Supports: $.field, $.a.b.c, $.arr[0].id, $.items[*].name, $..field
 * Special case: "status" returns null (handled by caller).
 */
export function evalPath(obj: unknown, path: string): unknown {
  if (path === "status") return null;

  const expr = path.startsWith("$") ? path : `$.${path}`;

  try {
    const results = JSONPath({ path: expr, json: obj as object, wrap: true }) as unknown[];
    if (!results || results.length === 0) return undefined;
    return results.length === 1 ? results[0] : results;
  } catch {
    return undefined;
  }
}
