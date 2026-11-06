/**
 * Matrix-Hybrid guard extension for pi workers (Architecture_hybrid.md §6.5).
 *
 * Loaded explicitly by mx-pi-run with `-e`. Inactive unless MX_ROLE is set, so it never
 * affects normal interactive pi use.
 *
 * Enforces:
 *  - write/edit only inside the node directory, plus `Allowed scope` for the exe role
 *  - no writes anywhere under the Matrix data dir (MX_HOME: runtime/state.md, brief, contracts,
 *    other nodes, memory/) or the skill dir (MX_SKILL: scripts, prompts), except the worker's
 *    own node directory
 *  - reads (read/grep/find/ls and paths named in bash) inside MX_HOME / MX_SKILL only for:
 *    runtime/state.md (read-only blackboard), the own node directory, and the paths Main listed
 *    under `Inputs` in task.md (MX_INPUTS, ':'-separated). Project files are not restricted.
 *  - bash: no `openclaw` except `openclaw infer web search|fetch`; no nested `pi`;
 *    no redirections into protected paths; web access only when MX_WEB=1
 *  - bash timeout: every bash call gets `timeout` <= MX_BASH_TIMEOUT (default 300 s), so one hung
 *    command cannot stall the node; longer work must be a JOB (job.sh run by mx-job-run)
 *
 * bash checks are best-effort text matching, not a sandbox.
 */
import * as os from "node:os";
import * as path from "node:path";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const ROLE = process.env.MX_ROLE ?? "";
const NODE_DIR = process.env.MX_NODE_DIR ? path.resolve(process.env.MX_NODE_DIR) : "";
const TASK_FOLDER = process.env.MX_TASK_FOLDER ? path.resolve(process.env.MX_TASK_FOLDER) : "";
const WEB = process.env.MX_WEB === "1";
const MX_HOME = process.env.MX_HOME ? path.resolve(process.env.MX_HOME) : "";
const MX_RUNTIME = process.env.MX_RUNTIME ? path.resolve(process.env.MX_RUNTIME) : MX_HOME ? path.join(MX_HOME, "runtime") : "";
const STATE_MD = MX_RUNTIME ? path.join(MX_RUNTIME, "state.md") : "";
const PROTECTED_DIRS = [MX_HOME, process.env.MX_SKILL, process.env.MX_RUNTIME, process.env.MX_MEMORY]
	.filter((d): d is string => !!d)
	.map((d) => path.resolve(d));
const BASH_TIMEOUT = Math.max(10, Number(process.env.MX_BASH_TIMEOUT) || 300);
const INPUTS = (process.env.MX_INPUTS ?? "")
	.split(":")
	.map((s) => s.trim())
	.filter(Boolean)
	.map((s) => path.resolve(TASK_FOLDER || process.cwd(), s));

function parseAllowed(raw: string | undefined): string[] {
	if (!raw) return [];
	return raw
		.split(/[,;]|\s+/)
		.map((s) => s.trim().replace(/^`|`$/g, ""))
		.filter((s) => s && !/^(none|n\/a|-)$/i.test(s))
		.map((s) => s.replace(/\/\*\*?$/, "").replace(/\/$/, ""))
		.map((s) => path.resolve(TASK_FOLDER || process.cwd(), s));
}
const ALLOWED = ROLE === "exe" ? parseAllowed(process.env.MX_ALLOWED) : [];

function inside(p: string, dir: string): boolean {
	if (!dir) return false;
	const rel = path.relative(dir, p);
	return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
}

function expandHome(p: string): string {
	return p === "~" || p.startsWith("~/") ? path.join(os.homedir(), p.slice(1)) : p;
}

function checkPath(raw: string, cwd: string): string | undefined {
	const p = path.resolve(cwd, expandHome(raw));
	if (NODE_DIR && inside(p, NODE_DIR)) return undefined;
	if (path.basename(p) === "state.md" || path.basename(p) === "MAM.md")
		return `Matrix guard: ${ROLE} may not write ${path.basename(p)} (only Main writes it)`;
	if (PROTECTED_DIRS.some((d) => inside(p, d)))
		return `Matrix guard: Matrix files are read-only for workers; write only in your node directory ${NODE_DIR}`;
	if (ROLE === "exe" && ALLOWED.some((d) => inside(p, d))) return undefined;
	return ROLE === "exe"
		? `Matrix guard: ${p} is outside Allowed scope (${process.env.MX_ALLOWED || "none"}) and your node directory`
		: `Matrix guard: role ${ROLE} may only write inside its node directory ${NODE_DIR}`;
}

const READ_DENIED =
	"is internal to Matrix. You may read only state.md, your node directory and the paths under `Inputs` in your work order; " +
	"everything else you need is already in your work order (if it is not, record an assumption or report BLOCKED / PLAN_INVALID).";

/** Read access to a single path (file or directory). */
function checkReadPath(raw: string, cwd: string): string | undefined {
	const p = path.resolve(cwd, expandHome(raw));
	if (!PROTECTED_DIRS.some((d) => inside(p, d))) return undefined; // project / system files: free
	if (STATE_MD && p === STATE_MD) return undefined;
	if (NODE_DIR && inside(p, NODE_DIR)) return undefined;
	if (INPUTS.some((d) => inside(p, d))) return undefined;
	return `Matrix guard: ${p} ${READ_DENIED}`;
}

