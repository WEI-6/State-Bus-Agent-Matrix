# matrix-hybrid — OpenClaw skill

OpenClaw's `main` agent orchestrates and talks to the user; every subtask (research, review, environment probe, implementation, verification, final judgment) runs as a parallel **pi** worker, visible live in one tmux window.

This folder **is** the skill package: it is published to ClawHub as-is and is also the source in the GitHub repository (`hybrid/`). Design: `Architecture_hybrid.md` in the repository.

## Install

From ClawHub:
```bash
openclaw skills install @<owner>/matrix-hybrid --agent main
```
then, in a new `main` session, say "set up matrix-hybrid". The skill's first-use check runs `bin/mx-doctor --quick` and, with your consent, follows `SETUP.md` (installs pi and tmux if needed, reuses your model credentials, writes a short triage rule into `main`'s `AGENTS.md`, tests everything).

From the source repository: tell OpenClaw "请读取 `<repo>/SETUP_hybrid.md`，按其中的协议为我安装并配置 Matrix-Hybrid。"

Requirements: Linux or macOS, Node ≥ 22.19, Python ≥ 3.8 (+ beautifulsoup4 recommended), git, tmux (live view), an OpenClaw web search provider. pi (`@earendil-works/pi-coding-agent`) is installed by the setup.

## Layout: code here, data elsewhere

| Where | What | Changed by |
|---|---|---|
| this folder (`{baseDir}`) | `SKILL.md`, `SETUP.md`, `agents-snippet.md`, `bin/`, `prompts/pi/`, `matrix-guard.ts`, `tests/`, `roles.example.json` | `openclaw skills install/update` only — never written at runtime |
| `~/.openclaw/matrix-hybrid/` (`$MX_HOME`) | `roles.json`, `runtime/` (current task), `memory/` (MAM.md, decisions.md), `history/` (finished `state.md`, 7 days), `.locks/`, `setup-state.json` | Matrix at runtime; kept across skill updates |

## Contents
| Path | Purpose |
|---|---|
| `SKILL.md` | Orchestration protocol for `main` (triage, phases, task decomposition and work orders, dispatch, rendezvous, failure routing, single-copy file rules) |
| `SETUP.md` | Installation protocol executed by `main` |
| `agents-snippet.md` + `bin/mx-agents-md` | Always-loaded triage block for `main`'s `AGENTS.md` (marked, idempotent, one backup) |
| `bin/mx-task` | Start / show / clear the runtime workspace; saves finished `state.md` to `history/`, prunes after 7 days |
| `bin/mx-pi-run` | Start one pi worker: role prompt, tools, model, guard, timeout, concurrency slot (max 8), tmux pane; writes/synthesizes `status.json` (recovers an un-renamed `.status.tmp`; flags `report_only` when only report.md exists) |
| `bin/mx-job-run` | Run a frozen `job.sh` without an LLM; sha256 integrity check; `--detach` survives Gateway restarts |
| `bin/mx-view-render` | Readable tmux pane from pi's JSON event stream |
| `bin/mx-web-search` / `bin/mx-web-fetch` | Web access for workers through `openclaw infer web search` / HTTP fetch |
| `bin/mx-setup-pi-provider` | Reuse an OpenClaw model provider in pi; the key goes to `~/.pi/agent/auth.json` (0600) and is never printed |
| `bin/mx-doctor` | Self-check (`--quick`, `--full [--agent main]`) |
| `matrix-guard.ts` | pi extension: write scope; Matrix read scope (only `state.md`, own node dir, `Inputs`); 300 s timeout on every bash call; no nested pi, no `openclaw` except web search/fetch, web only when granted |
| `tests/guard-test.mjs` | Offline guard rule test (write, read and bash cases) |
| `prompts/pi/*.md` | Worker prompts: shared rules, web rules, res / review / probe / exe / dbg / judge |
| `roles.example.json` | Role registry template (prompt, tools, model, web, timeout per role) |

## Security notes (what this skill does on your machine)
- Runs local scripts via `exec` and starts `pi` processes in the background (at most 8 at once).
- During setup, with your confirmation: may install packages (`tmux`, `pi`), copy your OpenClaw model API key into pi's `auth.json` (never printed or logged), add a marked block to `main`'s `AGENTS.md` (one `.bak-mx` backup), and add desktop variables to the Gateway service for the optional popup window.
- Workers are confined by `matrix-guard.ts`; they cannot start OpenClaw agents or other pi processes, and of the Matrix files they can read only `state.md`, their own node directory and the inputs Main lists in their work order.

## Division of labour
`main` decomposes: it splits the job into nodes and writes each node a detailed, self-contained work order (`runtime/nodes/<id>/task.md`: goal, background, facts, contract text, input files, scope, acceptance). `state.md` is the shared blackboard: summary, flow and progress only. pi workers execute their work order; they do not gather Matrix context themselves.
- Uninstall: say "uninstall matrix-hybrid" to `main` (see `SETUP.md` §8).

## Manual smoke test
```bash
S=<skill folder>                                     # e.g. ~/.openclaw/workspace/skills/matrix-hybrid
mkdir -p /tmp/demo && cd /tmp/demo && git init -q
$S/bin/mx-task new t1 /tmp/demo                      # prints the runtime path
R=~/.openclaw/matrix-hybrid/runtime; mkdir -p $R/nodes/EXE-1
printf 'Goal: create hello.py printing "hi"\nAllowed scope: hello.py\nAcceptance: python3 hello.py prints hi\n' > $R/nodes/EXE-1/task.md
$S/bin/mx-pi-run EXE-1 exe 1                         # → MX_DONE t1 EXE-1 1 PASS NONE
node $S/tests/guard-test.mjs                         # guard rules, offline
```

## Publishing (maintainers)
Source of truth is the GitHub repository; ClawHub receives versioned copies of this folder.
```bash
npm i -g clawhub && clawhub login                     # once
clawhub skill publish ./hybrid --slug matrix-hybrid --version <x.y.z> \
  --source-repo <owner>/<repo> --source-commit "$(git rev-parse HEAD)" --source-path hybrid \
  --changelog "<what changed>"
```
Or push a tag `skill-v<x.y.z>`: the workflow `.github/workflows/publish-skill.yml` publishes automatically (needs the repository secret `CLAWHUB_TOKEN`). `.clawhubignore` keeps caches out of the bundle.
