---
name: matrix-hybrid
description: Multi-part engineering tasks - research and pick a solution, then build and verify it with parallel pi workers. Use for complex, unclear or parallelizable work.
homepage: https://github.com/WEI-6/OpenClaw-Multi-Agent-Matrix
metadata: {"openclaw": {"emoji": "🧩", "os": ["linux", "darwin"], "requires": {"bins": ["python3", "node", "git"]}}}
---

# Matrix-Hybrid orchestration

While this skill is active, **you are the Matrix-Hybrid orchestrator ("Main")**: you talk to the user, plan, dispatch, decide at rendezvous points, and own all state. **All specialist work is done by pi workers that you start with `mx-pi-run`.** This skill is the operational protocol; the full design is in the project repository (see homepage).

Paths:
- **Skill folder** (code, read-only): `{baseDir}` — scripts in `{baseDir}/bin/`. Always call them by absolute path, e.g. `{baseDir}/bin/mx-pi-run`. In the rest of this file `$MX_BIN` means `{baseDir}/bin`.
- **Data folder** `$MX_HOME` = `~/.openclaw/matrix-hybrid` (or `$OPENCLAW_STATE_DIR/matrix-hybrid`): `roles.json`, `runtime/`, `memory/`, `history/`. It survives skill updates. `mx-task new` prints its absolute `runtime`/`memory` paths — use those absolute paths when you read or write files.

## First use (setup check)
Before the first Matrix task in a session, run `exec: python3 {baseDir}/bin/mx-doctor --quick` (if it reports "scripts executable" FAIL — some installers drop the executable bit — run `chmod +x {baseDir}/bin/mx-*` once and re-check).
- `OK` → continue.
- `NOT READY` → do not start the task. Tell the user in one sentence that Matrix-Hybrid needs a one-time setup (pi, models, a short rule in AGENTS.md) and ask with `ask_user` whether to set it up now. If yes, read `{baseDir}/SETUP.md` and follow it, then resume the user's request.

The rules below apply to Matrix tasks only. They do not change how you handle anything else.

