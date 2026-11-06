"""Shared helpers for Matrix-Hybrid scripts. Python 3.8+, stdlib only."""
import datetime
import json
import os
import sys
import tempfile

# Two roots:
#   MX_SKILL  code: bin/, prompts/, matrix-guard.ts, tests/ -- the skill folder itself
#             (replaced by `openclaw skills update`; never written at runtime)
#   MX_HOME   data: roles.json, runtime/, memory/, history/, .locks/, setup-state.json
#             (default ~/.openclaw/matrix-hybrid; survives skill updates/reinstalls)
MX_SKILL = os.path.dirname(os.path.dirname(os.path.realpath(__file__)))
MX_HOME = os.path.realpath(os.path.expanduser(
    os.environ.get("MX_HOME") or os.path.join(os.environ.get("OPENCLAW_STATE_DIR") or "~/.openclaw", "matrix-hybrid")))
# Single, fixed location for all runtime files of the *current* task (overwritten per task).
RUNTIME = os.environ.get("MX_RUNTIME") or os.path.join(MX_HOME, "runtime")
# Single long-term memory file (rewritten in place, never appended per run).
MEMORY = os.environ.get("MX_MEMORY") or os.path.join(MX_HOME, "memory")
# state.md of finished tasks, one file per task, pruned after HISTORY_DAYS.
HISTORY = os.path.join(MX_HOME, "history")
HISTORY_DAYS = 7
# Fixed set of concurrency slot locks (max_concurrent files, reused).
LOCKS = os.path.join(MX_HOME, ".locks")
# One tmux session for the live view, reused across tasks.
VIEW_SESSION = "mx-matrix"


def now():
    return datetime.datetime.now().astimezone().isoformat(timespec="seconds")


def die(msg, code=2):
    print(f"mx: {msg}", file=sys.stderr)
    sys.exit(code)


def load_roles():
    path = os.path.join(MX_HOME, "roles.json")
    if not os.path.exists(path):
        die(f"roles.json not found at {path} (run the setup: {MX_SKILL}/SETUP.md)")
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def atomic_write_json(path, data):
    d = os.path.dirname(path)
    os.makedirs(d, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=d, prefix=".tmp-", suffix=".json")
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.flush()
        os.fsync(f.fileno())
    os.replace(tmp, path)


def read_json(path):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return None


def node_dir(node_id):
    return os.path.join(RUNTIME, "nodes", node_id)


def current_task():
    """Return the task record written by `mx-task new` (dict) or None."""
    return read_json(os.path.join(RUNTIME, "task.json"))


def synth_status(path, task_id, node_id, attempt, role, failure_class, summary):
    """Write a FAIL status on behalf of a worker that did not produce a valid one."""
    atomic_write_json(path, {
        "schema_version": "hybrid-1",
        "task_id": task_id,
        "node_id": node_id,
        "attempt": attempt,
        "role": role,
        "status": "FAIL",
        "failure_class": failure_class,
        "summary": summary,
        "artifacts": [],
        "metrics": {},
        "contract_check": [],
        "assumptions": [],
        "issues": [],
        "recommendation": "",
        "human_action": None,
        "updated_at": now(),
        "synthesized_by": "launcher",
    })


def valid_status(st, task_id, node_id, attempt):
    if not isinstance(st, dict):
        return False
    try:
        return (st.get("task_id") == task_id and st.get("node_id") == node_id
                and int(st.get("attempt", -1)) == int(attempt)
                and st.get("status") in ("PASS", "FAIL", "BLOCKED"))
    except (TypeError, ValueError):
        return False
