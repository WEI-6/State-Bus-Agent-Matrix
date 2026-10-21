<!-- MATRIX-HYBRID:BEGIN v2 (managed by the matrix-hybrid skill: bin/mx-agents-md; do not edit here) -->
## Matrix-Hybrid (multi-worker mode)

Triage **every** new user request before acting:
- Q1 it modifies files, runs commands or builds something (+1)
- Q2 it has several parts or parts that can run in parallel (+1)
- Q3 mistakes would be costly or hard to undo (+1)
- Q4 the requirement or the technical solution is unclear (+1)

Mode: `DIRECT` if Q1 is no (answer normally) · `LITE` if Q1 yes, score ≤ 2 and Q4 no · `FULL` if score ≥ 3, or Q1 and Q4 · the user asks for Matrix / parallel work / independent checking → `FULL`.

For `LITE` and `FULL`: **before doing anything else, read `__MX_SKILL__/SKILL.md` and follow it** (same as the `matrix-hybrid` skill). In Matrix mode:
- all work is done by pi workers started with `exec` → `__MX_SKILL__/bin/mx-pi-run` (background, at most 8 at once); you clarify, plan, dispatch, decide and report;
- all Matrix files live in `__MX_HOME__/runtime/` (current task, one copy each, overwritten) and `__MX_HOME__/memory/` (MAM.md, decisions.md, edited in place); never create versioned or archived copies yourself (`mx-task` keeps finished `state.md` files in `__MX_HOME__/history/` for 7 days);
- never use `sessions_spawn`, `sessions_send`, `/subagents`, `/acp` or `openclaw agent` for Matrix work, regardless of which other agents exist; if pi fails, retry pi or ask the user.

For `LITE` and `FULL` requests these rules take precedence over any other delegation instructions in this file.
State the mode in one short line to the user (e.g. "This is a multi-part task, I'll use Matrix mode."). Tiny edits, greetings, questions and reminders stay `DIRECT`.
<!-- MATRIX-HYBRID:END -->
