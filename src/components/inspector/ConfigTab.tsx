"use client";
import { useFlowStore } from "@/store/flow";
import type { HttpMethod, AssertOp } from "@/types";
import { Trash2, Play, Loader2 } from "lucide-react";

const METHODS: HttpMethod[] = ["GET", "POST", "PUT", "PATCH", "DELETE"];
const OPS: AssertOp[] = ["eq", "neq", "contains", "exists", "gt", "lt"];

export function ConfigTab() {
  const {
    selectedNodeId, nodes, setInspectorTab,
    updateNode, addExtract, updateExtract, removeExtract,
    addAssert, updateAssert, removeAssert, deleteNode, runSingleNode
  } = useFlowStore();

  const node = nodes.find((n) => n.id === selectedNodeId);

  if (!node) {
    return (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%", gap: 8, color: "var(--tx3)" }}>
        <div style={{ fontSize: 28, opacity: 0.3 }}>◆</div>
        <p style={{ fontSize: 12 }}>Select a node to inspect</p>
      </div>
    );
  }

  const getToken = (jsonStr: string) => {
    if (!jsonStr) return "";
    try {
      const parsed = JSON.parse(jsonStr);
      return (parsed.Authorization || "").replace(/^Bearer\s+/i, "");
    } catch { return ""; }
  };

  const handleTokenChange = (val: string) => {
    if (!val.trim()) { updateNode(node.id, { headers: "" }); } 
    else { updateNode(node.id, { headers: JSON.stringify({ Authorization: `Bearer ${val}` }) }); }
  };

  const handleSend = async () => {
    // Automatically swap to the response tab when the user manually fires a request
    setInspectorTab("response");
    await runSingleNode(node.id);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>
      
      {/* Primary Action Button */}
      <div style={{ marginBottom: 16 }}>
        <button 
          onClick={handleSend}
          disabled={node.status === "running" || !node.url.trim()}
          style={{
            width: "100%", padding: "10px", borderRadius: 6,
            background: node.status === "running" ? "var(--amber-bg)" : "var(--purple-dim)",
            color: node.status === "running" ? "var(--amber)" : "var(--tx1)",
            border: `1px solid ${node.status === "running" ? "var(--amber)" : "var(--purple)"}`,
            cursor: node.status === "running" || !node.url.trim() ? "not-allowed" : "pointer",
            fontWeight: 500, display: "flex", alignItems: "center",
            justifyContent: "center", gap: 8, transition: "all 0.2s",
            opacity: !node.url.trim() ? 0.5 : 1
          }}
        >
          {node.status === "running" 
            ? <><Loader2 size={14} style={{ animation: "spin 1s linear infinite" }} /> Running...</> 
            : <><Play size={14} fill="currentColor" /> Send Request</>
          }
        </button>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>

      <Field label="Name">
        <input style={inputStyle} value={node.name}
          onChange={(e) => updateNode(node.id, { name: e.target.value })} />
      </Field>

      <Field label="Method">
        <select style={inputStyle} value={node.method}
          onChange={(e) => updateNode(node.id, { method: e.target.value as HttpMethod })}>
          {METHODS.map((m) => <option key={m}>{m}</option>)}
        </select>
      </Field>

      <Field label="URL">
        <input style={inputStyle} value={node.url} placeholder="https://api.example.com/endpoint"
          onChange={(e) => updateNode(node.id, { url: e.target.value })} />
      </Field>

      <Field label="Auth Token">
        <input style={inputStyle} value={getToken(node.headers)} placeholder="eyJhbG... or {{token}}"
          onChange={(e) => handleTokenChange(e.target.value)} />
      </Field>

      {["POST", "PUT", "PATCH"].includes(node.method) && (
        <Field label="Body (JSON)">
          <textarea style={{ ...inputStyle, minHeight: 60 }} value={node.body} placeholder={'{"username":"test"}'}
            onChange={(e) => updateNode(node.id, { body: e.target.value })} />
        </Field>
      )}

      {/* Extracts */}
      <SectionHead>Extract variables</SectionHead>
      <div style={{ fontSize: 9, color: "var(--tx3)", fontFamily: "monospace", marginBottom: 6 }}>
        key → JSONPath ($.field) or "status"
      </div>
      {node.extracts.map((ex, i) => (
        <div key={ex.id} style={{ display: "grid", gridTemplateColumns: "1fr 1fr 18px", gap: 4, marginBottom: 4 }}>
          <input style={inputStyle} value={ex.key} placeholder="varName"
            onChange={(e) => updateExtract(node.id, i, { key: e.target.value })} />
          <input style={inputStyle} value={ex.path} placeholder="$.token"
            onChange={(e) => updateExtract(node.id, i, { path: e.target.value })} />
          <button onClick={() => removeExtract(node.id, i)} style={rmBtn}><Trash2 size={12} /></button>
        </div>
      ))}
      <button onClick={() => addExtract(node.id)} style={addBtn}>+ add extract</button>

      {/* Assertions */}
      <SectionHead>Assertions</SectionHead>
      {node.asserts.map((as, i) => (
        <div key={as.id} style={{ display: "grid", gridTemplateColumns: "1fr 58px 1fr 18px", gap: 4, marginBottom: 4 }}>
          <input style={inputStyle} value={as.path} placeholder="status / $.id"
            onChange={(e) => updateAssert(node.id, i, { path: e.target.value })} />
          <select style={inputStyle} value={as.op}
            onChange={(e) => updateAssert(node.id, i, { op: e.target.value as AssertOp })}>
            {OPS.map((o) => <option key={o}>{o}</option>)}
          </select>
          <input style={inputStyle} value={as.value} placeholder="200"
            onChange={(e) => updateAssert(node.id, i, { value: e.target.value })} />
          <button onClick={() => removeAssert(node.id, i)} style={rmBtn}><Trash2 size={12} /></button>
        </div>
      ))}
      <button onClick={() => addAssert(node.id)} style={addBtn}>+ add assertion</button>

      {/* Delete Node Action */}
      <div style={{ marginTop: 24, paddingTop: 16, borderTop: "1px solid var(--border1)" }}>
        <button 
          onClick={() => deleteNode(node.id)}
          style={{
            width: "100%", padding: "8px", borderRadius: 6,
            background: "transparent", color: "var(--red)",
            border: "1px dashed var(--border1)", cursor: "pointer",
            fontWeight: 500, display: "flex", alignItems: "center",
            justifyContent: "center", gap: 6, transition: "all 0.2s"
          }}
          onMouseEnter={(e) => { e.currentTarget.style.background = "var(--red-bg)"; e.currentTarget.style.borderColor = "var(--red)"; }}
          onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.borderColor = "var(--border1)"; }}
        >
          <Trash2 size={14} /> Delete Node
        </button>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: 10 }}>
      <label style={{ display: "block", fontSize: 10, color: "var(--tx3)", marginBottom: 4, textTransform: "uppercase", letterSpacing: "0.05em" }}>
        {label}
      </label>
      {children}
    </div>
  );
}

function SectionHead({ children }: { children: React.ReactNode }) {
  return (
    <div style={{
      fontSize: 10, fontWeight: 500, color: "var(--tx3)",
      textTransform: "uppercase", letterSpacing: "0.07em",
      margin: "14px 0 8px",
      borderTop: "1px solid var(--border1)", paddingTop: 10,
    }}>
      {children}
    </div>
  );
}

const inputStyle: React.CSSProperties = { width: "100%" };
const rmBtn: React.CSSProperties = {
  color: "var(--tx3)", background: "none", border: "none",
  cursor: "pointer", padding: "4px 0", display: "flex", 
  alignItems: "center", justifyContent: "center", transition: "color 0.15s"
};
const addBtn: React.CSSProperties = {
  fontSize: 11, color: "var(--purple)", cursor: "pointer",
  background: "none", border: "none", padding: 0, textAlign: "left",
  marginBottom: 4,
};