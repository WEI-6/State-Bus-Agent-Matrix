// Offline test of matrix-guard.ts (no model calls).
// Usage: node tests/guard-test.mjs   (MX_HOME defaults to ~/.openclaw/matrix-hybrid; uses pi's bundled jiti)
import { execSync } from "node:child_process";
import * as os from "node:os";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
const piRoot = path.join(execSync("npm root -g").toString().trim(), "@earendil-works/pi-coding-agent");
const { createJiti } = await import(path.join(piRoot, "node_modules/jiti/lib/jiti.mjs"));
const SKILL = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const H = process.env.MX_HOME || path.join(process.env.OPENCLAW_STATE_DIR || path.join(os.homedir(), ".openclaw"), "matrix-hybrid");
const N = path.join(H, "runtime/nodes/GUARD-TEST");
const PROJ = "/tmp/mx-guard-test-project";
const UP = path.join(H, "runtime/nodes/EXE-UP");   // upstream node handed over via Inputs
Object.assign(process.env, { MX_HOME: H, MX_SKILL: SKILL, MX_ROLE: "dbg", MX_NODE_DIR: N, MX_TASK_FOLDER: PROJ,
  MX_RUNTIME: path.join(H, "runtime"), MX_MEMORY: path.join(H, "memory"), MX_WEB: "0", MX_ALLOWED: "",
  MX_INPUTS: `${UP}/report.md:${PROJ}/src` });
const jiti = createJiti(import.meta.url);
const mod = await jiti.import(path.join(SKILL, "matrix-guard.ts"));
let h; mod.default({ on: (_e, fn) => { h = fn; } });
const cases = [
  ["write", { path: `${H}/runtime/state.md` }, true],
  ["write", { path: `${H}/memory/MAM.md` }, true],
  ["write", { path: `${H}/memory/decisions.md` }, true],
  ["write", { path: `${H}/runtime/nodes/OTHER/report.md` }, true],
  ["write", { path: `${H}/runtime/contracts/api.md` }, true],
  ["write", { path: `${H}/roles.json` }, true],
  ["write", { path: `${SKILL}/prompts/pi/exe.md` }, true],
  ["bash", { command: `echo x >> ${SKILL}/bin/mx-pi-run` }, true],
  ["write", { path: `${PROJ}/hack.py` }, true],
  ["bash", { command: `echo x > ${H}/runtime/brief.md` }, true],
  ["bash", { command: `cp a ${H}/runtime/nodes/OTHER/x` }, true],
  ["bash", { command: `pi -p hi` }, true],
  ["write", { path: `${N}/report.md` }, false],
  ["write", { path: `${N}/scratch/a.txt` }, false],
  ["bash", { command: `echo ok > ${N}/scratch/b.txt` }, false],
  // reads: only state.md, own node dir, Inputs; project files free
  ["bash", { command: `cat ${H}/runtime/state.md` }, false],
  ["read", { path: `${H}/runtime/state.md` }, false],
  ["read", { path: `${N}/task.md` }, false],
  ["read", { path: `${UP}/report.md` }, false],
  ["read", { path: `${PROJ}/src/app.py` }, false],
  ["read", { path: "/etc/os-release" }, false],
  ["ls", {}, false],
  ["grep", { pattern: "foo", path: `${PROJ}/src` }, false],
  ["bash", { command: `cat $MX_NODE_DIR/task.md && ls ${PROJ}` }, false],
  ["bash", { command: `grep -rn foo ${PROJ}/src` }, false],
  ["read", { path: `${H}/runtime/brief.md` }, true],
  ["read", { path: `${H}/runtime/contracts/api.md` }, true],
  ["read", { path: `${H}/memory/decisions.md` }, true],
  ["read", { path: `${H}/roles.json` }, true],
  ["read", { path: `${UP}/task.md` }, true],
  ["read", { path: `${SKILL}/SKILL.md` }, true],
  ["ls", { path: `${H}/runtime` }, true],
  ["ls", { path: `${H}/runtime/nodes` }, true],
  ["find", { pattern: "*.md", path: H }, true],
  ["grep", { pattern: "x", path: path.dirname(H) }, true],
  ["bash", { command: `cat ${H}/runtime/brief.md` }, true],
  ["bash", { command: `ls $MX_RUNTIME/nodes` }, true],
  ["bash", { command: `cat $MX_MEMORY/MAM.md` }, true],
  ["bash", { command: `cat ${SKILL}/SKILL.md` }, true],
  ["bash", { command: `grep -rn x ${path.dirname(H)}` }, true],
];
let bad = 0;
// bash timeout injection
for (const [inp, want] of [[{ command: "ls" }, 300], [{ command: "ls", timeout: 9999 }, 300], [{ command: "ls", timeout: 20 }, 20]]) {
  await h({ toolName: "bash", input: inp }, { cwd: PROJ });
  const ok = inp.timeout === want; if (!ok) bad++;
  console.log(ok ? "ok  " : "FAIL", "bash timeout ->", inp.timeout, "(want", want + ")");
}
for (const [toolName, input, expectBlock] of cases) {
  const r = await h({ toolName, input }, { cwd: PROJ });
  const blocked = !!r?.block;
  if (blocked !== expectBlock) bad++;
  console.log(blocked === expectBlock ? "ok  " : "FAIL", blocked ? "BLOCK" : "allow", toolName, JSON.stringify(input).slice(0, 70));
}
console.log(bad ? `${bad} FAILED` : "all ok");
process.exit(bad ? 1 : 0);
