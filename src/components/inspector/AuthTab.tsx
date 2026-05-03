"use client";
import { useState } from "react";
import { runAuthLifecycle } from "@/lib/auth";
import type { AuthStep, AuthPhase } from "@/types";
import type { AuthConfig } from "@/lib/auth";
import { ShieldCheck, Loader2, ChevronDown, ChevronUp } from "lucide-react";

const PHASE_LABEL: Record<AuthPhase, string> = {
  login:               "1. Login",
  use_token:           "2. Use valid token",
  expired_token:       "3. Invalid token → expect 401",
  refresh:             "4. Refresh token",
  concurrent_refresh:  "5. Concurrent refresh race",
  logout:              "6. Logout",
  post_logout:         "7. Token reuse after logout",
};

const STATUS_COLOR: Record<string, string> = {
  pending: "var(--tx3)",
  running: "var(--amber)",
  ok:      "var(--teal)",
  fail:    "var(--red)",
  skip:    "var(--tx3)",
};

const DEFAULT_CONFIG: AuthConfig = {
  loginUrl:        "https://reqres.in/api/login",
  loginBody:       '{"email":"eve.holt@reqres.in","password":"cityslicka"}',
  protectedUrl:    "https://reqres.in/api/users/2",
  refreshUrl:      "",
  logoutUrl:       "",
  tokenPath:       "$.token",
  refreshTokenPath:"$.refresh_token",
  tokenHeader:     "Authorization",
  tokenPrefix:     "Bearer ",
};

export function AuthTab() {
  const [config, setConfig] = useState<AuthConfig>(DEFAULT_CONFIG);
  const [steps, setSteps] = useState<AuthStep[]>([]);
  const [running, setRunning] = useState(false);
  const [showConfig, setShowConfig] = useState(true);

  async function run() {
    setRunning(true);
    setSteps([]);
    try {
      await runAuthLifecycle(config, (updated) => setSteps(updated));
    } finally {
      setRunning(false);
    }
  }

  function upd(key: keyof AuthConfig, val: string) {
    setConfig((c) => ({ ...c, [key]: val }));
  }

  const passCount = steps.filter((s) => s.status === "ok").length;
  const failCount = steps.filter((s) => s.status === "fail").length;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>

      {/* Config toggle */}
      <div onClick={() => setShowConfig(!showConfig)}
        style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "6px 0", cursor: "pointer", borderBottom: "1px solid var(--border1)", marginBottom: 8 }}>
        <span style={{ fontSize: 10, fontWeight: 500, color: "var(--tx3)", textTransform: "uppercase", letterSpacing: ".07em" }}>Configuration</span>
        {showConfig ? <ChevronUp size={13} color="var(--tx3)" /> : <ChevronDown size={13} color="var(--tx3)" />}
      </div>

      {showConfig && (
        <div style={{ marginBottom: 10 }}>
          {[
            { key: "loginUrl",        label: "Login URL",         ph: "https://api.example.com/auth/login" },
            { key: "loginBody",       label: "Login body (JSON)", ph: '{"email":"...","password":"..."}' },
            { key: "protectedUrl",    label: "Protected resource URL", ph: "https://api.example.com/me" },
            { key: "refreshUrl",      label: "Refresh URL (optional)", ph: "https://api.example.com/auth/refresh" },
            { key: "logoutUrl",       label: "Logout URL (optional)",  ph: "https://api.example.com/auth/logout" },
            { key: "tokenPath",       label: "Token JSONPath",    ph: "$.token" },
            { key: "tokenHeader",     label: "Auth header",       ph: "Authorization" },
            { key: "tokenPrefix",     label: "Token prefix",      ph: "Bearer " },
          ].map(({ key, label, ph }) => (
            <div key={key} style={{ marginBottom: 6 }}>
              <label style={{ display: "block", fontSize: 9, color: "var(--tx3)", marginBottom: 2, textTransform: "uppercase", letterSpacing: ".05em" }}>{label}</label>
              {key === "loginBody"
                ? <textarea value={config[key as keyof AuthConfig]} placeholder={ph}
                    onChange={(e) => upd(key as keyof AuthConfig, e.target.value)}
                    style={{ width: "100%", minHeight: 44, fontSize: 10, fontFamily: "JetBrains Mono", background: "var(--bg3)", border: "1px solid var(--border1)", borderRadius: 6, color: "var(--tx1)", padding: "5px 8px", outline: "none", resize: "vertical" }} />
                : <input value={config[key as keyof AuthConfig]} placeholder={ph}
                    onChange={(e) => upd(key as keyof AuthConfig, e.target.value)}
                    style={{ width: "100%", fontSize: 10, fontFamily: "JetBrains Mono", background: "var(--bg3)", border: "1px solid var(--border1)", borderRadius: 6, color: "var(--tx1)", padding: "5px 8px", outline: "none" }} />
              }
            </div>
          ))}
        </div>
      )}

      <button onClick={run} disabled={running || !config.loginUrl}
        style={{ width: "100%", padding: 9, borderRadius: 6,
          border: `1px solid ${running ? "var(--amber)" : "var(--purple)"}`,
          background: running ? "var(--amber-bg)" : "var(--purple-dim)",
          color: running ? "var(--amber)" : "var(--tx1)",
          fontWeight: 500, display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
          cursor: running ? "not-allowed" : "pointer", marginBottom: 12 }}>
        {running
          ? <><Loader2 size={13} style={{ animation: "spin 1s linear infinite" }} /> Simulating lifecycle…</>
          : <><ShieldCheck size={13} /> Run auth lifecycle</>}
      </button>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>

      {steps.length > 0 && (
        <>
          {/* Summary pills */}
          <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
            <span style={{ fontSize: 10, padding: "3px 10px", borderRadius: 20, background: "var(--teal-bg)", color: "var(--teal)" }}>{passCount} passed</span>
            {failCount > 0 && <span style={{ fontSize: 10, padding: "3px 10px", borderRadius: 20, background: "var(--red-bg)", color: "var(--red)" }}>{failCount} failed</span>}
            <span style={{ fontSize: 10, padding: "3px 10px", borderRadius: 20, background: "var(--bg4)", color: "var(--tx3)" }}>{steps.filter(s => s.status === "skip").length} skipped</span>
          </div>

          {steps.map((step, i) => (
            <div key={i} style={{ padding: "7px 0", borderBottom: "1px solid var(--border1)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <div style={{ width: 7, height: 7, borderRadius: "50%", background: STATUS_COLOR[step.status], flexShrink: 0,
                  animation: step.status === "running" ? "pulse 1s ease-in-out infinite" : "none" }} />
                <span style={{ fontSize: 11, fontWeight: 500, color: "var(--tx1)", flex: 1 }}>{PHASE_LABEL[step.phase]}</span>
                {step.statusCode && <span style={{ fontSize: 10, fontFamily: "JetBrains Mono", color: step.statusCode < 300 ? "var(--teal)" : "var(--red)" }}>{step.statusCode}</span>}
                {step.ms && <span style={{ fontSize: 9, color: "var(--tx3)", fontFamily: "JetBrains Mono" }}>{step.ms}ms</span>}
              </div>
              <div style={{ fontSize: 10, color: STATUS_COLOR[step.status], paddingLeft: 15, marginTop: 2, lineHeight: 1.4 }}>
                {step.note}
              </div>
            </div>
          ))}
          <style>{`@keyframes pulse { 0%,100%{opacity:1} 50%{opacity:.4} }`}</style>
        </>
      )}
    </div>
  );
}
