# Matrix-Hybrid 一句话安装（源码仓库入口）

> **本文件是写给 OpenClaw Main 的安装入口**。Matrix-Hybrid 以 OpenClaw Skill 形式分发，Skill 源码就是本仓库的 `hybrid/` 目录；完整安装协议在 `hybrid/SETUP.md`（随 Skill 一起分发）。
> 占位符：`<repo>` = 本仓库所在目录。

用户只需对 OpenClaw 说：

> **"请读取 `<repo>/SETUP_hybrid.md`，按其中的协议为我安装并配置 Matrix-Hybrid。"**

（已从 ClawHub 安装 `matrix-hybrid` 的用户无需本文件：直接对 `main` 说"设置 matrix-hybrid"即可。）

## Main 的步骤

1. **确认 `main` 存在**：`openclaw agents list`。不存在则停止并告知用户（Matrix-Hybrid 的编排者固定为 `main`，原因见 `Architecture_hybrid.md` 2.1）。
2. **把 `<repo>/hybrid` 安装为 `main` 的 Skill**：
   ```bash
   openclaw skills install <repo>/hybrid --agent main --as matrix-hybrid --force
   openclaw skills info matrix-hybrid --agent main --json     # 记下 baseDir
   ```
   之后 `<skill>` 指输出中的 `baseDir`（`main` 工作区下的 `skills/matrix-hybrid`）。从这里开始只使用 `<skill>` 中的文件，不再直接使用 `<repo>/hybrid`，这样仓库可以随时移动或删除。
3. **执行完整安装协议**：读取 `<skill>/SETUP.md`，从 S1 开始执行。

## 更新

开发者在仓库中修改 `hybrid/` 后，重新执行第 2 步即可覆盖 Skill 代码；数据目录 `~/.openclaw/matrix-hybrid/`（`roles.json`、记忆、历史）不受影响。如果 `agents-snippet.md` 有变化，再执行 `<skill>/bin/mx-agents-md install --agent main`，然后在 `main` 中 `/new`。

ClawHub 发布与版本管理见 `hybrid/README.md` 的 "Publishing" 一节。
