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
Object.assign(process.env, { MX_HOME: H, MX_SKILL: SKILL, MX_ROLE: "dbg", MX_NODE_DIR: N, MX_TASK_FOLDER: PROJ,
  MX_RUNTIME: path.join(H, "runtime"), MX_MEMORY: path.join(H, "memory"), MX_WEB: "0", MX_ALLOWED: "" });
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
  ["bash", { command: `cat ${H}/runtime/state.md` }, false],
];
let bad = 0;
for (const [toolName, input, expectBlock] of cases) {
  const r = await h({ toolName, input }, { cwd: PROJ });
  const blocked = !!r?.block;
  if (blocked !== expectBlock) bad++;
  console.log(blocked === expectBlock ? "ok  " : "FAIL", blocked ? "BLOCK" : "allow", toolName, JSON.stringify(input).slice(0, 70));
}
console.log(bad ? `${bad} FAILED` : "all ok");
process.exit(bad ? 1 : 0);
