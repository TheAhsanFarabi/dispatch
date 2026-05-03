"use client";
import { useState } from "react";
import { useFlowStore } from "@/store/flow";
import { generateMutations, sendFuzzProbe } from "@/lib/fuzzer";
import type { FuzzStrategy, FuzzResult } from "@/types";
import { Zap, AlertTriangle, CheckCircle, Loader2 } from "lucide-react";

const ALL_STRATEGIES: { id: FuzzStrategy; label: string; desc: string }[] = [
  { id: "null_fields",      label: "Null fields",      desc: "Replace each field value with null" },
  { id: "empty_strings",    label: "Empty strings",    desc: "Replace string fields with \"\"" },
  { id: "boundary_numbers", label: "Boundary numbers", desc: "Max int, min int, 0, -1" },
  { id: "xss_strings",      label: "XSS strings",      desc: "<script> tags, img onerror payloads" },
  { id: "sql_injection",    label: "SQL injection",     desc: "' OR 1=1, UNION SELECT, DROP TABLE" },
  { id: "type_confusion",   label: "Type confusion",   desc: "Strings where numbers expected and vice versa" },
  { id: "extra_fields",     label: "Extra fields",     desc: "admin:true, __proto__ pollution, unknown keys" },
  { id: "missing_fields",   label: "Missing fields",   desc: "Omit one required field at a time" },
];

const ANOMALY_COLOR: Record<string, string> = {
  unexpected_2xx:   "var(--amber)",
  stack_trace_leak: "var(--red)",
  server_error:     "var(--red)",
  schema_violation: "var(--amber)",
  slow_response:    "var(--amber)",
};
const ANOMALY_LABEL: Record<string, string> = {
  unexpected_2xx:   "Unexpected 2xx",
  stack_trace_leak: "Stack trace leak",
  server_error:     "Server error",
  schema_violation: "Schema violation",
  slow_response:    "Slow response",
};

export function FuzzerTab() {
  const { selectedNodeId, nodes, env } = useFlowStore();
  const node = nodes.find((n) => n.id === selectedNodeId);

  const [selected, setSelected] = useState<Set<FuzzStrategy>>(new Set(["null_fields", "missing_fields", "type_confusion"]));
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState<FuzzResult[]>([]);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [filter, setFilter] = useState<"all" | "anomaly">("anomaly");

  if (!node) return <Empty>Select a node to fuzz</Empty>;
  const safeNode = node;

  const canFuzz = ["POST", "PUT", "PATCH"].includes(safeNode.method) && safeNode.body.trim();

  function toggleStrategy(s: FuzzStrategy) {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(s) ? next.delete(s) : next.add(s);
      return next;
    });
  }

  async function runFuzzer() {
    if (!canFuzz || running) return;
    setRunning(true); setResults([]); setProgress({ done: 0, total: 0 });

    const resolveVars = (str: string) =>
      str.replace(/\{\{(\w+)\}\}/g, (_, k) => env[k] !== undefined ? String(env[k]) : `{{${k}}}`);

    const url = resolveVars(safeNode.url);
    let headersObj: Record<string, string> = { "Content-Type": "application/json" };
    try { if (safeNode.headers.trim()) Object.assign(headersObj, JSON.parse(resolveVars(safeNode.headers))); } catch { /* ignore */ }

    // Baseline — what does a normal request return?
    let baselineStatus = 200;
    try {
      const br = await fetch("/api/proxy", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, method: safeNode.method, headers: headersObj, body: resolveVars(safeNode.body) }) });
      const bd = await br.json() as { status: number };
      baselineStatus = bd.status;
    } catch { /* use default */ }

    const mutations = generateMutations(resolveVars(safeNode.body), Array.from(selected));
    setProgress({ done: 0, total: mutations.length });

    const batchResults: FuzzResult[] = [];
    for (let i = 0; i < mutations.length; i++) {
      const m = mutations[i];
      const r = await sendFuzzProbe(url, safeNode.method, headersObj, m.body, m.strategy, baselineStatus);
      batchResults.push(r);
      setResults([...batchResults]);
      setProgress({ done: i + 1, total: mutations.length });
      await new Promise((res) => setTimeout(res, 50));
    }

    setRunning(false);
  }

  const anomalies = results.filter((r) => r.anomaly);
  const displayed = filter === "anomaly" ? anomalies : results;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>
      {!canFuzz && (
        <div style={{ background: "var(--amber-bg)", border: "1px solid var(--amber)", borderRadius: 6, padding: "8px 10px", fontSize: 11, color: "var(--amber)", marginBottom: 10 }}>
          Fuzzer requires a POST/PUT/PATCH node with a JSON body.
        </div>
      )}

      <SectionHead>Strategies</SectionHead>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4, marginBottom: 10 }}>
        {ALL_STRATEGIES.map((s) => (
          <div key={s.id}
            onClick={() => toggleStrategy(s.id)}
            style={{ padding: "6px 8px", borderRadius: 6, cursor: "pointer",
              background: selected.has(s.id) ? "var(--purple-bg)" : "var(--bg3)",
              border: `1px solid ${selected.has(s.id) ? "var(--purple-dim)" : "var(--border1)"}`,
              transition: "all 0.15s" }}>
            <div style={{ fontSize: 11, fontWeight: 500, color: selected.has(s.id) ? "var(--purple)" : "var(--tx1)", marginBottom: 2 }}>{s.label}</div>
            <div style={{ fontSize: 9, color: "var(--tx3)", lineHeight: 1.4 }}>{s.desc}</div>
          </div>
        ))}
      </div>

      <button onClick={runFuzzer} disabled={!canFuzz || running || selected.size === 0}
        style={{ width: "100%", padding: 9, borderRadius: 6, border: `1px solid ${running ? "var(--amber)" : "var(--purple)"}`,
          background: running ? "var(--amber-bg)" : "var(--purple-dim)",
          color: running ? "var(--amber)" : "var(--tx1)", fontWeight: 500,
          display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
          cursor: !canFuzz || running ? "not-allowed" : "pointer", opacity: !canFuzz ? 0.4 : 1 }}>
        {running
          ? <><Loader2 size={13} style={{ animation: "spin 1s linear infinite" }} /> Running {progress.done}/{progress.total}</>
          : <><Zap size={13} /> Run fuzzer ({selected.size} strategies)</>}
      </button>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>

      {results.length > 0 && (
        <>
          <SectionHead>Results</SectionHead>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
            <Stat label="Total" value={results.length} />
            <Stat label="Anomalies" value={anomalies.length} color={anomalies.length > 0 ? "var(--red)" : "var(--teal)"} />
            <div style={{ marginLeft: "auto", display: "flex", gap: 4 }}>
              {(["anomaly", "all"] as const).map((f) => (
                <button key={f} onClick={() => setFilter(f)}
                  style={{ fontSize: 10, padding: "3px 8px", borderRadius: 4, cursor: "pointer",
                    background: filter === f ? "var(--bg4)" : "transparent",
                    border: `1px solid ${filter === f ? "var(--border2)" : "var(--border1)"}`,
                    color: filter === f ? "var(--tx1)" : "var(--tx3)" }}>
                  {f === "anomaly" ? "Anomalies only" : "All"}
                </button>
              ))}
            </div>
          </div>
          <div style={{ maxHeight: 280, overflowY: "auto" }}>
            {displayed.length === 0
              ? <div style={{ fontSize: 11, color: "var(--tx3)", textAlign: "center", padding: "16px 0" }}>No anomalies detected — API looks well-hardened</div>
              : displayed.map((r) => <FuzzRow key={r.id} r={r} />)
            }
          </div>
        </>
      )}
    </div>
  );
}

