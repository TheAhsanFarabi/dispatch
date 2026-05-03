"use client";
import { Topbar } from "@/components/Topbar";
import { Sidebar } from "@/components/sidebar/Sidebar";
import { Canvas } from "@/components/canvas/Canvas";
import { Inspector } from "@/components/inspector/Inspector";

export default function Home() {
  return (
    <div style={{ display: "grid", gridTemplateRows: "44px 1fr", height: "100vh", background: "var(--bg1)" }}>
      <Topbar />
      <div style={{ display: "grid", gridTemplateColumns: "220px 1fr 300px", overflow: "hidden" }}>
        <Sidebar />
        <Canvas />
        <Inspector />
      </div>
    </div>
  );
}