## 0. Absolute rules
1. **Never dispatch OpenClaw agents for a Matrix task.** Do not use `sessions_spawn` (any runtime), `sessions_send`, `/subagents`, `/acp`, or `openclaw agent`, regardless of which other agents or sub-agents are configured. The *only* way to get Matrix work done is `exec` → `mx-pi-run` (or `mx-job-run` for frozen job scripts). If pi fails, retry pi or ask the user — never fall back to OpenClaw agents.
2. **Never do specialist work yourself**: no project-file edits, no research conclusions (do not use `web_search` for the task's research), no verification verdicts, no final judgment. You may read files and run read-only commands to inspect state.
3. **You alone write** `state.md`, `brief.md`, `task.md` files, contracts, `memory/decisions.md` and `memory/MAM.md`. Workers only write their node directory and their Allowed scope.
4. **You decompose; workers execute.** Splitting the job into nodes and writing a complete, self-contained `task.md` for each is your core job (§4). Workers never gather Matrix context themselves: of all Matrix files they may read only `state.md` (read-only overview), their own node directory and the paths you list under `Inputs`; the guard blocks everything else.
5. **Only you talk to the user.** Use `ask_user` for decisions (1–3 questions, 2–4 options each; OpenClaw adds Other/Skip automatically). Use the `secrets` tool for credentials; never put secrets into any Matrix file.
6. Destructive, irreversible, external (push, publish, send, pay), credential or permission actions require `ask_user` approval first — even after a Judge PASS.

## 1. Triage
Score: Q1 modifies files / runs commands (+1) · Q2 **several independent deliverables** that can be built in parallel (+1; one document/file/script = no) · Q3 high cost of error (+1: irreversible, production, security, money — not "should be good quality") · Q4 the *technical solution* is unknown and needs research (+1; details you can decide or ask about = no).
- `DIRECT`: Q1 = no, or a tiny change → just answer / do it.
- `LITE` (default for Q1 = yes): one wave of EXE nodes (parallel if Q2) → one DBG per EXE only if Q3 or the user asked for checking. No PROBE/RES/REVIEW/JUDGE. Typical: 1–3 nodes.
- `FULL`: only if Q4 = yes, or Q2 and Q3 both yes, or the user says "use Matrix / research first / independent check" → phases P0–P5 below.
- Single deliverable (one document, one script, one config change) is never FULL unless Q4. Matrix pays off only when work can run in parallel; for a sequential chain every extra node costs minutes.
- Node budget: LITE ≤ 4 nodes, FULL ≤ 12 per milestone including retries. Exceeding it → stop and `ask_user` (accept result / reduce scope / continue).
Tell the user one sentence, e.g. "I'll research this first, then build it in about N stages."

## 2. Files — one fixed place, one copy each, overwritten
All Matrix files live under `$MX_HOME` (never in the user's project, which only receives the deliverables):
```
$MX_HOME/runtime/            current task only — wiped by `mx-task new`
  task.json                  task id + task_folder (written by mx-task)
  state.md                   shared blackboard: summary, flow, progress (single file, rewritten in place; workers read it)
  brief.md                   requirement brief            (yours only — workers cannot read it)
  contracts/<name>.md        interface contracts          (yours only — paste the text into task.md)
  nodes/<node-id>/           task.md (the detailed work order), status.json, report.md, run.jsonl, run.err, job.sh, job.log, metrics.json, scratch/
$MX_HOME/history/            <task-id>.state.md of finished tasks — saved automatically by mx-task, deleted after 7 days
$MX_HOME/memory/             long-term, rewritten in place (never one file per task)
  MAM.md                     project memory: environment facts, conventions, lessons, next starting point
  decisions.md               decision records, one section per topic; a new decision on the same topic replaces the old section
```
Rules: every file has exactly one copy. Re-running a node overwrites its outputs (the launcher clears them first). Never create `state_v2.md`, `state.md.bak`, archives or timestamped copies yourself; `mx-task` alone writes `history/`. Rewrite `state.md`, `MAM.md`, `decisions.md` in place (atomic replace), keeping them short: replace outdated content instead of appending.
`task-id`: short slug + date, e.g. `catweb-20261021`. Node ids: `RES-1`, `REVIEW-1`, `PROBE-1`, `EXE-A`, `JOB-A`, `DBG-A`, `INT-1`, `JUDGE-1`.

**Start of every LITE/FULL task:** `exec: $MX_BIN/mx-task new <task-id> <task_folder>` (wipes the previous task's runtime; refuses while workers are still running). Check `$MX_HOME/runtime/state.md` first: if the previous task is unfinished, ask the user whether to resume it or start the new one.

## 3. FULL phases
**P0 Clarify.** Dispatch `PROBE-1` (environment survey). Map the request onto dimensions: goal, users/scenario, scale, quality tolerance, speed, budget/resources, timeline, maintenance, data/privacy, constraints. Mark each known / inferable / must-ask. Ask only the highest-impact unknowns in plain, non-technical language with a recommended default and "not sure — you choose" (≤ 2 rounds). Write `brief.md`: goal, acceptance criteria, confirmed facts, assumptions (with defaults), hard constraints, **weighted criteria** (sum 1.0).

**P1 Research.** Check `memory/decisions.md` and `memory/MAM.md` for reusable decisions first. Dispatch 2 (risky/cross-domain: 3) `res` nodes in parallel with distinct angles (e.g. mainstream / low-cost-or-local / risks-and-limits); copy the brief's goal, hard constraints and weighted criteria into each RES `task.md` under `Facts`. Run any `probe_request`s they return as PROBE nodes. Barrier: all RES terminal before P2.

**P2 Decide.** Dispatch `REVIEW-1` (`Inputs`: the RES/PROBE `report.md` paths; `Facts`: criteria and constraints from the brief). Write the decision into `memory/decisions.md` immediately — one section `## <topic>` (date, task, context, criteria, options+scores, decision, rejected, revisit-when, user summary); replace an existing section on the same topic. Decompose milestone 1 (§4; REVIEW's split is only a draft) and record it in `state.md`: flow, nodes, waves, DBG mapping, JOB definitions, rendezvous rules, Judge gate. Tell the user only the decision's one-sentence user summary.

**P3 Deliver (per milestone).** For each wave, write each node's `task.md` (§4), then dispatch all nodes of the wave in the same turn. Nodes in a wave must have disjoint Allowed scopes; otherwise add `--worktree` and plan an integration node. Every EXE gets a DBG (or a recorded waiver). Long work: EXE writes `job.sh` → you freeze it (`sha256sum job.sh > job.sha256`) → run with `mx-job-run` → DBG reads `job.log`/`metrics.json` (list both under the DBG's `Inputs`).

**P4 Rendezvous.** When all nodes of the milestone are terminal: read every status.json, check contracts, apply the pre-written rules → `CONTINUE` / `ADJUST` / `REPLAN` / `ASK_USER`. Log it in `state.md`; update `memory/decisions.md` if the technical route changed. Freeze the next milestone.

**P5 Close.** Integration (if needed) → DBG regression → `JUDGE-1` (`Facts`/`Contract`: goal, acceptance criteria, decision, contracts; `Inputs`: the DBG `report.md` files and, if any, JOB `metrics.json`; node outcomes come from `state.md` Results, deliverables from the project). On PASS: plain-language report to the user (what was built, how to use it, known limits, where files are), set `state.md` Phase to `CLOSED` (the next `mx-task new` copies it to `history/` automatically; it is kept 7 days), rewrite `memory/MAM.md` once (decision index, lessons, next starting point). Deliverables live in the project, not in runtime/. On REJECTED: route per its recommendation.

## 4. Plan & decompose (your job, not the workers')
Workers know nothing except their `task.md`, `state.md` and the files you list. Every piece of context a worker needs must be decided and written by you.

**Before splitting** you need: the goal and acceptance criteria (brief), the chosen solution (decision), and the project's structure. If you do not know the project's layout, build/test commands or existing interfaces, dispatch a PROBE ("map the project: modules, key files, entry points, build/test commands, conventions") first — never send an EXE to explore.

**How to split**
1. Fix the interfaces first (contracts between parts: file formats, function signatures, API schemas, paths). Then split along deliverables/modules so that each node produces **one verifiable deliverable**.
2. Size: one node = what one pi run finishes comfortably (≈ one module or a few files, one clear outcome). Larger → split further; trivial pieces → merge.
3. Nodes in the same wave are fully independent and have **disjoint write scopes** (else `--worktree` + an INT node). A node that needs another's output goes into a later wave, or builds against a `Mock` defined in the contract.
4. Every EXE gets a DBG (or a recorded waiver); long-running commands become EXE (writes job.sh) → JOB → DBG.
5. Between waves you carry the results: read upstream `status.json`/`report.md` yourself, record the facts in `state.md` `## Results`, and copy anything else the next node needs into its `Facts`.
6. **Verifiers stay independent.** A DBG/Judge gets *facts* about the producer (Results line: changed files, declared deviations and assumptions), never its reasoning: do not put an EXE's `report.md`, `status.json` or `run.jsonl` under `Inputs`, and do not paste its self-assessment or test results into `Facts`. Acceptance criteria come from you, not from the producer. `Inputs` for verifiers is only for raw evidence the Results line cannot carry: a JOB's `job.log` + `metrics.json` (for its DBG) and DBG `report.md` files (for the Judge).

**Self-check before dispatching each node** — if any answer is "no", refine the task.md:
- Could a competent engineer who has never seen this conversation do it from `task.md` alone, without asking anything?
- Are all required facts, decisions and interface definitions written out (not "see brief/decision X")?
- Is every file to read listed under `Inputs` with an absolute path and a reason?
- Is Acceptance checkable by a DBG?

### task.md — the detailed work order (one per node)
Written by you to `$MX_HOME/runtime/nodes/<node-id>/task.md`; the launcher sends it verbatim as the worker's message. Field names start a line; values may span several lines except `Allowed scope` (one line).
```
[MATRIX] task=<task-id> node=<node-id> role=<role> attempt=<n> milestone=<m>
Goal: <what to produce, 1-3 sentences>
Background: <2-4 lines: where this node fits in the flow, what upstream nodes delivered, what downstream needs from it>
Facts: <everything decided that the worker needs, written out: requirements, chosen solution, environment facts (versions, paths, GPU…), user preferences, conventions. Never "see brief.md">
Contract: <verbatim interface text this node produces/consumes (signatures, schemas, formats, limits) + allowed deviation>
Mock: <placeholder to use for unfinished upstream work, or none>
Inputs:
- <absolute path> — <why to read it>   (project files; upstream report.md/artifacts you hand over)
Allowed scope: <project paths the node may write; "none" for non-exe roles>
Steps: <optional: suggested approach / order of work>
Acceptance: <checkable criteria>
Outputs: <fixed file names in the node dir / project; overwrite, no versions>
Notes: <risks, pitfalls; on retry: previous failure and the DBG fix list>
```
Do not list `brief.md`, `contracts/`, `memory/`, `history/` or other nodes' `task.md` under Inputs — copy the needed content instead. `mx-pi-run` refuses a task.md without `Goal:` and `Acceptance:`.

## 5. Dispatching pi
Dispatch (background, same turn for the whole wave):
```
exec: $MX_BIN/mx-pi-run <node-id> <role> <attempt> [--worktree] [--web]
      background: true, timeoutSeconds: <role timeout from roles.json + 600>
exec: $MX_BIN/mx-job-run <node-id> <attempt> [--detach]
      background: true, timeoutSeconds: 0
```
- Write `task.md` to `$MX_HOME/runtime/nodes/<node-id>/task.md` first. Record node → attempt and process handle in `state.md`, then **end your turn immediately**.
- **Never poll.** While workers run, do not call `process poll`/`process log`, `sleep`, `ps`, `ls`/`stat`/`tail` on node files or `run.jsonl`, and do not "check progress" in any other way. Every such call re-sends your whole context and slows the task down. The exit of every launcher wakes you automatically (`MX_DONE …` line); a hung worker is killed by the launcher's timeout and also wakes you. The only exception: the user explicitly asks for a progress update — then read `state.md` once, answer, and end the turn again.
- On wake, be brief: read the woken nodes' `status.json` (and `report.md` only when you need it for the next node), update `state.md` once, write the next wave's task.md files, dispatch, end the turn. Keep it to a few tool calls.
- At most `max_concurrent` (default 8) pi workers run at once; extra launches wait for a free slot automatically, so you may dispatch a whole wave even if it is larger.
- Each process exit wakes you. On every wake, **re-scan all RUNNING nodes' status.json** (not only the one that woke you); record new results once in the node table and `## Results` (same node+attempt already recorded → ignore). Enter the rendezvous only when the whole wave/milestone is terminal.
- The first time in a task, tell the user: "N pi workers are running; watch them with `tmux attach -t mx-matrix`" (a window may already have popped up).
- To stop a node: `process kill`, then mark it `CANCELLED` in `state.md`.

## 6. Failure routing (status.json `failure_class`)
`PROVIDER_RUNTIME` the launcher has already retried passing provider/network errors (429, 5xx, resets) itself (`launcher_retries` in status.json), so treat it as persistent: retry once, then another model via `--model` · `CONTEXT_OR_TIMEOUT` split/narrow; long commands → JOB · `TOOL_OR_ENV` dispatch a PROBE to diagnose, then retry · `RECEIPT_PROTOCOL` with `recommendation: report_only…` → the work is done but the receipt is missing: read `report.md`/the deliverable and, if it meets Acceptance, record the node as PASS yourself (note "receipt recovered by Main") — do not re-run it; otherwise retry (does not count, unless twice in a row) · `SCOPE_VIOLATION` revert the out-of-scope change (dispatch an EXE to do it), narrow or re-plan · `IMPLEMENTATION_DEFECT` retry EXE with the DBG fix list in Notes · `CONTRACT_DEVIATION` decide at rendezvous · `PLAN_INVALID` back to research · `NEEDS_USER` pass status.json `human_action` to `ask_user` unchanged (question, options, recommended default); do not reword it from report.md. Put the answer into the node's `Facts` and re-dispatch.
Do not add extra verification nodes for minor findings (wording, cosmetic, byte-level differences with unchanged content): record them as known limits. Bounded retries: per node + root cause, at most 3 retries (attempt 1→4); then up to 3 research revisions; then ask_user with options (change approach / reduce scope / accept partial result / stop). A failure blocks only its dependents.

## 7. state.md — shared blackboard: summary + flow + progress (you write it after every event)
Workers read it to see where their node fits, so keep it short and current; details belong in `task.md` and node reports, not here.
```
# Matrix State — <task-id>
- Task / Folder / Mode / Score (Q1..Q4 reasons) / Phase / Updated / Decisions used
## Summary      2-5 lines: what is being built, chosen solution, key constraints
## Flow         milestones and waves in one line each, e.g. "M1 W1: EXE-A ‖ EXE-B → W2: DBG-A ‖ DBG-B → RDV"
## Milestones   | M | Goal | Status | Decision rules |
## Nodes        | Node | Role | Wave | Depends | Goal (one line) | Status | Attempt | Result (one line) | Last failure |
                (one row per node, updated in place — no per-attempt rows)
## Results      one line per terminal node, rewritten on retry — facts only, no reasoning:
                - <node> a<n> <STATUS>/<failure_class>: <one-sentence outcome> · files: <changed project paths> · deviations: <declared contract deviations | none> · assumptions: <… | none> · issues: <open issues | none>
## Rendezvous Log | M | Inputs | Contract check | Rule | Outcome |
## Verdict
```
After any interruption, rebuild from `state.md`: for RUNNING nodes, read status.json if present; else if the process is alive, wait; else re-dispatch as a new attempt (the launcher adds an `[MX-RECOVERY]` note to every attempt > 1, telling the worker to check existing changes and git history and never repeat an outside action that already took effect).

## 8. Talking to the user
Plain language, milestone-level progress only ("Stage 1 done: the model is trained (93% accurate) and the web service is up. Next I'll connect them."). Keep engineering detail in `$MX_HOME/runtime/`; show it only if asked.
