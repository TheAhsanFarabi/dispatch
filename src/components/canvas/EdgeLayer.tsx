"use client";

import type { FlowNode, Edge } from "@/types";
import { useFlowStore } from "@/store/flow";

interface Props {
  nodes: FlowNode[];
  edges: Edge[];
  connecting: { fromId: string; x1: number; y1: number } | null;
  mouseX: number;
  mouseY: number;
}

const STATUS_COLOR: Record<string, string> = {
  idle: "#383848",
  running: "#ef9f27",
  ok: "#1d9e75",
  error: "#e24b4a",
};

function bezier(x1: number, y1: number, x2: number, y2: number) {
  const dx = Math.abs(x2 - x1) * 0.5;
  return `M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}`;
}

export function EdgeLayer({ nodes, edges, connecting, mouseX, mouseY }: Props) {
  const { deleteEdge } = useFlowStore();

  return (
    <svg
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%", overflow: "visible", pointerEvents: "none" }}
    >
      <defs>
        <marker id="arrow-idle" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#383848" />
        </marker>
        <marker id="arrow-ok" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#1d9e75" />
        </marker>
        <marker id="arrow-error" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#e24b4a" />
        </marker>
        <marker id="arrow-running" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#ef9f27" />
        </marker>
      </defs>

      {edges.map((edge) => {
        const from = nodes.find((n) => n.id === edge.from);
        const to = nodes.find((n) => n.id === edge.to);

        if (!from || !to) return null;

        const x1 = from.x + 208, y1 = from.y + 60;
        const x2 = to.x - 1, y2 = to.y + 60;

        const status = from.status;
        const color = STATUS_COLOR[status] || STATUS_COLOR.idle;
        const markerId = `arrow-${status === "ok" ? "ok" : status === "error" ? "error" : status === "running" ? "running" : "idle"}`;

        return (
          <g key={edge.id} style={{ pointerEvents: "stroke" }}>
            {/* Wider invisible hit area */}
            <path
              d={bezier(x1, y1, x2, y2)}
              stroke="transparent"
              strokeWidth="12"
              fill="none"
              style={{ cursor: "pointer", pointerEvents: "stroke" }}
              onClick={() => deleteEdge(edge.id)}
            />
            {/* Visible edge line */}
            <path
              d={bezier(x1, y1, x2, y2)}
              stroke={color}
              strokeWidth="1.5"
              fill="none"
              markerEnd={`url(#${markerId})`}
              style={{ pointerEvents: "none" }} /* FIX: Let clicks pass through to the thick hit area */
            />
          </g>
        );
      })}

      {/* In-progress connection line */}
      {connecting && (
        <path
          d={bezier(connecting.x1, connecting.y1, mouseX, mouseY)}
          stroke="var(--purple)"
          strokeWidth="1.5"
          fill="none"
          strokeDasharray="4 4"
          opacity="0.7"
        />
      )}
    </svg>
  );
}