/** Recursive search (grep/find) must not descend into Matrix dirs from an ancestor directory. */
function checkSearchRoot(raw: string, cwd: string): string | undefined {
	const r = checkReadPath(raw, cwd);
	if (r) return r;
	const p = path.resolve(cwd, expandHome(raw));
	const hit = PROTECTED_DIRS.find((d) => d !== p && inside(d, p) && !(NODE_DIR && inside(p, NODE_DIR)));
	return hit ? `Matrix guard: searching ${p} would descend into Matrix files (${hit}); search a narrower directory` : undefined;
}

const PROTECTED_WORDS = /(\bstate\.md\b|\bMAM\.md\b|\bdecisions\.md\b|\bbrief\.md\b|\/runtime\/contracts\b|\/memory\/)/;

/** Remove heredoc bodies that are written to files (cat > f <<EOF ... EOF), so file *content*
 *  mentioning commands does not trigger false positives. Heredocs fed to shells are kept. */
function stripDataHeredocs(cmd: string): string {
	return cmd.replace(/(^|\n)([^\n]*?)<<-?\s*(['"]?)(\w+)\3([^\n]*)\n[\s\S]*?\n\4(?=\n|$)/g,
		(m, pre, head, _q, _tag, tail) =>
			/\b(bash|sh|zsh|python3?|node)\b/.test(head + tail) ? m : `${pre}${head}<<HEREDOC${tail}`);
}

/** Replace $MX_* / ${MX_*} / $HOME by their values so path checks see real paths. */
function expandVars(cmd: string): string {
	return cmd.replace(/\$\{?(MX_[A-Z_]+|HOME)\}?/g, (m, name) => process.env[name] ?? m);
}

/** Path-like tokens in a bash command: absolute, ~/..., or relative paths climbing with ../ */
function bashPaths(cmd: string): string[] {
	return (cmd.match(/(?:^|[\s'"=:<>(`])((?:~|\.\.)?\/[^\s'"`;&|<>()*?]*)/g) ?? [])
		.map((m) => m.replace(/^[\s'"=:<>(`]/, ""))
		.filter((t) => t.length > 1 || t === "/")
		.map((t) => t.replace(/[,.]+$/, ""));
}

function checkBash(cmd: string, cwd: string): string | undefined {
	const c = expandVars(stripDataHeredocs(cmd.replace(/\\\n/g, " ")));
	// nested pi
	if (/(^|[;&|(`]|\$\(|\bexec\s|\bnohup\s|\btimeout\s+\S+\s)\s*pi(\s|$)/m.test(c) || /(^|[;&|()`\s])(npx\s+)?@earendil-works\/pi-coding-agent/.test(c))
		return "Matrix guard: pi workers may not start other pi processes";
	// openclaw: only `infer web search|fetch` (directly or via mx-web-*)
	const oc = c.match(/(^|[;&|()`\s])openclaw\b([^;&|`]*)/g) ?? [];
	for (const m of oc) {
		if (!/openclaw\s+(infer|capability)\s+web\s+(search|fetch)\b/.test(m))
			return "Matrix guard: only `openclaw infer web search|fetch` is allowed for pi workers";
	}
	if (!WEB && (/\bmx-web-(search|fetch)\b/.test(c) || oc.length > 0 || /\b(curl|wget)\b[^|;&]*https?:\/\//.test(c)))
		return `Matrix guard: role ${ROLE} has no web access for this node (ask Main to grant it in task.md)`;
	// writes into protected files via redirection / tee / mv / cp / rm / sed -i
	const writes = c.match(/(>>?|\btee\b(\s+-a)?|\b(mv|cp|rm|truncate|sed\s+-i)\b)[^;&|]*/g) ?? [];
	for (const w of writes) {
		const ws = NODE_DIR ? w.split(NODE_DIR).join("") : w; // own node dir is always fine
		if (PROTECTED_WORDS.test(ws)) return "Matrix guard: bash may not modify state.md, brief, contracts or memory";
		if (PROTECTED_DIRS.some((d) => ws.includes(d)))
			return "Matrix guard: bash may not modify Matrix files outside your node directory";
	}
	// reads: any path named in the command that points into Matrix dirs must be readable
	const recursive = /(^|[;&|(`\s])((e|f)?grep\s+[^;&|]*-[a-zA-Z]*[rR]|ls\s+[^;&|]*-[a-zA-Z]*R|(rg|find|du|tree)\b)/.test(c);
	for (const t of bashPaths(c)) {
		const r = recursive ? checkSearchRoot(t, cwd) : checkReadPath(t, cwd);
		if (r) return r;
	}
	return undefined;
}

export default function (pi: ExtensionAPI) {
	if (!ROLE) return;

	pi.on("tool_call", async (event, ctx) => {
		const cwd = ctx.cwd ?? process.cwd();
		const input = event.input as { path?: string; command?: string };
		if (event.toolName === "write" || event.toolName === "edit") {
			const reason = checkPath(input.path ?? "", cwd);
			if (reason) return { block: true, reason };
		}
		if (event.toolName === "read") {
			const reason = checkReadPath(input.path ?? "", cwd);
			if (reason) return { block: true, reason };
		}
		if (event.toolName === "ls") {
			const reason = checkReadPath(input.path || ".", cwd);
			if (reason) return { block: true, reason };
		}
		if (event.toolName === "grep" || event.toolName === "find") {
			const reason = checkSearchRoot(input.path || ".", cwd);
			if (reason) return { block: true, reason };
		}
		if (event.toolName === "bash") {
			const reason = checkBash(String(input.command ?? ""), cwd);
			if (reason) return { block: true, reason };
			const t = (input as { timeout?: number }).timeout;
			if (!(typeof t === "number" && t > 0 && t <= BASH_TIMEOUT)) (input as { timeout?: number }).timeout = BASH_TIMEOUT;
		}
		return undefined;
	});
}
