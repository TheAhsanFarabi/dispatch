"use client";

import { useFlowStore } from "@/store/flow";
import { Trash2, Edit2, Plus, Check, X } from "lucide-react";
import { useEffect, useState } from "react";

const NODE_TYPES = [
  { type: "request", label: "Request", sub: "HTTP call", abbr: "RQ", color: "var(--purple)", bg: "var(--purple-bg)" },
] as const;

export function Sidebar() {
  const { 
    env, setEnv, deleteEnv, renameEnv, addNode, 
    savedScenarios, loadScenario, deleteSavedScenario, scenarioId 
  } = useFlowStore();
  
  const envKeys = Object.keys(env);
  
  // Hydration fix for Zustand persist
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  // Inline Environment Editing State
  const [editEnvKey, setEditEnvKey] = useState<string | null>(null);
  const [envInputKey, setEnvInputKey] = useState("");
  const [envInputVal, setEnvInputVal] = useState("");

  function handleDragStart(e: React.DragEvent, type: string) {
    e.dataTransfer.setData("nodeType", type);
  }

  function handleDblClick() {
    addNode({ x: 80 + Math.random() * 200, y: 80 + Math.random() * 200, name: "New request" });
  }

  function handleEditEnv(k: string, v: string) {
    setEditEnvKey(k);
    setEnvInputKey(k);
    setEnvInputVal(v);
  }

  function handleSaveEnv(oldKey: string) {
    const finalKey = envInputKey.trim();
    if (!finalKey) return; // prevent empty keys

    if (oldKey !== finalKey) {
      renameEnv(oldKey, finalKey);
    }
    setEnv(finalKey, envInputVal);
    setEditEnvKey(null);
  }

  function handleAddEnv() {
    const newKey = `var_${Math.floor(Math.random() * 1000)}`;
    setEnv(newKey, "value");
    handleEditEnv(newKey, "value");
  }

  return (
    <div style={{
      background: "var(--bg2)", borderRight: "1px solid var(--border1)",
      padding: 12, display: "flex", flexDirection: "column", gap: 16, overflowY: "auto",
    }}>
      
      {/* Nodes Section */}
      <div>
        <Label>Nodes</Label>
        {NODE_TYPES.map((nt) => (
          <div
            key={nt.type} draggable onDragStart={(e) => handleDragStart(e, nt.type)} onDoubleClick={handleDblClick}
            style={{
              background: "var(--bg3)", border: "1px solid var(--border1)", borderRadius: 8, padding: "8px 10px",
              display: "flex", alignItems: "center", gap: 8, cursor: "grab", transition: "border-color 0.15s",
            }}
            onMouseEnter={(e) => (e.currentTarget.style.borderColor = "var(--border2)")}
            onMouseLeave={(e) => (e.currentTarget.style.borderColor = "var(--border1)")}
          >
            <div style={{
              width: 24, height: 24, borderRadius: 4, background: nt.bg, color: nt.color,
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: 9, fontWeight: 500, fontFamily: "JetBrains Mono, monospace", flexShrink: 0,
            }}>
              {nt.abbr}
            </div>
            <div>
              <div style={{ fontSize: 12, fontWeight: 500, color: "var(--tx1)" }}>{nt.label}</div>
              <div style={{ fontSize: 10, color: "var(--tx3)" }}>{nt.sub}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Environment Section */}
      <div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
          <Label style={{ marginBottom: 0 }}>Environment</Label>
          <button onClick={handleAddEnv} style={{ background: "none", border: "none", color: "var(--purple)", cursor: "pointer", padding: 0 }}>
            <Plus size={14} />
          </button>
        </div>

        {envKeys.length === 0 ? (
          <div style={{ fontSize: 10, color: "var(--tx3)" }}>No variables yet</div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            {envKeys.map((k) => {
              // Edit Mode
              if (editEnvKey === k) {
                return (
                  <div key={k} style={{ background: "var(--bg3)", border: "1px solid var(--purple)", borderRadius: 6, padding: "6px" }}>
                    <input 
                      value={envInputKey} onChange={(e) => setEnvInputKey(e.target.value)} placeholder="Key"
                      style={{ width: "100%", fontSize: 9, color: "var(--tx1)", background: "var(--bg1)", border: "1px solid var(--border1)", borderRadius: 4, padding: "4px", marginBottom: 4, outline: "none", fontFamily: "JetBrains Mono, monospace" }}
                    />
                    <input 
                      value={envInputVal} onChange={(e) => setEnvInputVal(e.target.value)} placeholder="Value"
                      style={{ width: "100%", fontSize: 11, color: "var(--amber)", background: "var(--bg1)", border: "1px solid var(--border1)", borderRadius: 4, padding: "4px", outline: "none", fontFamily: "JetBrains Mono, monospace" }}
                    />
                    <div style={{ display: "flex", gap: 8, marginTop: 6, justifyContent: "flex-end" }}>
                      <button onClick={() => setEditEnvKey(null)} style={{ color: "var(--tx3)", background: "none", border: "none", cursor: "pointer", padding: 0 }}><X size={13} /></button>
                      <button onClick={() => handleSaveEnv(k)} style={{ color: "var(--teal)", background: "none", border: "none", cursor: "pointer", padding: 0 }}><Check size={13} /></button>
                    </div>
                  </div>
                );
              }

              // View Mode
              return (
                <div key={k} className="env-item" style={{
                  background: "var(--bg3)", border: "1px solid var(--border1)", borderRadius: 6, padding: "4px 8px", position: "relative"
                }}>
                  <div style={{ fontSize: 9, color: "var(--tx3)", fontFamily: "JetBrains Mono, monospace" }}>{k}</div>
                  <div style={{
                    fontSize: 11, color: "var(--amber)", fontFamily: "JetBrains Mono, monospace",
                    overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", paddingRight: 30
                  }}>
                    {String(env[k]).substring(0, 30)}
                  </div>
                  
                  {/* Hover Actions */}
                  <div className="env-actions" style={{
                    position: "absolute", right: 6, top: "50%", transform: "translateY(-50%)", 
                    display: "flex", gap: 6, background: "var(--bg3)", paddingLeft: 4
                  }}>
                    <button onClick={() => handleEditEnv(k, String(env[k]))} style={{ color: "var(--tx3)", background: "none", border: "none", cursor: "pointer", padding: 0 }}><Edit2 size={11} /></button>
                    <button onClick={() => deleteEnv(k)} style={{ color: "var(--tx3)", background: "none", border: "none", cursor: "pointer", padding: 0 }} className="del-btn-hover"><Trash2 size={11} /></button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Local Library Section */}
      <div style={{ flex: 1 }}>
        <Label>Saved Library</Label>
        {!mounted ? null : savedScenarios.length === 0 ? (
          <div style={{ fontSize: 10, color: "var(--tx3)" }}>Save a scenario to see it here</div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {savedScenarios.map((sc) => (
              <div 
                key={sc.id} 
                className="saved-item"
                style={{
                  padding: "8px", borderRadius: 6, cursor: "pointer",
                  background: scenarioId === sc.id ? "var(--purple-bg)" : "var(--bg3)",
                  border: `1px solid ${scenarioId === sc.id ? "var(--purple-dim)" : "var(--border1)"}`,
                  position: "relative"
                }}
                onClick={() => loadScenario(sc)}
              >
                <div style={{ fontSize: 11, color: "var(--tx1)", fontWeight: 500, marginBottom: 2 }}>{sc.name}</div>
                <div style={{ fontSize: 9, color: "var(--tx3)" }}>{sc.nodes.length} nodes</div>
                
                <button 
                  className="del-btn"
                  onClick={(e) => { e.stopPropagation(); deleteSavedScenario(sc.id); }}
                  style={{
                    position: "absolute", right: 8, top: "50%", transform: "translateY(-50%)",
                    background: "transparent", border: "none", color: "var(--tx3)", cursor: "pointer", padding: 4
                  }}
                >
                  <Trash2 size={12} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <style>{`
        .saved-item .del-btn { opacity: 0; transition: opacity 0.2s; }
        .saved-item:hover .del-btn { opacity: 1; }
        .saved-item .del-btn:hover { color: var(--red) !important; }

        .env-item .env-actions { opacity: 0; transition: opacity 0.15s; }
        .env-item:hover .env-actions { opacity: 1; }
        .env-actions button:hover { color: var(--tx1) !important; }
        .env-actions .del-btn-hover:hover { color: var(--red) !important; }
      `}</style>
    </div>
  );
}

function Label({ children, style }: { children: React.ReactNode, style?: React.CSSProperties }) {
  return (
    <div style={{
      fontSize: 10, fontWeight: 500, color: "var(--tx3)",
      letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 6,
      ...style
    }}>
      {children}
    </div>
  );
}