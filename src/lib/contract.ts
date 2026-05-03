/**
 * Contract drift detector — Fix #3.
 * Snapshots response schemas and diffs them across runs.
 */
import type { SchemaSnapshot, SchemaField, DriftResult } from "@/types";

// ── Schema inference ─────────────────────────────────────────────────────────
function inferFields(obj: unknown, prefix = "$"): SchemaField[] {
  if (obj === null) return [{ path: prefix, type: "null", nullable: true, example: null }];
  if (Array.isArray(obj)) {
    const fields: SchemaField[] = [{ path: prefix, type: "array", nullable: false, example: `length:${obj.length}` }];
    if (obj.length > 0) {
      // Infer schema from first element
      fields.push(...inferFields(obj[0], `${prefix}[*]`));
    }
    return fields;
  }
  if (typeof obj === "object" && obj !== null) {
    const fields: SchemaField[] = [];
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      fields.push(...inferFields(v, `${prefix}.${k}`));
    }
    return fields;
  }
  return [{
    path: prefix,
    type: obj === null ? "null" : typeof obj,
    nullable: obj === null,
    example: typeof obj === "string" ? (obj as string).substring(0, 40) : obj,
  }];
}

export function captureSnapshot(
  nodeId: string,
  nodeName: string,
  url: string,
  statusCode: number,
  body: unknown
): SchemaSnapshot {
  return {
    nodeId,
    nodeName,
    url,
    capturedAt: new Date().toISOString(),
    schema: inferFields(body),
    statusCode,
  };
}

// ── Schema diff ──────────────────────────────────────────────────────────────
export function diffSnapshots(
  baseline: SchemaSnapshot,
  current: SchemaSnapshot
): DriftResult[] {
  const drifts: DriftResult[] = [];
  const baselineMap = new Map(baseline.schema.map((f) => [f.path, f]));
  const currentMap = new Map(current.schema.map((f) => [f.path, f]));

  // Fields removed
  for (const [path, baseField] of baselineMap) {
    if (!currentMap.has(path)) {
      drifts.push({ field: path, changeType: "removed", before: baseField.type, after: "—" });
    }
  }

  // Fields added or changed
  for (const [path, curField] of currentMap) {
    const baseField = baselineMap.get(path);
    if (!baseField) {
      drifts.push({ field: path, changeType: "added", before: "—", after: curField.type });
    } else {
      if (baseField.type !== curField.type) {
        drifts.push({ field: path, changeType: "type_changed", before: baseField.type, after: curField.type });
      }
      if (baseField.nullable !== curField.nullable) {
        drifts.push({ field: path, changeType: "nullable_changed", before: String(baseField.nullable), after: String(curField.nullable) });
      }
    }
  }

  return drifts;
}

// ── localStorage persistence ─────────────────────────────────────────────────
const SNAPSHOT_KEY = "dispatch_snapshots";

export function loadSnapshots(): Record<string, SchemaSnapshot> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(SNAPSHOT_KEY);
    return raw ? (JSON.parse(raw) as Record<string, SchemaSnapshot>) : {};
  } catch { return {}; }
}

export function saveSnapshot(snapshot: SchemaSnapshot): void {
  if (typeof window === "undefined") return;
  try {
    const all = loadSnapshots();
    all[snapshot.nodeId] = snapshot;
    localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(all));
  } catch { /* ignore quota errors */ }
}

export function deleteSnapshot(nodeId: string): void {
  if (typeof window === "undefined") return;
  try {
    const all = loadSnapshots();
    delete all[nodeId];
    localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(all));
  } catch { /* ignore */ }
}
