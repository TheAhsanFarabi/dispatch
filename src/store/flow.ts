import { create } from "zustand";
import { immer } from "zustand/middleware/immer";
import { persist } from "zustand/middleware";
import { v4 as uuid } from "uuid";
import { executeNode } from "@/lib/executor";
import type {
  FlowNode, Edge, LogEntry, Environment, Scenario,
  HttpMethod, Extract, Assertion, AssertOp, NodeResponse, AssertResult,
} from "@/types";

function defaultNode(overrides: Partial<FlowNode> & { x: number; y: number; name?: string }): FlowNode {
  const base: FlowNode = {
    id: uuid(),
    name: overrides.name || "New request",
    x: overrides.x,
    y: overrides.y,
    method: "GET",
    url: "https://jsonplaceholder.typicode.com/posts/1",
    headers: "",
    body: "",
    extracts: [],
    asserts: [],
    status: "idle",
    response: null,
    ms: null,
    assertResults: [],
  };
  return { ...base, ...overrides };
}

interface FlowState {
  scenarioId: string;
  scenarioName: string;
  nodes: FlowNode[];
  edges: Edge[];
  env: Environment;
  logs: LogEntry[];
  running: boolean;
  currentRunId: string | null;
  selectedNodeId: string | null;
  inspectorTab: "config" | "response" | "log" | "fuzzer" | "contract" | "auth";
  savedScenarios: Scenario[];

  // node actions
  addNode: (partial: Partial<FlowNode> & { x: number; y: number; name?: string }) => string;
  updateNode: (id: string, patch: Partial<FlowNode>) => void;
  moveNode: (id: string, x: number, y: number) => void;
  deleteNode: (id: string) => void;
  selectNode: (id: string | null) => void;

  // edge actions
  addEdge: (from: string, to: string) => void;
  deleteEdge: (id: string) => void;

  // extracts / asserts
  addExtract: (nodeId: string) => void;
  updateExtract: (nodeId: string, idx: number, patch: Partial<Extract>) => void;
  removeExtract: (nodeId: string, idx: number) => void;
  addAssert: (nodeId: string) => void;
  updateAssert: (nodeId: string, idx: number, patch: Partial<Assertion>) => void;
  removeAssert: (nodeId: string, idx: number) => void;

  // inspector
  setInspectorTab: (tab: FlowState["inspectorTab"]) => void;

  // environment
  setEnv: (key: string, value: string | number | boolean) => void;
  addEnv: (key: string, value: string | number | boolean) => void;
  deleteEnv: (key: string) => void;
  renameEnv: (oldKey: string, newKey: string) => void;
  clearEnv: () => void;

  // scenario management
  setScenarioName: (name: string) => void;
  clearCanvas: () => void;
  loadScenario: (s: Scenario) => void;
  loadExample: () => void;
  saveScenario: () => void;
  deleteSavedScenario: (id: string) => void;

  // run execution
  runScenario: () => Promise<void>;
  stopScenario: () => void;
  runSingleNode: (nodeId: string) => Promise<void>;
}

