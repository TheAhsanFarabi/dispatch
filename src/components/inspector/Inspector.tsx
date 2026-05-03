"use client";
import { useFlowStore } from "@/store/flow";
import { ConfigTab } from "./ConfigTab";
import { ResponseTab } from "./ResponseTab";
import { LogTab } from "./LogTab";
import { FuzzerTab } from "./FuzzerTab";
import { ContractTab } from "./ContractTab";
import { AuthTab } from "./AuthTab";

type Tab = "config" | "response" | "log" | "fuzzer" | "contract" | "auth";

const TABS: { id: Tab; label: string; title: string }[] = [
  { id: "config",   label: "Config",    title: "Request configuration" },
  { id: "response", label: "Response",  title: "Last response" },
  { id: "fuzzer",   label: "Fuzzer",    title: "Chaos fuzzer" },
  { id: "contract", label: "Contract",  title: "Contract drift detector" },
  { id: "auth",     label: "Auth",      title: "Auth lifecycle simulator" },
  { id: "log",      label: "Log",       title: "Run log" },
];

export function Inspector() {
  const { inspectorTab, setInspectorTab, logs } = useFlowStore();
  const errCount = logs.filter((l) => l.type === "err").length;

  return (
    <div style={{ background: "var(--bg2)", borderLeft: "1px solid var(--border1)", display: "flex", flexDirection: "column", overflow: "hidden" }}>
      {/* Tab bar — two rows to fit all 6 tabs */}
      <div style={{ borderBottom: "1px solid var(--border1)", flexShrink: 0 }}>
        <div style={{ display: "flex" }}>
          {TABS.slice(0, 3).map((tab) => <TabBtn key={tab.id} tab={tab} active={inspectorTab === tab.id} errCount={tab.id === "log" ? errCount : 0} onClick={() => setInspectorTab(tab.id)} />)}
        </div>
        <div style={{ display: "flex", borderTop: "1px solid var(--border1)" }}>
          {TABS.slice(3).map((tab) => <TabBtn key={tab.id} tab={tab} active={inspectorTab === tab.id} errCount={0} onClick={() => setInspectorTab(tab.id)} />)}
        </div>
      </div>

      <div style={{ flex: 1, overflowY: "auto", padding: 12 }}>
        {inspectorTab === "config"   && <ConfigTab />}
        {inspectorTab === "response" && <ResponseTab />}
        {inspectorTab === "log"      && <LogTab />}
        {inspectorTab === "fuzzer"   && <FuzzerTab />}
        {inspectorTab === "contract" && <ContractTab />}
        {inspectorTab === "auth"     && <AuthTab />}
      </div>
    </div>
  );
}

function TabBtn({ tab, active, errCount, onClick }: {
  tab: { id: string; label: string };
  active: boolean; errCount: number;
  onClick: () => void;
}) {
  return (
    <button onClick={onClick} title={tab.label}
      style={{ flex: 1, padding: "7px 4px", fontSize: 10, textAlign: "center",
        color: active ? "var(--purple)" : "var(--tx3)",
        background: "transparent", border: "none",
        borderBottom: `2px solid ${active ? "var(--purple)" : "transparent"}`,
        marginBottom: -1, cursor: "pointer", transition: "color 0.15s", position: "relative" }}>
      {tab.label}
      {errCount > 0 && <span style={{ position: "absolute", top: 5, right: 6, background: "var(--red)", borderRadius: "50%", width: 5, height: 5, display: "inline-block" }} />}
    </button>
  );
}
