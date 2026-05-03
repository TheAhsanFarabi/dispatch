export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
export type NodeStatus = "idle" | "running" | "ok" | "error";
export type AssertOp = "eq" | "neq" | "contains" | "exists" | "gt" | "lt";

export interface Extract {
  id: string;
  key: string;
  path: string;
}

export interface Assertion {
  id: string;
  path: string;
  op: AssertOp;
  value: string;
}

export interface FlowNode {
  id: string;
  name: string;
  x: number;
  y: number;
  method: HttpMethod;
  url: string;
  headers: string;
  body: string;
  extracts: Extract[];
  asserts: Assertion[];
  status: NodeStatus;
  response: NodeResponse | null;
  ms: number | null;
  assertResults: AssertResult[];
}

export interface Edge {
  id: string;
  from: string;
  to: string;
}

export interface NodeResponse {
  status: number;
  statusText: string;
  body: unknown;
  headers: Record<string, string>;
}

export interface AssertResult {
  path: string;
  op: AssertOp;
  expected: string;
  actual: string;
  passed: boolean;
}

export interface LogEntry {
  id: string;
  type: "ok" | "err" | "info" | "warn";
  msg: string;
  timestamp: Date;
  nodeId?: string;
}

export interface Scenario {
  id: string;
  name: string;
  nodes: FlowNode[];
  edges: Edge[];
  createdAt: string;
  updatedAt: string;
}

export interface Environment {
  [key: string]: string | number | boolean;
}

// ─── Fuzzer types ────────────────────────────────────────────────────────────
export type FuzzStrategy =
  | "null_fields"
  | "empty_strings"
  | "boundary_numbers"
  | "xss_strings"
  | "sql_injection"
  | "type_confusion"
  | "extra_fields"
  | "missing_fields";

export interface FuzzResult {
  id: string;
  strategy: FuzzStrategy;
  mutatedBody: string;
  status: number;
  ms: number;
  anomaly: FuzzAnomaly | null;
  responseSnippet: string;
}

export type FuzzAnomaly =
  | "unexpected_2xx"   // 2xx on malformed input
  | "stack_trace_leak" // 500 with stack trace in body
  | "server_error"     // 5xx response
  | "schema_violation" // response shape changed vs baseline
  | "slow_response";   // >2000ms

// ─── Contract drift types ────────────────────────────────────────────────────
export interface SchemaSnapshot {
  nodeId: string;
  nodeName: string;
  url: string;
  capturedAt: string;
  schema: SchemaField[];
  statusCode: number;
}

export interface SchemaField {
  path: string;
  type: string;
  nullable: boolean;
  example: unknown;
}

export interface DriftResult {
  field: string;
  changeType: "added" | "removed" | "type_changed" | "nullable_changed";
  before: string;
  after: string;
}

// ─── Auth lifecycle types ────────────────────────────────────────────────────
export type AuthPhase =
  | "login"
  | "use_token"
  | "expired_token"
  | "refresh"
  | "concurrent_refresh"
  | "logout"
  | "post_logout";

export interface AuthStep {
  phase: AuthPhase;
  status: "pending" | "running" | "ok" | "fail" | "skip";
  statusCode: number | null;
  ms: number | null;
  note: string;
}
