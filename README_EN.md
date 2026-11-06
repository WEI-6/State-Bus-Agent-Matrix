[中文版](README.md) | **English**

---

# 🚀 OpenClaw-Matrix: Autonomous Multi-Agent Matrix Engine

> **A self-driven, state-centralized, and self-bootstrapping Multi-Agent Collaboration Protocol built on OpenClaw.**

[![OpenClaw](https://img.shields.io/badge/Powered%20by-OpenClaw-blueviolet)](https://github.com/OpenClaw/OpenClaw)
[![License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Status](https://img.shields.io/badge/Status-V5.6--Stable-orange)](https://github.com/)

## 🌟 Overview

**OpenClaw-Matrix** is a high-performance orchestration framework designed for complex AI tasks. By implementing a **"Centralized State Bus"** and **"Strict Role Decoupling,"** this system eliminates the common pitfalls of multi-agent workflows — context contamination, logic drifting, and infinite loops.

The core of the system is the `state.md` file, which acts as a "Shared Blackboard" for all agents. **The standout feature is its Self-Bootstrapping capability: simply provide the architecture documentation, and OpenClaw will read, parse, and configure the entire matrix by itself.**

---

## 🧠 Core Philosophy (The V5.6 Protocol)

1. **Main-Only State Authority**: `state.md` is the sole master state bus. Only Main may physically write, update, reset, or archive it. All Workers (Researcher, Executor, Debugger, Judge) are read-only; upon completion they atomically write their own `status.json` and return a compact `WORKER_DONE` notification to Main. Main reads and checks the status snapshot, artifacts, and evidence, then updates the bus serially; Workers may compute in parallel.
2. **Strict Sandbox Isolation**: Each Assignment is bound to an independent Session/Run with a defined file scope and acceptance criteria. Parallel Executors use separate work trees, branches, or artifact directories and must not contend over the same work tree.
3. **Summary & On-Demand Evidence Index**: The state bus stores only task status, node summaries, and necessary artifact indexes. Detailed Worker state lives in each Worker's `status.json`; large artifacts and logs go in the task folder. For ordinary tasks Main trusts the Worker's completion notice by default, and only uses extra evidence when the user asks, the task is high-risk, or something looks abnormal.
4. **Two-Layer DAG & One-Shot Frozen Delivery Manifest**: FULL mode first builds a Research DAG, and only after **all RES nodes are accepted** does Main compile and freeze the Frozen Delivery Manifest (EXE authorization, DBG mapping, parallel waves, Integration predicate, Judge gate) in one shot. The old Progressive Unlock (partial-RES early Delivery unlock) is forbidden.
5. **Dynamic Model Discovery & Per-Assignment Allocation**: Available models are discovered dynamically at deployment time and profiled for capability, cost, runtime, and compliance. Each Assignment gets a dedicated demand vector match — high-capability/high-cost models are reserved for high-leverage nodes; lightweight models cover research, format checks, and low-risk execution, saving tokens and cost.
6. **Two-Level Retry, Circuit Breaking & Failure Taxonomy**: Failures first trigger up to 3 execution-chain retries, then escalate to Researcher for up to 3 substantive revisions. Independent chains are unaffected. Every failure receipt must carry a `failure_class` (`PROVIDER_RUNTIME` / `CONTEXT_OR_TIMEOUT` / `WORKDIR_ROUTING` / `TOOL_OR_SESSION` / `BUDGET_EXCEEDED` / `RECEIPT_PROTOCOL` / `SCOPE_VIOLATION` / `IMPLEMENTATION_DEFECT`), so Main routes by failure category instead of uniformly rematching models.
7. **Lifecycle Automation**: From `New_Task_Flag` detection through Judge `PASS`, automatic archiving, and reset, the system manages the full lifecycle autonomously. User confirmation is only required for destructive/irreversible/external/privacy-sensitive actions.
8. **Runtime-Verifiable Dispatch**: Static configuration does not equal an operational system. After configuration, Main must actually invoke a non-Main sub-Agent and prove dispatch with Assignment, Session/Run, receipt, and write-back evidence.

---

## 🏗️ Matrix Role Definitions

| Role Group | ID | Responsibility | State Permission | Key Output |
| :--- | :--- | :--- | :--- | :--- |
| **Controller (Main)** | `main` | Triage, scoring, two-layer DAG, Assignment, receipt validation, serial state writes, archiving | Sole writer of `state.md` | State, dispatch & acceptance records |
| **Research Pool** | `res_1~3` | Requirements/boundaries, design/interfaces, risk/acceptance research | Read-only | `status.json` & research artifacts |
| **Execution Pool** | `exe_1~3` | Isolated implementation, tool execution, artifact generation; no verify | Read-only state; authorized artifacts only | Artifacts & `status.json` |
| **Debug Pool** | `dbg_1~3` | Logic, boundary, performance, security, and regression checks | Read-only | QA artifacts & `status.json` |
| **Integration** | Executor-carried dynamic node | Exclusive artifact merge, conflict arbitration, regression | Read-only state; exclusive integration scope | Integrated artifacts & receipt |
| **Arbitrator (Judge)** | `judge` | Independent completion gate and final verdict | Read-only | `PASS/REJECTED` receipt |

Pool concurrency limits: Researcher max 3; Executor max 3; Debugger max 3; only 1 effective Integration node per artifact; Judge defaults to 1 instance. Actual concurrency is the minimum of READY nodes, available Agents, and pool limits.

---

## ⚡ Recommended: Matrix-Hybrid (OpenClaw orchestrates, pi executes)

OpenClaw handles the user conversation, requirement clarification, planning and **task decomposition**, decisions and long-term memory; **every subtask (research, review, environment probing, execution, QA, judging) runs in parallel pi processes**, viewable live in a single tmux window. Main writes each subtask a detailed, self-contained work order (`task.md`); `state.md` is the shared blackboard holding only the summary, flow and progress. pi workers just execute their work order and, of the Matrix files, may only read `state.md`.

Matrix-Hybrid is an OpenClaw skill (source: `hybrid/` in this repository). Install it either way:

- From ClawHub: `openclaw skills install @<owner>/matrix-hybrid --agent main`, then say "set up matrix-hybrid" to main in a new session.
- From this repository, tell OpenClaw: **"Read `<repo-path>/SETUP_hybrid.md` and follow its protocol to install and configure Matrix-Hybrid for me."**

- Architecture: [`Architecture_hybrid.md`](./Architecture_hybrid.md) · Setup: [`SETUP_hybrid.md`](./SETUP_hybrid.md) → [`hybrid/SETUP.md`](./hybrid/SETUP.md) · Skill package: [`hybrid/`](./hybrid/)

The rest of this document describes the v5.6 OpenClaw-only mode.

---

## 🚀 Quick Start & Self-Configuration (v5.6 OpenClaw-only mode)

### 1. Prerequisites

- Ensure [OpenClaw](https://github.com/OpenClaw/OpenClaw) is installed and your LLM API is configured.
- Clone the repository:

```bash
git clone https://github.com/WEI-6/OpenClaw-Multi-Agent-Matrix.git
cd OpenClaw-Multi-Agent-Matrix
```

### 2. The Self-Bootstrapping Command

Send the following instruction to the **Main Agent** so Main reads the architecture document and automatically completes session mapping, bootstrap configuration, workspace initialization, and one verifiable bootstrap flow under the V5.6 protocol:

> *"Please read and parse the `Architecture_v5.6.md` file in the repository root (full relative path: `./Architecture_v5.6.md`). Treat `Architecture_v5.6.md` as the sole architecture source for this Matrix system build and bootstrap, and strictly construct the system according to the roles, state bus, DAG, receipt, dispatch, acceptance, and archiving protocols defined there. Using that file as the base directory, check my OpenClaw Matrix session configuration, initialize the `state.md` bus in the same directory, and strictly apply the role prompts in the sibling `./prompts/` directory before entering the INIT state for a new task."*

**Main should complete or verify the following protocol steps:**
- Verify the configured Agent IDs, Session mappings, and available models, then bind model discovery results to concrete Assignments.
- Confirm that each role is configured in OpenClaw with the corresponding prompt from `./prompts/` (`main.md`, `res.md`, `exe.md`, `dbg.md`, `judge.md`; `coord.md` only when nested mode is enabled).
- Initialize or inspect the `state.md` task bus template in the workspace.
- When Main reads `state.md` during a turn, it handles `New_Task_Flag` according to the protocol; OpenClaw itself does not auto-poll files or enable Matrix just because a file exists.
- Verify that Main has configured restricted sub-Agent dispatch permissions; permissions and allowlists must come from OpenClaw configuration and cannot be granted automatically by reading the architecture document.
- After configuration, Main should run a runtime acceptance check proving independent sub-Agent Sessions, Main-only state writes, and structured receipts.

### 3. Runtime Dispatch Acceptance

> **Important:** `Architecture_v5.6.md` is the sole architecture source for building and bootstrapping the Matrix system, and its protocol definitions must be followed strictly. `Architecture_v5.6.md` and `prompts/` are both anchored at the repository root. Do not interpret `prompts` as `/prompts` at the Linux filesystem root; it means `./prompts/` next to `Architecture_v5.6.md`.


Simply generating a role roster, prompts, and config files **does not mean the Matrix is operational**. Without real sub-Agent Sessions and shared blackboard write-back, the system remains a static deployment only.

After configuration, Main must complete a minimal acceptance task:

1. Create a unique `Task_ID` in `state.md` and write a clear `[Dispatch Plan]`.
2. Actually invoke at least one non-Main sub-Agent per the plan — do not have Main simulate that role's output.
3. Confirm that the role is running in an independent Session and record the actual Agent ID, Session ID, or Run ID.
4. The sub-Agent reads `state.md` (read-only), updates only its own `status.json` when done, then returns a compact `WORKER_DONE` notification — it does not write directly to the bus.
5. Main reads `status.json` and records/advances under the trust-first principle; DBG/Judge verification is triggered only by risk.
6. Judge independently reads the evidence and returns a `PASS / REJECTED` verdict. Any missing evidence is treated as runtime dispatch not enabled.

Acceptance requires all of the following simultaneously:
- A unique `Task_ID` and recent update time exist in `state.md`.
- At least one assigned non-Main Agent has a real Session / Run.
- `READY` / `current active` only means the node may be scheduled, not that it has executed; a Delivery/EXE node enters execution only after a real Agent ID, Session Key, and Run ID have been recorded.
- The `Task_ID` in the sub-Agent's receipt matches the shared blackboard, and the result has been written to `state.md` by Main.
- Main or Judge has recorded the final acceptance verdict.

### 4. First-Run Initialization

When a sub-agent starts for the first time, OpenClaw initializes `MEMORY.md` and the `memory/` directory in its workspace. If a sub-agent has never been started, its memory index simply does not exist yet — start the corresponding session once and it initializes automatically. Live runtime files (e.g., `workspace/state.md`) should stay outside the committed repository.

---

## 📂 Directory Structure

```
<project-root>/
├── hybrid/               # matrix-hybrid skill package (SKILL.md, SETUP.md, scripts, guard, prompts) — publishable to ClawHub
├── Architecture_hybrid.md  # Matrix-Hybrid architecture
├── SETUP_hybrid.md       # One-sentence install entry from source
├── .github/workflows/publish-skill.yml  # Publish hybrid/ to ClawHub on tag skill-v<x.y.z>
├── prompts/              # V5.6 role-specific protocol prompts (main.md, res.md, exe.md, dbg.md, judge.md, coord.md)
├── Architecture_v5.6.md  # V5.6 global architecture spec (the "Source of Truth" for self-configuration)
├── LICENSE
└── README.md / README_EN.md
```

> Runtime files such as `workspace/state.md`, `workspace/history/`, and an optional task-level `MAM_state.md` are generated or maintained in the operator's workspace and should not be treated as shipped source files.

---

## 🔄 Protocol Core Mechanics

### Task Triage & Scoring Modes

After receiving a task, Main applies hard overrides first, then additive scoring to determine the mode, recording each scoring dimension and reason in `state.md`:

| Mode | Score | Use Case |
|---|---|---|
| `MAIN_ONLY` | 0–2 | Pure conversation, read-only lookup, tiny reversible operations; Main handles directly, no sub-Agent dispatched |
| `MINIMAL` | 3–5 | Lightweight Matrix path: Main skips Research DAG, directly creates a Frozen Delivery Manifest and dispatches real non-Main roles (EXE-* etc.). Chain: Main triage/model allocation → Frozen Delivery Manifest → EXE-* → DBG-* (risk-gated) → Integration (if needed) → Judge (risk-gated). Main must not produce expert artifacts in its own session. |
| `FULL` | ≥6 | Full two-layer structure: Research DAG → (all RES accepted) → one-shot Frozen Delivery Manifest → EXE-* → DBG-* → Integration → Judge |

Hard overrides (take precedence over score): user explicitly requests Matrix/independent QA → `FULL`; safety confirmation required → `WAITING_USER`; pure conversation/read-only → `MAIN_ONLY`.

Scoring dimensions (additive): safety & failure impact `+3`; multi-file or cross-component `+2`; implementation & tool execution `+2`; independent quality verification `+2`; independent deliverables & parallel value `+2`; integration complexity `+2`; research & requirement uncertainty `+1`; long-running & recovery-sensitive `+1`.

### Two-Layer DAG

FULL mode uses a Research DAG → one-shot Frozen Delivery Manifest structure:

```
Research DAG:   RES-1 || RES-2 || RES-3
                         ↓ Main validates each receipt, commits serially
[all-RES accepted barrier] → Main compiles & freezes the Frozen Delivery Manifest once
Delivery:       advances per manifest: EXE-* → DBG-* → INTEGRATION (if needed) → JUDGE
```

Main serially records each valid research result, but **FULL-mode Delivery compilation is gated by the all-RES accepted barrier** — only after all RES nodes are `accepted` does Main compile and freeze the Frozen Delivery Manifest once, forbidding partial-RES early Delivery unlock. **Unlocking is not execution**: a Delivery node only enters `RUNNING` after a real non-Main Agent dispatch with a real `Agent ID` / `Session Key` / `Run ID`. Main must never relabel Main-only edits as EXE work, and must not unlock DBG/Judge nodes that depend on an EXE PASS it did not actually obtain.

### Assignment & WORKER_DONE Notification

Main creates a unique Assignment (`Task_ID/Subtask_ID/Attempt`) for each subtask. When a Worker's state changes, it first atomically writes its own `status.json`, then returns a compact notification:

```json
{"schema_version":"2.0","event":"WORKER_DONE","task_id":"<task-id>","subtask_id":"<subtask-id>","assignment_id":"<assignment-id>","status":"PASS|FAIL|BLOCKED|CANCELLED","status_file":"<worker-workspace>/status.json","updated_at":"<timestamp>"}
```

`status.json` holds the detailed summary, artifact index, check results, and issues. On receiving the notification, Main trusts the Worker's status claim by default and updates `state.md`; extra checks are added only for high-risk tasks or anomalies. Workers never write `state.md`, and no longer produce long `State_Patch` or `result_digest` fields. Status files must be written atomically (temp file, flush, fsync, `os.replace`).

### Parallel Isolation & Integration

Parallel Executors each use `<task_folder>/artifacts/<subtask-id>/` or an independent work tree; they must not contend over the same tree. Only after all relevant Executors have completed and exited does the Integration node acquire exclusive modification rights over the integration scope, then runs cross-module interface, build, and regression checks.

### Dynamic Model Discovery & Per-Assignment Allocation

Main dynamically discovers available models from the OpenClaw configuration and allowlist, user-supplied model lists, catalog/metadata discovery, and targeted minimal probes. Each model receives a capability, cost, runtime, and compliance profile.

Allocation follows a per-Assignment demand vector (role, context, tooling, budget, privacy, etc.) — hard-filter first, then score. High-capability/high-cost models are reserved for high-leverage or high-difficulty nodes; lightweight models prioritize research, format validation, and low-risk execution, saving tokens and cost. Availability evidence (`configured_allowed`, `ready_marker`, `catalog_listed`, `targeted_probe`, `runtime_validated`) consists of parallel dimensions, not a linear authorization chain. Being "visible" does not mean "executable" — runtime acceptance must be proven by a real sub-Agent run.

### Two-Level Retry, Failure Taxonomy & Circuit Breaking

The counter key is `Task_ID + Subtask_ID + Stage + Root_Cause_Signature`. Level 1: up to 3 execution-chain retries (Attempt 1→4); if the 4th attempt still fails with the same root cause, the chain trips (`CIRCUIT_OPEN`) and the task is returned to Researcher. Level 2: Researcher provides up to 3 substantively different plans; after the 3rd revision still fails, the system enters `WAITING_USER`. Independent chains are never blocked.

Every failure receipt must carry a `failure_class` (`PROVIDER_RUNTIME` / `CONTEXT_OR_TIMEOUT` / `WORKDIR_ROUTING` / `TOOL_OR_SESSION` / `BUDGET_EXCEEDED` / `RECEIPT_PROTOCOL` / `SCOPE_VIOLATION` / `IMPLEMENTATION_DEFECT`), so Main routes accordingly (rematch / reduce-scope / fix routing / targeted fix / reject receipt / WAITING_USER) instead of treating every failure as a model problem.

### Judge & Completion Gate

Judge starts only after all required Executors and Debuggers pass, with no unresolved failures, blockers, or open circuits. Judge independently verifies deliverables, evidence, Assignment bindings, and security boundaries. The verdict is either `PASS` or `REJECTED`.

After Judge `PASS`, Main atomically and idempotently archives `state.md` to `<workspace>/history/<task-id>/`, updates `MAM_state.md` long-term memory, resets active state, and reports completion — no routine user confirmation required. Destructive/irreversible/external/privacy-sensitive operations still require user consent.

### MAM (Cross-Task Long-Term Memory)

`<task_folder>/MAM_state.md` retains only cross-task-valid information: project overview, active principles, boundaries, key decisions, recent changes, acceptance evidence, risks, and next starting point. It is updated at most once per Task, only after Judge `PASS` and before archiving, with a mandatory readback verification. MAM must not contain full DAG copies, scheduling logs, session data, or credentials.

### Lifecycle States

```
INIT → TRIAGED → DISPATCHING → RUNNING → VERIFYING → JUDGING → ARCHIVING → COMPLETED
```

Side states: `WAITING_USER`, `RETRYING`, `RECOVERING`, `CIRCUIT_OPEN`, `FAIL`

---

## 🤝 Contributing

We welcome contributions to the Matrix Protocol! Whether it's optimizing prompt efficiency, refining the `state.md` structure, or adding new specialized roles, feel free to open a PR.

---

## 📄 License

This project is licensed under the **MIT License**.

---
**Engineered for the future of Autonomous Collaboration.**