export const useFlowStore = create<FlowState>()(
  persist(
    immer((set, get) => ({
      scenarioId: uuid(),
      scenarioName: "Untitled scenario",
      nodes: [],
      edges: [],
      env: {},
      logs: [],
      running: false,
      currentRunId: null,
      selectedNodeId: null,
      inspectorTab: "config",
      savedScenarios: [],

      addNode: (partial) => {
        const node = defaultNode(partial);
        set((s) => { s.nodes.push(node); });
        return node.id;
      },
      updateNode: (id, patch) =>
        set((s) => { const n = s.nodes.find((x) => x.id === id); if (n) Object.assign(n, patch); }),
      moveNode: (id, x, y) =>
        set((s) => { const n = s.nodes.find((x) => x.id === id); if (n) { n.x = x; n.y = y; } }),
      deleteNode: (id) =>
        set((s) => {
          s.nodes = s.nodes.filter((n) => n.id !== id);
          s.edges = s.edges.filter((e) => e.from !== id && e.to !== id);
          if (s.selectedNodeId === id) s.selectedNodeId = null;
        }),
      selectNode: (id) => set((s) => { s.selectedNodeId = id; s.inspectorTab = "config"; }),

      addEdge: (from, to) =>
        set((s) => {
          if (from === to) return;
          if (s.edges.find((e) => e.from === from && e.to === to)) return;
          s.edges.push({ id: uuid(), from, to });
        }),
      deleteEdge: (id) =>
        set((s) => { s.edges = s.edges.filter((e) => e.id !== id); }),

      addExtract: (nodeId) =>
        set((s) => { const n = s.nodes.find((x) => x.id === nodeId); if (n) n.extracts.push({ id: uuid(), key: "", path: "$.token" }); }),
      updateExtract: (nodeId, idx, patch) =>
        set((s) => { const n = s.nodes.find((x) => x.id === nodeId); if (n?.extracts[idx]) Object.assign(n.extracts[idx], patch); }),
      removeExtract: (nodeId, idx) =>
        set((s) => { const n = s.nodes.find((x) => x.id === nodeId); if (n) n.extracts.splice(idx, 1); }),

      addAssert: (nodeId) =>
        set((s) => { const n = s.nodes.find((x) => x.id === nodeId); if (n) n.asserts.push({ id: uuid(), path: "status", op: "eq", value: "200" }); }),
      updateAssert: (nodeId, idx, patch) =>
        set((s) => { const n = s.nodes.find((x) => x.id === nodeId); if (n?.asserts[idx]) Object.assign(n.asserts[idx], patch); }),
      removeAssert: (nodeId, idx) =>
        set((s) => { const n = s.nodes.find((x) => x.id === nodeId); if (n) n.asserts.splice(idx, 1); }),

      setInspectorTab: (tab) => set((s) => { s.inspectorTab = tab; }),

      setEnv: (key, value) => set((s) => { s.env[key] = value; }),
      addEnv: (key, value) => set((s) => { s.env[key] = value; }),
      deleteEnv: (key) => set((s) => { delete s.env[key]; }),
      renameEnv: (oldKey, newKey) =>
        set((s) => {
          if (s.env[oldKey] !== undefined) { s.env[newKey] = s.env[oldKey]; delete s.env[oldKey]; }
        }),
      clearEnv: () => set((s) => { s.env = {}; }),

      setScenarioName: (name) => set((s) => { s.scenarioName = name; }),

      clearCanvas: () =>
        set((s) => {
          s.scenarioId = uuid(); s.scenarioName = "Untitled scenario";
          s.nodes = []; s.edges = []; s.env = {}; s.logs = [];
          s.selectedNodeId = null; s.running = false; s.currentRunId = null;
        }),

      loadScenario: (scenario) =>
        set((s) => {
          s.scenarioId = scenario.id; s.scenarioName = scenario.name;
          s.nodes = scenario.nodes; s.edges = scenario.edges;
          s.env = {}; s.logs = []; s.selectedNodeId = null; s.currentRunId = null;
        }),

      saveScenario: () =>
        set((s) => {
          const current: Scenario = {
            id: s.scenarioId, name: s.scenarioName,
            nodes: s.nodes, edges: s.edges,
            createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
          };
          const idx = s.savedScenarios.findIndex((x) => x.id === current.id);
          if (idx >= 0) s.savedScenarios[idx] = current;
          else s.savedScenarios.unshift(current);
        }),

      deleteSavedScenario: (id) =>
        set((s) => { s.savedScenarios = s.savedScenarios.filter((sc) => sc.id !== id); }),

      loadExample: () => {
        const n1 = defaultNode({
          x: 40, y: 80, name: "Fetch Users", method: "GET",
          url: "https://jsonplaceholder.typicode.com/users",
          asserts: [{ id: uuid(), path: "status", op: "eq", value: "200" }],
          extracts: [{ id: uuid(), key: "targetUserId", path: "$.0.id" }],
        });
        const n2 = defaultNode({
          x: 310, y: 80, name: "Get User Info", method: "GET",
          url: "https://jsonplaceholder.typicode.com/users/{{targetUserId}}",
          asserts: [{ id: uuid(), path: "status", op: "eq", value: "200" }],
        });
        const n3 = defaultNode({
          x: 310, y: 280, name: "Create Post", method: "POST",
          url: "https://jsonplaceholder.typicode.com/posts",
          body: '{\n  "title": "Hello Flow",\n  "body": "This is an automated post",\n  "userId": {{targetUserId}}\n}',
          asserts: [{ id: uuid(), path: "status", op: "eq", value: "201" }],
          extracts: [{ id: uuid(), key: "newPostId", path: "$.id" }],
        });
        set((s) => {
          s.nodes = [n1, n2, n3];
          s.edges = [{ id: uuid(), from: n1.id, to: n2.id }, { id: uuid(), from: n1.id, to: n3.id }];
          s.env = {}; s.logs = []; s.selectedNodeId = null;
          s.scenarioName = "JSONPlaceholder Workflow"; s.currentRunId = null;
        });
      },

      stopScenario: () =>
        set((s) => {
          if (s.running) s.logs.push({ id: uuid(), type: "warn", msg: "Execution aborted by user", timestamp: new Date() });
          s.running = false; s.currentRunId = null;
        }),

      // ── Fix #5: runSingleNode now delegates to shared executor ──────────
      runSingleNode: async (nodeId) => {
        const node = get().nodes.find((n) => n.id === nodeId);
        if (!node || !node.url.trim()) return;

        const addLog = (type: LogEntry["type"], msg: string) =>
          set((s) => { s.logs.push({ id: uuid(), type, msg, timestamp: new Date(), nodeId }); });

        addLog("info", `Manual run: ${node.name}`);
        set((s) => { const n = s.nodes.find((x) => x.id === nodeId); if (n) { n.status = "running"; n.response = null; n.ms = null; n.assertResults = []; } });

        try {
          const result = await executeNode(node, get().env);

          // Flush extracted vars into store env
          set((s) => { Object.assign(s.env, result.extractedVars); });

          result.logs.forEach((l) => addLog(l.type, l.msg));

          set((s) => {
            const n = s.nodes.find((x) => x.id === nodeId);
            if (n) {
              n.status = result.nodeOk ? "ok" : "error";
              n.response = result.response;
              n.ms = result.ms;
              n.assertResults = result.assertResults;
            }
          });
        } catch (err) {
          addLog("err", `[${node.name}] Network error: ${(err as Error).message}`);
          set((s) => {
            const n = s.nodes.find((x) => x.id === nodeId);
            if (n) { n.status = "error"; n.response = { status: 0, statusText: "Network error", body: (err as Error).message, headers: {} }; }
          });
        }
      },

      // ── Fix #5: runScenario also delegates to shared executor ────────────
      runScenario: async () => {
        const { nodes, edges, env } = get();
        if (!nodes.length) return;

        const runId = uuid();
        set((s) => { s.running = true; s.logs = []; s.env = { ...env }; s.currentRunId = runId; });

        const addLog = (type: LogEntry["type"], msg: string, nodeId?: string) =>
          set((s) => { s.logs.push({ id: uuid(), type, msg, timestamp: new Date(), nodeId }); });

        addLog("info", "Scenario started");

        // BFS traversal — only root nodes that have outgoing edges (or single isolated node)
        const inDeg: Record<string, number> = {};
        nodes.forEach((n) => { inDeg[n.id] = 0; });
        edges.forEach((e) => { if (inDeg[e.to] !== undefined) inDeg[e.to]++; });

        const queue: string[] = nodes
          .filter((n) => inDeg[n.id] === 0 && (edges.some((e) => e.from === n.id) || nodes.length === 1))
          .map((n) => n.id);

        if (queue.length === 0 && nodes.length > 1) {
          addLog("warn", "No connected flows found. Connect nodes to run a scenario.");
          set((s) => { s.running = false; });
          return;
        }

        const executed = new Set<string>();

        while (queue.length > 0) {
          if (get().currentRunId !== runId) break;

          const nodeId = queue.shift()!;
          if (executed.has(nodeId)) continue;
          executed.add(nodeId);

          const node = get().nodes.find((n) => n.id === nodeId);
          if (!node || !node.url.trim()) continue;

          set((s) => { const n = s.nodes.find((x) => x.id === nodeId); if (n) { n.status = "running"; n.response = null; n.ms = null; n.assertResults = []; } });

          let nodeOk = false;
          try {
            const result = await executeNode(node, get().env);

            set((s) => { Object.assign(s.env, result.extractedVars); });
            result.logs.forEach((l) => addLog(l.type, l.msg, nodeId));

            set((s) => {
              const n = s.nodes.find((x) => x.id === nodeId);
              if (n) { n.status = result.nodeOk ? "ok" : "error"; n.response = result.response; n.ms = result.ms; n.assertResults = result.assertResults; }
            });

            nodeOk = result.nodeOk;
          } catch (err) {
            addLog("err", `[${node.name}] Network error: ${(err as Error).message}`, nodeId);
            set((s) => {
              const n = s.nodes.find((x) => x.id === nodeId);
              if (n) { n.status = "error"; n.response = { status: 0, statusText: "Network error", body: (err as Error).message, headers: {} }; }
            });
          }

          if (nodeOk) {
            edges.filter((e) => e.from === nodeId).forEach((e) => queue.push(e.to));
          } else {
            addLog("warn", `[${node.name}] Branch halted due to failure.`, nodeId);
          }

          await new Promise((r) => setTimeout(r, 80));
        }

        if (get().currentRunId === runId) {
          addLog("info", "Scenario complete");
          set((s) => { s.running = false; s.currentRunId = null; });
        }
      },
    })),
    {
      name: "dispatch-storage-v2",
      partialize: (state) => ({
        scenarioId: state.scenarioId,
        scenarioName: state.scenarioName,
        nodes: state.nodes,
        edges: state.edges,
        env: state.env,
        savedScenarios: state.savedScenarios,
      }),
    }
  )
);
