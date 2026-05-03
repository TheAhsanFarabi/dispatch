"use client";
import { useState, useEffect } from "react";
import { useFlowStore } from "@/store/flow";
import { captureSnapshot, diffSnapshots, loadSnapshots, saveSnapshot, deleteSnapshot } from "@/lib/contract";
import type { SchemaSnapshot, DriftResult } from "@/types";
import { Camera, GitCompare, Trash2, CheckCircle, AlertTriangle } from "lucide-react";

const CHANGE_COLOR: Record<string, string> = {
  added:           "var(--teal)",
  removed:         "var(--red)",
  type_changed:    "var(--amber)",
  nullable_changed:"var(--purple)",
};
const CHANGE_LABEL: Record<string, string> = {
  added:           "added",
  removed:         "removed",
  type_changed:    "type changed",
  nullable_changed:"nullable changed",
};

export function ContractTab() {
  const { selectedNodeId, nodes } = useFlowStore();
  const node = nodes.find((n) => n.id === selectedNodeId);

  const [snapshots, setSnapshots] = useState<Record<string, SchemaSnapshot>>({});
  const [drifts, setDrifts] = useState<DriftResult[] | null>(null);
  const [capturing, setCapturing] = useState(false);

  useEffect(() => { setSnapshots(loadSnapshots()); }, [selectedNodeId]);

  if (!node) return <Empty>Select a node to track its contract</Empty>;

  const snapshot = snapshots[node.id];
  const hasResponse = !!node.response;

  async function captureBaseline() {
    if (!node?.response) return;
    setCapturing(true);
    const snap = captureSnapshot(node.id, node.name, node.url, node.response.status, node.response.body);
    saveSnapshot(snap);
    setSnapshots(loadSnapshots());
    setDrifts(null);
    setCapturing(false);
  }

  function checkDrift() {
    if (!snapshot || !node?.response) return;
    const current = captureSnapshot(node.id, node.name, node.url, node.response.status, node.response.body);
    setDrifts(diffSnapshots(snapshot, current));
  }

  function clearBaseline() {
    if (!node) return;
    deleteSnapshot(node.id);
    setSnapshots(loadSnapshots());
    setDrifts(null);
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>
      {/* Status banner */}
      <div style={{ background: snapshot ? "var(--teal-bg)" : "var(--bg3)", border: `1px solid ${snapshot ? "var(--teal-dim)" : "var(--border1)"}`, borderRadius: 6, padding: "8px 10px", marginBottom: 10, display: "flex", alignItems: "center", gap: 8 }}>
        <div style={{ width: 8, height: 8, borderRadius: "50%", background: snapshot ? "var(--teal)" : "var(--border2)", flexShrink: 0 }} />
        <div style={{ flex: 1 }}>
          {snapshot
            ? <><div style={{ fontSize: 11, color: "var(--teal)", fontWeight: 500 }}>Baseline captured</div><div style={{ fontSize: 9, color: "var(--tx3)" }}>{new Date(snapshot.capturedAt).toLocaleString()} · {snapshot.schema.length} fields · HTTP {snapshot.statusCode}</div></>
            : <div style={{ fontSize: 11, color: "var(--tx3)" }}>No baseline yet — run the node then capture</div>
          }
        </div>
        {snapshot && <button onClick={clearBaseline} style={{ color: "var(--tx3)", background: "none", border: "none", cursor: "pointer", padding: 2 }}><Trash2 size={12} /></button>}
      </div>

      <div style={{ display: "flex", gap: 6, marginBottom: 12 }}>
        <button onClick={captureBaseline} disabled={!hasResponse || capturing}
          style={{ flex: 1, padding: "8px", borderRadius: 6, border: "1px solid var(--border2)",
            background: "transparent", color: !hasResponse ? "var(--tx3)" : "var(--tx1)",
            fontSize: 11, display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
            cursor: !hasResponse ? "not-allowed" : "pointer", opacity: !hasResponse ? 0.5 : 1 }}>
          <Camera size={12} /> {snapshot ? "Re-capture baseline" : "Capture baseline"}
        </button>
        <button onClick={checkDrift} disabled={!snapshot || !hasResponse}
          style={{ flex: 1, padding: "8px", borderRadius: 6,
            border: `1px solid ${snapshot && hasResponse ? "var(--purple)" : "var(--border1)"}`,
            background: snapshot && hasResponse ? "var(--purple-dim)" : "transparent",
            color: snapshot && hasResponse ? "var(--tx1)" : "var(--tx3)",
            fontSize: 11, display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
            cursor: !snapshot || !hasResponse ? "not-allowed" : "pointer", opacity: !snapshot ? 0.4 : 1 }}>
          <GitCompare size={12} /> Check drift
        </button>
      </div>

      {!hasResponse && (
        <div style={{ fontSize: 11, color: "var(--tx3)", padding: "8px 0" }}>
          Run the node first (Send Request or Run scenario) to get a response to compare against.
        </div>
      )}

      {/* Drift results */}
      {drifts !== null && (
        <>
          <SectionHead>Drift report</SectionHead>
          {drifts.length === 0
            ? <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 0", fontSize: 11, color: "var(--teal)" }}>
                <CheckCircle size={13} /> No drift detected — schema matches baseline
              </div>
            : <>
                <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 8, fontSize: 11, color: "var(--red)" }}>
                  <AlertTriangle size={13} /> {drifts.length} drift{drifts.length > 1 ? "s" : ""} found
                </div>
                <div style={{ maxHeight: 260, overflowY: "auto" }}>
                  {drifts.map((d, i) => (
                    <div key={i} style={{ borderBottom: "1px solid var(--border1)", padding: "6px 0", fontSize: 11 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 3 }}>
                        <span style={{ fontSize: 9, padding: "1px 6px", borderRadius: 20, background: `color-mix(in srgb, ${CHANGE_COLOR[d.changeType]} 15%, transparent)`, color: CHANGE_COLOR[d.changeType] }}>{CHANGE_LABEL[d.changeType]}</span>
                        <span style={{ fontFamily: "JetBrains Mono", fontSize: 10, color: "var(--tx1)" }}>{d.field}</span>
                      </div>
                      <div style={{ fontFamily: "JetBrains Mono", fontSize: 10, color: "var(--tx3)" }}>
                        {d.before} → {d.after}
                      </div>
                    </div>
                  ))}
                </div>
              </>
          }
        </>
      )}

      {/* Baseline schema viewer */}
      {snapshot && !drifts && (
        <>
          <SectionHead>Baseline schema ({snapshot.schema.length} fields)</SectionHead>
          <div style={{ maxHeight: 260, overflowY: "auto" }}>
            {snapshot.schema.map((f, i) => (
              <div key={i} style={{ display: "flex", gap: 8, padding: "3px 0", fontSize: 10, borderBottom: "1px solid var(--border1)", alignItems: "center" }}>
                <span style={{ fontFamily: "JetBrains Mono", color: "var(--tx2)", flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{f.path}</span>
                <span style={{ color: "var(--purple)", fontFamily: "JetBrains Mono", flexShrink: 0 }}>{f.type}</span>
                {f.nullable && <span style={{ color: "var(--tx3)", fontSize: 9, flexShrink: 0 }}>nullable</span>}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function SectionHead({ children }: { children: React.ReactNode }) {
  return <div style={{ fontSize: 10, fontWeight: 500, color: "var(--tx3)", textTransform: "uppercase", letterSpacing: ".07em", margin: "12px 0 8px", borderTop: "1px solid var(--border1)", paddingTop: 10 }}>{children}</div>;
}
function Empty({ children }: { children: React.ReactNode }) {
  return <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: 200, gap: 8, color: "var(--tx3)" }}><div style={{ fontSize: 24, opacity: 0.3 }}>◆</div><p style={{ fontSize: 12 }}>{children}</p></div>;
}
