"use client";

import { useFlowStore } from "@/store/flow";
import { Play, Square, BookOpen, Save, PlusCircle } from "lucide-react";

export function Topbar() {
  const { 
    scenarioName, setScenarioName, running, runScenario, stopScenario, 
    clearCanvas, loadExample, saveScenario, nodes 
  } = useFlowStore();

  return (
    <div style={{
      background: "var(--bg2)",
      borderBottom: "1px solid var(--border1)",
      display: "flex", alignItems: "center",
      padding: "0 16px", gap: "12px",
      userSelect: "none",
    }}>
      {/* Logo */}
      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
        <div style={{
          width: 20, height: 20, borderRadius: 4,
          background: "var(--purple-bg)",
          border: "1px solid var(--purple-dim)",
          display: "flex", alignItems: "center", justifyContent: "center",
        }}>
          <div style={{ width: 8, height: 8, borderRadius: 1, background: "var(--purple)" }} />
        </div>
        <span style={{ fontSize: 13, fontWeight: 500, color: "var(--tx1)" }}>Dispatch</span>
      </div>

      <div style={{ width: 1, height: 20, background: "var(--border1)" }} />

      {/* Editable Scenario name */}
      <input 
        style={{
          fontSize: 12, color: "var(--tx1)", background: "transparent", 
          border: "1px solid transparent", borderRadius: 4, padding: "4px 8px",
          outline: "none", transition: "border 0.2s"
        }}
        value={scenarioName}
        onChange={(e) => setScenarioName(e.target.value)}
        onFocus={(e) => e.target.style.border = "1px solid var(--border2)"}
        onBlur={(e) => e.target.style.border = "1px solid transparent"}
      />

      <div style={{ flex: 1 }} />

      {/* Actions */}
      <button onClick={clearCanvas} style={btnStyle}>
        <PlusCircle size={13} />
        <span>New Draft</span>
      </button>
      
      <button onClick={loadExample} style={btnStyle}>
        <BookOpen size={13} />
        <span>Load example</span>
      </button>

      <button onClick={saveScenario} style={btnStyle} disabled={!nodes.length}>
        <Save size={13} />
        <span>Save to Library</span>
      </button>

      {/* Dynamic Run / Stop Button */}
      {running ? (
        <button
          onClick={stopScenario}
          style={{
            ...btnStyle,
            background: "var(--red-bg)",
            borderColor: "var(--red)",
            color: "var(--red)",
            fontWeight: 500, gap: 6,
          }}
        >
          <Square size={12} fill="currentColor" />
          <span>Stop Execution</span>
        </button>
      ) : (
        <button
          onClick={runScenario}
          disabled={!nodes.length}
          style={{
            ...btnStyle,
            background: "var(--purple-dim)",
            borderColor: "var(--purple)",
            color: "var(--tx1)",
            fontWeight: 500, gap: 6,
            opacity: !nodes.length ? 0.4 : 1,
          }}
        >
          <Play size={13} fill="currentColor" />
          <span>Run scenario</span>
        </button>
      )}
    </div>
  );
}

const btnStyle: React.CSSProperties = {
  display: "flex", alignItems: "center", gap: 5,
  fontSize: 12, padding: "5px 10px", borderRadius: 6,
  border: "1px solid var(--border2)",
  background: "transparent", color: "var(--tx2)",
  transition: "all 0.15s",
  cursor: "pointer",
};