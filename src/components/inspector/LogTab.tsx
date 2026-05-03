"use client";
import { useFlowStore } from "@/store/flow";

const DOT_COLOR: Record<string, string> = {
  ok:   "var(--teal)",
  err:  "var(--red)",
  info: "var(--purple)",
  warn: "var(--amber)",
};

export function LogTab() {
  const { logs } = useFlowStore();

  if (!logs.length) {
    return (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: 200, gap: 8, color: "var(--tx3)" }}>
        <div style={{ fontSize: 24, opacity: 0.3 }}>◆</div>
        <p style={{ fontSize: 12 }}>No runs yet</p>
      </div>
    );
  }

  return (
    <div>
      {[...logs].reverse().map((entry) => (
        <div key={entry.id} style={{
          display: "flex", alignItems: "flex-start", gap: 8,
          padding: "6px 0", borderBottom: "1px solid var(--border1)",
          fontSize: 11,
        }}>
          <div style={{
            width: 6, height: 6, borderRadius: "50%", marginTop: 4, flexShrink: 0,
            background: DOT_COLOR[entry.type] || "var(--tx3)",
          }} />
          <div style={{ color: "var(--tx2)", lineHeight: 1.5, flex: 1 }}>{entry.msg}</div>
          <div style={{
            color: "var(--tx3)", fontFamily: "JetBrains Mono, monospace",
            fontSize: 10, whiteSpace: "nowrap", marginLeft: "auto",
          }}>
            {entry.timestamp.toLocaleTimeString()}
          </div>
        </div>
      ))}
    </div>
  );
}
