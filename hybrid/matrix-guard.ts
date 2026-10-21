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
 *  - bash: no `openclaw` except `openclaw infer web search|fetch`; no nested `pi`;
 *    no redirections into protected paths; web access only when MX_WEB=1
 *
 * bash checks are best-effort text matching, not a sandbox.
 */
import * as path from "node:path";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const ROLE = process.env.MX_ROLE ?? "";
const NODE_DIR = process.env.MX_NODE_DIR ? path.resolve(process.env.MX_NODE_DIR) : "";
const TASK_FOLDER = process.env.MX_TASK_FOLDER ? path.resolve(process.env.MX_TASK_FOLDER) : "";
const WEB = process.env.MX_WEB === "1";
const MX_HOME = process.env.MX_HOME ? path.resolve(process.env.MX_HOME) : "";
const PROTECTED_DIRS = [MX_HOME, process.env.MX_SKILL, process.env.MX_RUNTIME, process.env.MX_MEMORY]
	.filter((d): d is string => !!d)
	.map((d) => path.resolve(d));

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

function checkPath(raw: string, cwd: string): string | undefined {
	const p = path.resolve(cwd, raw);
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

const PROTECTED_WORDS = /(\bstate\.md\b|\bMAM\.md\b|\bdecisions\.md\b|\bbrief\.md\b|\/runtime\/contracts\b|\/memory\/)/;

/** Remove heredoc bodies that are written to files (cat > f <<EOF ... EOF), so file *content*
 *  mentioning commands does not trigger false positives. Heredocs fed to shells are kept. */
function stripDataHeredocs(cmd: string): string {
	return cmd.replace(/(^|\n)([^\n]*?)<<-?\s*(['"]?)(\w+)\3([^\n]*)\n[\s\S]*?\n\4(?=\n|$)/g,
		(m, pre, head, _q, _tag, tail) =>
			/\b(bash|sh|zsh|python3?|node)\b/.test(head + tail) ? m : `${pre}${head}<<HEREDOC${tail}`);
}

function checkBash(cmd: string): string | undefined {
	const c = stripDataHeredocs(cmd.replace(/\\\n/g, " "));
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
		if (PROTECTED_WORDS.test(w)) return "Matrix guard: bash may not modify state.md, brief, contracts or memory";
		if (NODE_DIR && !w.includes(NODE_DIR) && PROTECTED_DIRS.some((d) => w.includes(d)))
			return "Matrix guard: bash may not modify Matrix files outside your node directory";
	}
	return undefined;
}

export default function (pi: ExtensionAPI) {
	if (!ROLE) return;

	pi.on("tool_call", async (event, ctx) => {
		const cwd = ctx.cwd ?? process.cwd();
		if (event.toolName === "write" || event.toolName === "edit") {
			const p = (event.input as { path?: string }).path ?? "";
			const reason = checkPath(p, cwd);
			if (reason) return { block: true, reason };
		}
		if (event.toolName === "bash") {
			const reason = checkBash(String((event.input as { command?: string }).command ?? ""));
			if (reason) return { block: true, reason };
		}
		return undefined;
	});
}
