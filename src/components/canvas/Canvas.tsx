"use client";

import { useRef, useState, useCallback, useEffect } from "react";
import { useFlowStore } from "@/store/flow";
import { FlowNodeCard } from "./FlowNodeCard";
import { EdgeLayer } from "./EdgeLayer";
import { ZoomIn, ZoomOut, Maximize } from "lucide-react";

export function Canvas() {
  const { nodes, edges, addNode, moveNode, addEdge, selectNode, selectedNodeId } = useFlowStore();
  const canvasRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  // New Zoom State
  const [zoom, setZoom] = useState(1);
  const [dragging, setDragging] = useState<{ id: string; ox: number; oy: number } | null>(null);
  const [connecting, setConnecting] = useState<{ fromId: string; x1: number; y1: number } | null>(null);
  const [mouse, setMouse] = useState({ x: 0, y: 0 });

  // Math Correction: Divide screen coordinates by zoom level
  const getCanvasXY = useCallback((e: React.MouseEvent | MouseEvent) => {
    if (!canvasRef.current) return { x: 0, y: 0 };
    const rect = canvasRef.current.getBoundingClientRect();
    return { 
      x: (e.clientX - rect.left) / zoom, 
      y: (e.clientY - rect.top) / zoom 
    };
  }, [zoom]);

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (dragging) {
      const { x, y } = getCanvasXY(e);
      moveNode(dragging.id, x - dragging.ox, y - dragging.oy);
    }
    const { x, y } = getCanvasXY(e);
    setMouse({ x, y });
  }, [dragging, getCanvasXY, moveNode]);

  const handleMouseUp = useCallback((e: MouseEvent) => {
    if (connecting) {
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const target = el?.closest("[data-node-id]") as HTMLElement | null;
      
      if (target) {
        const toId = target.dataset.nodeId!;
        addEdge(connecting.fromId, toId);
      }
      setConnecting(null);
    }
    setDragging(null);
  }, [connecting, addEdge]);

  useEffect(() => {
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [handleMouseMove, handleMouseUp]);

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    const type = e.dataTransfer.getData("nodeType");
    if (!type) return;
    const { x, y } = getCanvasXY(e);
    const id = addNode({ 
       x: x - 100, 
       y: y - 50, 
       name: type === "request" ? "New request" : type === "assert" ? "Assert" : "Extract" 
     });
    selectNode(id);
  }

  function handleCanvasClick(e: React.MouseEvent) {
    if (e.target === canvasRef.current || (e.target as HTMLElement).classList.contains("canvas-bg")) {
      selectNode(null);
    }
  }

  function handleNodeMouseDown(nodeId: string, e: React.MouseEvent, offsetX: number, offsetY: number) {
    setDragging({ id: nodeId, ox: offsetX, oy: offsetY });
    selectNode(nodeId);
    e.stopPropagation();
  }

  function handlePortMouseDown(nodeId: string, e: React.MouseEvent) {
    const node = nodes.find((n) => n.id === nodeId)!;
    setConnecting({ fromId: nodeId, x1: node.x + 208, y1: node.y + 60 });
    e.stopPropagation();
  }

  return (
    <div
      ref={wrapRef}
      style={{ background: "var(--bg1)", overflow: "auto", position: "relative" }}
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDrop}
    >
      {/* Zoom Controls Toolbar */}
      <div style={{
        position: "fixed", bottom: 20, right: 320, zIndex: 100,
        display: "flex", alignItems: "center", gap: 4,
        background: "var(--bg3)", border: "1px solid var(--border1)",
        padding: "4px", borderRadius: 8, boxShadow: "0 4px 12px rgba(0,0,0,0.5)"
      }}>
        <button onClick={() => setZoom(z => Math.max(0.25, z - 0.25))} style={zoomBtn} title="Zoom Out">
          <ZoomOut size={16} />
        </button>
        <div style={{ fontSize: 11, fontWeight: 500, color: "var(--tx2)", width: 44, textAlign: "center", fontFamily: "JetBrains Mono" }}>
          {Math.round(zoom * 100)}%
        </div>
        <button onClick={() => setZoom(z => Math.min(2, z + 0.25))} style={zoomBtn} title="Zoom In">
          <ZoomIn size={16} />
        </button>
        <div style={{ width: 1, height: 16, background: "var(--border1)", margin: "0 4px" }} />
        <button onClick={() => setZoom(1)} style={zoomBtn} title="Reset Zoom">
          <Maximize size={14} />
        </button>
      </div>

      {/* The Scalable Canvas */}
      <div
        ref={canvasRef}
        style={{ 
          position: "relative", 
          width: 3000, height: 3000, 
          cursor: "default",
          transform: `scale(${zoom})`,
          transformOrigin: "0 0" // Anchor scaling to the top-left so scrolling behaves normally
        }}
        onClick={handleCanvasClick}
      >
        <div
          className="canvas-bg"
          style={{
            position: "absolute", inset: 0, pointerEvents: "none",
            backgroundImage: "radial-gradient(circle, #2a2a32 1px, transparent 1px)",
            backgroundSize: "24px 24px",
          }}
        />

        <EdgeLayer nodes={nodes} edges={edges} connecting={connecting} mouseX={mouse.x} mouseY={mouse.y} />

        {nodes.map((node) => (
          <FlowNodeCard
            key={node.id} node={node} selected={selectedNodeId === node.id}
            zoom={zoom} /* Pass zoom down to correct node math */
            onNodeMouseDown={handleNodeMouseDown}
            onPortMouseDown={handlePortMouseDown}
            hasIncoming={edges.some((e) => e.to === node.id)}
          />
        ))}
      </div>
    </div>
  );
}

const zoomBtn: React.CSSProperties = {
  background: "transparent", border: "none", color: "var(--tx2)", cursor: "pointer",
  display: "flex", alignItems: "center", justifyContent: "center", padding: "6px",
  borderRadius: 4, transition: "background 0.15s, color 0.15s"
};