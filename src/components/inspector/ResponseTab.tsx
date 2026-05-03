"use client";
import { useFlowStore } from "@/store/flow";
import { Check, X } from "lucide-react";

export function ResponseTab() {
  const { selectedNodeId, nodes } = useFlowStore();
  const node = nodes.find((n) => n.id === selectedNodeId);

  if (!node) {
    return <Empty>Select a node to view its response</Empty>;
  }

  if (!node.response) {
    return <Empty>Node hasn&apos;t been run yet</Empty>;
  }

  const { status, statusText, body } = node.response;
  const pillColor = status === 0 ? "var(--tx3)"
    : status < 300 ? "var(--teal)"
    : status < 500 ? "var(--amber)"
    : "var(--red)";
  const pillBg = status === 0 ? "var(--bg4)"
    : status < 300 ? "var(--teal-bg)"
    : status < 500 ? "var(--amber-bg)"
    : "var(--red-bg)";

  const bodyText = typeof body === "object"
    ? JSON.stringify(body, null, 2)
    : String(body ?? "");

  return (
    <div>
      {/* Status + timing */}
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
        <span style={{ fontSize: 11, padding: "3px 10px", borderRadius: 20, fontFamily: "JetBrains Mono", background: pillBg, color: pillColor }}>
          {status} {statusText}
        </span>
        {node.ms !== null && (
          <span style={{ fontSize: 11, padding: "3px 10px", borderRadius: 20, fontFamily: "JetBrains Mono", background: "var(--bg4)", color: "var(--tx3)" }}>
            {node.ms}ms
          </span>
        )}
      </div>

      {/* Assert results */}
      {node.assertResults.length > 0 && (
        <div style={{ marginBottom: 12 }}>
          <SectionLabel>Assertions</SectionLabel>
          {node.assertResults.map((r, i) => (
            <div key={i} style={{
              display: "flex", alignItems: "center", gap: 6, padding: "4px 0",
              borderBottom: "1px solid var(--border1)", fontSize: 11,
            }}>
              {r.passed
                ? <Check size={12} color="var(--teal)" style={{ flexShrink: 0 }} />
                : <X size={12} color="var(--red)" style={{ flexShrink: 0 }} />
              }
              <span style={{ fontFamily: "JetBrains Mono", color: "var(--tx2)", flex: 1 }}>
                {r.path} {r.op} {r.expected}
              </span>
              {!r.passed && (
                <span style={{ fontFamily: "JetBrains Mono", color: "var(--red)", fontSize: 10 }}>
                  got &ldquo;{String(r.actual).substring(0, 20)}&rdquo;
                </span>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Body */}
      <SectionLabel>Response body</SectionLabel>
      <pre style={{
        background: "var(--bg3)", border: "1px solid var(--border1)",
        borderRadius: 6, padding: 8,
        fontFamily: "JetBrains Mono, monospace", fontSize: 10,
        color: "var(--tx2)", lineHeight: 1.6,
        maxHeight: 340, overflowY: "auto",
        whiteSpace: "pre-wrap", wordBreak: "break-all", margin: 0,
      }}>
        {bodyText ? bodyText.substring(0, 4000) : "empty"}
      </pre>
    </div>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ fontSize: 10, color: "var(--tx3)", textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 6 }}>
      {children}
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: 200, gap: 8, color: "var(--tx3)" }}>
      <div style={{ fontSize: 24, opacity: 0.3 }}>◆</div>
      <p style={{ fontSize: 12 }}>{children}</p>
    </div>
  );
}
