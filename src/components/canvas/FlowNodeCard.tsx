"use client";

import { useFlowStore } from "@/store/flow";
import type { FlowNode } from "@/types";
import { X } from "lucide-react";

const METHOD_COLORS: Record<string, { color: string; bg: string }> = {
  GET:    { color: "var(--teal)",   bg: "var(--teal-bg)" },
  POST:   { color: "var(--purple)", bg: "var(--purple-bg)" },
  PUT:    { color: "var(--amber)",  bg: "var(--amber-bg)" },
  PATCH:  { color: "var(--amber)",  bg: "var(--amber-bg)" },
  DELETE: { color: "var(--red)",    bg: "var(--red-bg)" },
};

const STATUS_BORDER: Record<string, string> = {
  idle:    "var(--border1)",
  running: "var(--amber)",
  ok:      "var(--teal)",
  error:   "var(--red)",
};

const STATUS_DOT: Record<string, string> = {
  idle:    "var(--border2)",
  running: "var(--amber)",
  ok:      "var(--teal)",
  error:   "var(--red)",
};

interface Props {
  node: FlowNode;
  selected: boolean;
  hasIncoming: boolean;
  zoom: number; // Added zoom prop
  onNodeMouseDown: (id: string, e: React.MouseEvent, ox: number, oy: number) => void;
  onPortMouseDown: (id: string, e: React.MouseEvent) => void;
}

export function FlowNodeCard({ node, selected, hasIncoming, zoom, onNodeMouseDown, onPortMouseDown }: Props) {
  const { deleteNode } = useFlowStore();
  const mc = METHOD_COLORS[node.method] || METHOD_COLORS.GET;
  const shortUrl = (node.url || "").replace(/^https?:\/\//, "").substring(0, 30);
  const borderColor = selected ? "var(--purple)" : STATUS_BORDER[node.status];

  function handleMouseDown(e: React.MouseEvent) {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    // Math Correction: Calculate internal offset based on current zoom scale
    const ox = (e.clientX - rect.left) / zoom;
    const oy = (e.clientY - rect.top) / zoom;
    
    onNodeMouseDown(node.id, e, ox, oy);
  }

  return (
    <div
      data-node-id={node.id}
      style={{
        position: "absolute",
        left: node.x, top: node.y,
        width: 208,
        background: "var(--bg2)",
        border: `1px solid ${borderColor}`,
        borderRadius: 10,
        cursor: "move",
        userSelect: "none",
        transition: "border-color 0.1s",
        boxShadow: selected ? `0 0 0 2px var(--purple-bg)` : "none",
      }}
      onMouseDown={handleMouseDown}
    >
      <button
        onClick={(e) => { e.stopPropagation(); deleteNode(node.id); }}
        style={{
          position: "absolute", top: -8, right: -8,
          width: 18, height: 18, borderRadius: "50%",
          background: "var(--red-bg)", border: "1px solid var(--red)",
          color: "var(--red)", display: "flex", alignItems: "center",
          justifyContent: "center", fontSize: 10, opacity: 0,
          transition: "opacity 0.15s", zIndex: 20, padding: 0,
        }}
        className="node-del-btn"
      >
        <X size={10} />
      </button>

      <div style={{
        position: "absolute", left: -9, top: "50%", transform: "translateY(-50%)",
        width: 16, height: 16, borderRadius: "50%",
        background: "var(--bg1)",
        border: `2px solid ${hasIncoming ? "var(--teal)" : "var(--border2)"}`,
      }} />

      <div style={{
        padding: "8px 10px",
        borderBottom: "1px solid var(--border1)",
        display: "flex", alignItems: "center", gap: 7,
      }}>
        <span style={{
          fontSize: 9, fontWeight: 500, fontFamily: "JetBrains Mono, monospace",
          padding: "2px 6px", borderRadius: 4, minWidth: 36, textAlign: "center",
          color: mc.color, background: mc.bg,
        }}>
          {node.method}
        </span>
        <span style={{
          fontSize: 12, fontWeight: 500, color: "var(--tx1)",
          flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
        }}>
          {node.name}
        </span>
        <div style={{
          width: 7, height: 7, borderRadius: "50%",
          background: STATUS_DOT[node.status], flexShrink: 0,
        }} />
      </div>

      <div style={{ padding: "8px 10px" }}>
        <div style={{
          fontSize: 10, fontFamily: "JetBrains Mono, monospace",
          color: "var(--tx3)", whiteSpace: "nowrap", overflow: "hidden",
          textOverflow: "ellipsis", marginBottom: 6,
        }}>
          {shortUrl || "no url set"}
        </div>
        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
          {node.extracts.filter((e) => e.key).map((ex) => (
            <span key={ex.id} style={tagStyle("var(--purple)", "var(--purple-bg)")}>
              {"{{" + ex.key + "}}"}
            </span>
          ))}
          {node.asserts.filter((a) => a.path).map((as) => (
            <span key={as.id} style={tagStyle("var(--teal)", "var(--teal-bg)")}>assert</span>
          ))}
          {node.ms !== null && (
            <span style={tagStyle("var(--tx3)", "var(--bg4)")}>{node.ms}ms</span>
          )}
        </div>
      </div>

      <div
        onMouseDown={(e) => { e.stopPropagation(); onPortMouseDown(node.id, e); }}
        style={{
          position: "absolute", right: -9, top: "50%", transform: "translateY(-50%)",
          width: 16, height: 16, borderRadius: "50%",
          background: "var(--bg1)",
          border: "2px solid var(--border2)",
          cursor: "crosshair", zIndex: 10,
          transition: "border-color 0.15s",
        }}
        onMouseEnter={(e) => (e.currentTarget.style.borderColor = "var(--purple)")}
        onMouseLeave={(e) => (e.currentTarget.style.borderColor = "var(--border2)")}
      />
      <style>{`.node-del-btn { opacity: 0; } [data-node-id]:hover .node-del-btn { opacity: 1; }`}</style>
    </div>
  );
}

function tagStyle(color: string, bg: string): React.CSSProperties {
  return {
    fontSize: 9, padding: "2px 6px", borderRadius: 20,
    fontFamily: "JetBrains Mono, monospace",
    color, background: bg,
  };
}