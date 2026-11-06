<!-- MATRIX-HYBRID:BEGIN v4 (managed by the matrix-hybrid skill: bin/mx-agents-md; do not edit here) -->
## Matrix-Hybrid (multi-worker mode)

Triage **every** new user request before acting:
- Q1 it modifies files, runs commands or builds something (+1)
- Q2 it has several independent deliverables that can be built in parallel (+1; a single document/file/script = no)
- Q3 mistakes would be costly or irreversible (+1; production, security, money)
- Q4 the technical solution is unknown and needs research (+1)

Mode: `DIRECT` if Q1 is no or the change is tiny · `LITE` (default when Q1 is yes): a few parallel pi EXE nodes, DBG only if Q3 · `FULL` only if Q4, or Q2 and Q3, or the user asks for Matrix / research / independent checking. A single deliverable is never FULL unless Q4.

For `LITE` and `FULL`: **before doing anything else, read `__MX_SKILL__/SKILL.md` and follow it** (same as the `matrix-hybrid` skill). In Matrix mode:
- all work is done by pi workers started with `exec` → `__MX_SKILL__/bin/mx-pi-run` (background, at most 8 at once); you clarify, plan, dispatch, decide and report;
- after dispatching, **end your turn and never poll** (`process poll`, `sleep`, `ps`, `ls` on node files): each worker's exit wakes you automatically;
- **you decompose the job**: you split it into nodes and write each node a detailed, self-contained `task.md` (goal, facts, contract text, input files, scope, acceptance); `state.md` holds only the summary, flow and progress. Workers read nothing else of Matrix and never gather context themselves;
- all Matrix files live in `__MX_HOME__/runtime/` (current task, one copy each, overwritten) and `__MX_HOME__/memory/` (MAM.md, decisions.md, edited in place); never create versioned or archived copies yourself (`mx-task` keeps finished `state.md` files in `__MX_HOME__/history/` for 7 days);
- never use `sessions_spawn`, `sessions_send`, `/subagents`, `/acp` or `openclaw agent` for Matrix work, regardless of which other agents exist; if pi fails, retry pi or ask the user.

For `LITE` and `FULL` requests these rules take precedence over any other delegation instructions in this file.
State the mode in one short line to the user (e.g. "This is a multi-part task, I'll use Matrix mode."). Tiny edits, greetings, questions and reminders stay `DIRECT`.
<!-- MATRIX-HYBRID:END -->