function FuzzRow({ r }: { r: FuzzResult }) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ borderBottom: "1px solid var(--border1)", paddingBottom: 6, marginBottom: 6 }}>
      <div onClick={() => setOpen(!open)} style={{ display: "flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
        {r.anomaly
          ? <AlertTriangle size={11} color={ANOMALY_COLOR[r.anomaly] ?? "var(--amber)"} />
          : <CheckCircle size={11} color="var(--teal)" />}
        <span style={{ fontSize: 10, fontFamily: "JetBrains Mono", color: "var(--tx3)", minWidth: 36 }}>{r.status}</span>
        <span style={{ fontSize: 10, color: "var(--tx2)", flex: 1 }}>{r.strategy}</span>
        {r.anomaly && <span style={{ fontSize: 9, padding: "1px 6px", borderRadius: 20, background: "var(--red-bg)", color: "var(--red)" }}>{ANOMALY_LABEL[r.anomaly]}</span>}
        <span style={{ fontSize: 9, color: "var(--tx3)", fontFamily: "JetBrains Mono" }}>{r.ms}ms</span>
      </div>
      {open && (
        <div style={{ marginTop: 4, padding: 6, background: "var(--bg3)", borderRadius: 4, fontSize: 10, fontFamily: "JetBrains Mono", color: "var(--tx3)", lineHeight: 1.5 }}>
          <div style={{ marginBottom: 4, color: "var(--tx2)" }}>Payload: {r.mutatedBody.substring(0, 120)}</div>
          <div>Response: {r.responseSnippet}</div>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, color }: { label: string; value: number; color?: string }) {
  return (
    <div style={{ textAlign: "center" }}>
      <div style={{ fontSize: 16, fontWeight: 500, color: color ?? "var(--tx1)", fontFamily: "JetBrains Mono" }}>{value}</div>
      <div style={{ fontSize: 9, color: "var(--tx3)" }}>{label}</div>
    </div>
  );
}

function SectionHead({ children }: { children: React.ReactNode }) {
  return <div style={{ fontSize: 10, fontWeight: 500, color: "var(--tx3)", textTransform: "uppercase", letterSpacing: ".07em", margin: "12px 0 8px", borderTop: "1px solid var(--border1)", paddingTop: 10 }}>{children}</div>;
}

function Empty({ children }: { children: React.ReactNode }) {
  return <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: 200, gap: 8, color: "var(--tx3)" }}><div style={{ fontSize: 24, opacity: 0.3 }}>◆</div><p style={{ fontSize: 12 }}>{children}</p></div>;
}
