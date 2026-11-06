# Matrix-Hybrid 安装与配置协议 (SETUP v2.0，随 matrix-hybrid Skill 分发)

> **本文件是写给 OpenClaw Main 的可执行安装协议**，位于 matrix-hybrid Skill 文件夹内。完整设计见项目仓库的 `Architecture_hybrid.md`。
> Main 按本文件完成：依赖安装、pi 安装与模型配置、tmux 可视化、AGENTS.md 分流块、运行时验收。
> 文档只使用占位符：`<skill>`（本 Skill 文件夹，即 SKILL.md 中的 `{baseDir}`，例如 `<main 工作区>/skills/matrix-hybrid`）、`<mx-home>`（数据目录，默认 `~/.openclaw/matrix-hybrid`，若设置了 `OPENCLAW_STATE_DIR` 则为 `$OPENCLAW_STATE_DIR/matrix-hybrid`）、`<model-id>`、`<provider-id>`。
>
> **代码与数据分离**：`<skill>` 只放代码与提示词，由 `openclaw skills install/update` 管理，运行期不写入；`<mx-home>` 放 `roles.json`、`runtime/`、`memory/`、`history/`、`setup-state.json`，Skill 更新时保持不变。
>
> **与用户现有配置无关**：本协议不读取、不依赖、不修改用户已有的其它 Agent、子 Agent、ACP 或插件配置；Matrix-Hybrid 只使用 Skill 自带的文件与 `<mx-home>` 数据目录，并通过 Skill 约束 `main` 在 Matrix 任务中只调用 pi。
>
> **编排者固定为 OpenClaw 的 `main` Agent**（拥有完整的渠道、记忆、`ask_user`、`secrets` 与后台唤醒能力）。无论用户在哪个 Agent 中发出安装指令，Skill 都安装给 `main`；不询问、不新建 Agent。

---

## 0. 进入本协议的方式

1. **从 ClawHub 安装**：`openclaw skills install @<owner>/matrix-hybrid --agent main` 后，用户第一次使用（或说"设置 matrix-hybrid"）时，SKILL.md 的"First use"检查发现未就绪，Main 经用户同意后执行本协议。
2. **从源码仓库安装**：用户对 OpenClaw 说"请读取 `<仓库>/SETUP_hybrid.md`，按其中的协议为我安装并配置 Matrix-Hybrid。"——该文件先把仓库中的 `hybrid/` 安装为 `main` 的 Skill，再转到本协议。
3. **重新配置**：用户说"重新配置 matrix-hybrid"时，从 S1 重新执行（幂等）。

之后用户只需要：回答少量选择题（弹窗）、在需要 `sudo` 时确认、以及（仅在无法复用现有凭证时）在弹出的终端中登录一次模型服务。

---

## 1. 执行总则（Main 必须遵守）

1. **安装期例外**：本协议执行期间，Main 可以直接用 `exec` 运行安装与配置命令；"Main 不干活"等编排规则只在安装完成后、执行 Matrix 任务时生效（由 Skill 约束）。
2. **先检测，后安装**：每一步先检测，已满足则跳过；整个协议可重复执行（幂等）。进度写入 `<mx-home>/setup-state.json`，中断后再次执行同一句话即从未完成的步骤继续。
3. **先备份，后修改**：修改任何配置文件前，先复制为 `<file>.bak-mx`（每个文件只保留一份，即首次修改前的原始版本；已存在则不再覆盖），并把备份路径记入 `setup-state.json`。
4. **需要用户确认的操作**（用 `ask_user`）：`sudo`/系统包安装、删除或停用任何已有 OpenClaw Agent、重启 Gateway、修改用户日常使用的 Agent 的权限。
5. **凭证规则**：
   - 绝不在聊天、`ask_user`、日志或任何 `<mx-home>/runtime/`、`memory/`、`setup-state.json` 中出现 API Key 明文。
   - 复制凭证只通过本地脚本完成（脚本读取 → 写入目标文件 → 不回显），Main 只看到"已配置 / 失败"。
   - 需要用户提供新凭证时，不用 `ask_user`；改为在终端里运行 pi 的 `/login`（第 5.3 步）。
6. **失败处理**：任一步失败时，记录错误摘要到 `setup-state.json`，用一句通俗的话告诉用户卡在哪、有哪些选择（`ask_user`）；不得跳过失败步骤继续执行后续的权限收紧。
7. **对用户的汇报**：只汇报阶段性结果（"环境检查完成，需要安装 2 个组件"），技术细节写入 `setup-state.json`。

---

## 2. 安装流程总览

```text
S1 环境检测        OS、包管理器、Node、npm、git、python3、tmux、终端、桌面、Gateway 服务
S2 用户选择        模型来源、可视化方式（一次 ask_user，≤2 题）
S3 安装依赖        Node ≥22.19、git、python3 + bs4、tmux、curl
S4 安装 pi         npm 全局安装，验证 pi --version
S5 配置 pi 模型    复用 OpenClaw 模型网关 / 复用 pi 现有配置 / 终端 /login
S6 初始化数据目录   创建 <mx-home>，由 <skill>/roles.example.json 生成 roles.json
S7 联网与可视化     验证 openclaw infer web search；tmux 与弹窗环境
S8 OpenClaw 配置    AGENTS.md 分流块、确认 Skill 可见、检查 exec 权限、Gateway 环境
S9 重启与验收       （确认后）重启 Gateway，执行运行时验收
```

---

## 3. S1 环境检测

Main 运行以下检测（全部只读），结果写入 `setup-state.json.env`：

| 项 | 命令 | 要求 |
|---|---|---|
| OS / 架构 | `uname -sm`；`cat /etc/os-release` | Linux 或 macOS（Windows 走 WSL2） |
| 包管理器 | `command -v apt-get dnf pacman brew` | 至少一个 |
| Node / npm | `node --version`；`npm --version`；`npm config get prefix` | Node ≥ 22.19.0 |
| git / curl | `git --version`；`curl --version` | 存在 |
| python3 / bs4 | `python3 -c "import bs4"` | 存在 |
| tmux | `tmux -V` | 存在（≥ 3.0） |
| pi | `pi --version`；`ls ~/.pi/agent/` | 可选，已装则复用 |
| 终端模拟器 | `command -v gnome-terminal konsole x-terminal-emulator kitty wezterm alacritty`（macOS：`open -a Terminal`） | 可选，用于弹窗 |
| 桌面会话 | `echo $DISPLAY $WAYLAND_DISPLAY $XDG_SESSION_TYPE` | 可选，用于弹窗 |
| Gateway 服务 | `systemctl --user status openclaw-gateway`（macOS：`launchctl list \| grep openclaw`） | 记录服务类型与环境变量 |
| OpenClaw 版本 | `openclaw --version` | 记录 |
| OpenClaw 模型 | `openclaw config get models.providers --json`（**只记录 provider ID、baseUrl、api 类型、模型 ID 列表，丢弃 apiKey 字段**） | 用于 S5 |
| 搜索提供方 | `openclaw infer web providers --json` | 至少一个 `configured: true` |
| main 与工作区 | `openclaw agents list`；`openclaw skills info matrix-hybrid --agent main --json` | 确认 `main` 存在，记录其 workspace 路径与 Skill 是否已安装；`main` 不存在则停止并告知用户 |

检测完成后，Main 用一句话汇报："环境检查完成：已具备 X，需要安装 Y。"

---

## 4. S2 用户选择（一次 `ask_user`，最多 2 题）

编排者固定为 `main`，不询问——原因见 `Architecture_hybrid.md` 2.1。

| 题 | 通俗问法 | 选项（第一个为推荐） |
|---|---|---|
| 模型来源 | "执行任务的 pi 用哪里的 AI 模型？" | ① 和 OpenClaw 用同一个（自动复用，无需再填密钥）② pi 里已经配好的模型（仅检测到 pi 已有配置时出现）③ 我要单独登录一个 |
| 可视化 | "pi 工作时要不要弹出一个窗口让你看到过程？" | ① 弹出一个窗口，里面分格显示每个 pi（需要你在这台电脑前；仅检测到桌面会话时出现）② 不弹窗，需要时我告诉你查看命令 ③ 不需要显示 |


---

## 5. 安装与配置步骤

### 5.1 S3 安装依赖

缺什么装什么；涉及 `sudo` 的命令先 `ask_user` 确认，并把完整命令展示给用户。

| 组件 | Debian/Ubuntu | Fedora | Arch | macOS |
|---|---|---|---|---|
| tmux | `sudo apt-get install -y tmux` | `sudo dnf install -y tmux` | `sudo pacman -S --noconfirm tmux` | `brew install tmux` |
| git / curl | `sudo apt-get install -y git curl` | `sudo dnf install -y git curl` | `sudo pacman -S --noconfirm git curl` | `xcode-select --install` |
| python3 | `sudo apt-get install -y python3 python3-pip` | `sudo dnf install -y python3 python3-pip` | `sudo pacman -S --noconfirm python python-pip` | `brew install python` |
| bs4 | `python3 -m pip install --user beautifulsoup4`（若遇 externally-managed，改用 `sudo apt-get install -y python3-bs4` 或 `pipx`/venv） | 同左 | 同左 | 同左 |
| Node ≥22.19 | 优先使用已有的 Node（OpenClaw 自身依赖 Node）；版本不足时通过用户现有方式升级（nvm/fnm/系统包），**不得**替换 OpenClaw 正在使用的 Node 而不告知用户 | | | |

每装一项立即验证（`tmux -V` 等），失败按总则第 6 条处理。

### 5.2 S4 安装 pi

```bash
command -v pi && pi --version            # 已安装则跳过
npm install -g --ignore-scripts @earendil-works/pi-coding-agent
pi --version
```

- 使用当前用户的 npm 全局前缀（与 OpenClaw 相同，通常无需 sudo）；若前缀需要 root，先 `ask_user`，或改用 `npm config set prefix ~/.npm-global` 并把 `~/.npm-global/bin` 加入 Gateway 服务的 PATH（S8.4）。
- 确认 Gateway 服务的 PATH 中能找到 `pi`：`systemctl --user show openclaw-gateway -p Environment`。

### 5.3 S5 配置 pi 的模型与凭证

目标：pi 至少有 2 个可用模型档位（强 / 轻），可以相同。

**方式 ① 复用 OpenClaw 的模型网关（推荐，零输入）**

适用于 OpenClaw 的 provider 是 OpenAI/Anthropic 兼容的 HTTP 接口（`api` 为 `openai-completions`、`openai-responses`、`anthropic-messages` 等）。

由 Skill 自带脚本 `mx-setup-pi-provider` 完成（Main 只调用、不读取密钥）：

```text
<skill>/bin/mx-setup-pi-provider --list                                   # 列出 OpenClaw provider 及兼容性（不含密钥）
<skill>/bin/mx-setup-pi-provider --from-openclaw <provider-id> --as mx-oc  # 导入为 pi provider "mx-oc"
<skill>/bin/mx-setup-pi-provider --test mx-oc/<model-id>                 # 实测一次调用
```

脚本行为：
1. 直接读取 OpenClaw 配置文件 `~/.openclaw/openclaw.json` 的 `models.providers.<provider-id>`（`openclaw config get` 会把密钥打码，不能用）；密钥只存在于脚本进程内，不打印。
2. 密钥是明文 → 写入 `~/.pi/agent/auth.json`（`{"<pi-provider>": {"type": "api_key", "key": …}}`，权限 600），`models.json` 中不含密钥；密钥是 `$ENV` 引用 → `models.json` 写同样的引用，并确保 Gateway 服务环境中有该变量（S8.4）；密钥是 OpenClaw SecretRef → 报告 FAIL，回退方式 ③。
3. **合并而不是覆盖**：保留 `models.json`/`auth.json` 中已有的 provider；写入前自动备份为 `*.bak-mx`（只保留首次修改前的一份）。
4. 建议导入为独立名称（`--as mx-oc`），避免与 pi 内置 provider 的同名模型冲突；`roles.json` 中模型一律写成 `provider/model` 全名（pi 在多个 provider 有同名模型时会拒绝模糊名称）。
5. 输出：provider、模型列表、密钥存放方式、`OK/FAIL`，**不输出任何密钥**。

**方式 ② 复用 pi 现有配置**：读取 `pi --list-models` 的结果，直接从中选择档位。

**方式 ③ 单独登录**：
1. Main 在 tmux 会话 `mx-setup` 中启动交互式 `pi`，并（若用户在桌面前）弹出终端窗口 attach 到该会话；否则告诉用户运行 `tmux attach -t mx-setup`。
2. 用一句话告诉用户："请在弹出的窗口里输入 `/login`，选择你的模型服务并按提示登录，完成后输入 `/quit`。"
3. Main 等待 `~/.pi/agent/auth.json` 出现对应 provider 的条目（检查条目是否存在，不读取内容），再继续。

**选择档位并测试**：

```bash
pi --list-models                                             # 列出可用模型
pi -p --no-session -nc -ne --model "<model-id>" "只回复 OK"   # 每个候选档位测一次
```

Main 从可用模型中选出 `strong`（REVIEW/JUDGE）、`mid`（EXE/RES）、`light`（DBG/PROBE）三档，**写成 `provider/model` 全名**；不能区分时全部用同一个。测试失败的模型不得写入 `roles.json`。

### 5.4 S6 初始化数据目录

Skill 文件夹 `<skill>` 已包含全部代码（无需复制）：

```text
<skill>/
├── SKILL.md                   # 编排协议（OpenClaw Skill 入口）
├── SETUP.md                   # 本文件
├── agents-snippet.md          # 写入 main AGENTS.md 的常驻分流块
├── bin/                       # mx-task / mx-pi-run / mx-job-run / mx-view-render / mx-web-search /
│                              # mx-web-fetch / mx-setup-pi-provider / mx-agents-md / mx-doctor / mxlib.py
├── prompts/pi/{_common,_web,res,review,probe,exe,dbg,judge}.md
├── matrix-guard.ts            # pi 守卫扩展
├── tests/guard-test.mjs       # 守卫规则离线测试
└── roles.example.json         # 角色注册表模板
```

动作：
1. 若 `<skill>/bin/mx-*` 没有可执行权限（某些安装方式会丢失），执行 `chmod +x <skill>/bin/mx-*`。
2. `mkdir -p <mx-home>`。
3. 由 `<skill>/roles.example.json` 生成 `<mx-home>/roles.json`：填入 S5 选出的模型档位、S2 选择的 `view`/`view_popup`、`history_days`（默认 7）、`max_concurrent`（默认 8：同时最多 8 个 pi worker，多出的自动排队）。`roles.json` 已存在时保留用户设置，只补缺失字段。
4. 运行 `<skill>/bin/mx-doctor --quick`，全部 PASS 才继续（WARN 可继续）。

运行期只会在 `<mx-home>` 下出现这些固定位置：`runtime/`（当前任务，每个文件一份，开始新任务时清空）、`memory/`（`MAM.md`、`decisions.md`，原地修订）、`history/`（已结束任务的 `state.md`，保留 7 天自动删除）、`.locks/`（8 个固定的并发槽位）、`setup-state.json`。

### 5.5 S7 联网与可视化

**联网**：
```bash
<skill>/bin/mx-web-search "openclaw" 1      # 必须返回至少 1 条结果
<skill>/bin/mx-web-fetch https://example.com 500
```
若没有 `configured: true` 的搜索提供方：`ask_user` 让用户选择一个（优先推荐免密钥的提供方），按 OpenClaw 文档配置 `tools.web.search.provider`；需要密钥时用 `secrets` 工具获取，不经过聊天。

**可视化**（S2 选择 ① 或 ② 时）：
```bash
tmux new-session -d -s mx-check "echo Matrix view OK; sleep 5" && tmux kill-session -t mx-check
```
选择 ①（弹窗）时还需：
- 记录桌面环境变量：Linux X11 需要 `DISPLAY`、`XAUTHORITY`（若有）；Wayland 需要 `WAYLAND_DISPLAY`；两者都需要 `XDG_RUNTIME_DIR`、`DBUS_SESSION_BUS_ADDRESS`。这些变量将在 S8.4 写入 Gateway 服务环境。
- 确定弹窗命令并写入 `roles.json.view_popup_cmd`，如 `gnome-terminal -- tmux attach -t {session}`、`konsole -e tmux attach -t {session}`、macOS `osascript -e 'tell app "Terminal" to do script "tmux attach -t {session}"'`。
- 弹窗实际测试放到 S9（Gateway 重启后环境才生效）。

### 5.6 S8 OpenClaw 配置

所有修改前备份 `~/.openclaw/openclaw.json`；每一小步后运行 `openclaw config validate`，失败立即回滚该小步。

**S8.1 安装编排入口（AGENTS.md 常驻分流 + Skill）**

两者缺一不可：Skill 只有被模型主动选中才会加载，单靠描述无法保证复杂任务都被识别；`AGENTS.md` 在每个会话开始时注入，让 `main` 对**每个**请求先做分流。

A. 常驻分流块（必需）：
1. `<skill>/bin/mx-agents-md install --agent main`：把 `<skill>/agents-snippet.md`（约 1.5 KB，含分流规则与"进入 Matrix 模式先读 `<skill>/SKILL.md`"，路径在写入时解析为绝对路径）以 `MATRIX-HYBRID:BEGIN/END` 标记插入 `main` 工作区 `AGENTS.md` 的顶部（首个标题之后），自动备份；重复执行只更新块内容，不动用户其它内容。
2. `<skill>/bin/mx-agents-md check --agent main` 返回 `up_to_date: true`。Skill 更新后若分流块内容有变化，`mx-doctor` 会提示重新执行 install。
3. 若 `AGENTS.md` 中已有其它"复杂任务交给子 Agent / 委派"类规则，块内已声明对 LITE/FULL 请求优先；仍向用户一句话提示存在冲突规则，**不擅自删改**用户内容。

B. Skill（通常已在进入本协议前安装）：

1. 确认装给了 `main`：`openclaw skills info matrix-hybrid --agent main --json`。若没有（例如装到了其它 Agent 或共享目录），执行 `openclaw skills install <skill> --agent main --as matrix-hybrid --force`，此后 `<skill>` 指 `main` 工作区中的那份。
2. 验证：`openclaw skills info matrix-hybrid --agent main --json` 中 `eligible: true`、`modelVisible: true`；若 `main` 设置了 Skill 允许列表（`agents.entries.main.skills`）导致 `blockedByAllowlist: true`，把 `matrix-hybrid` 加入该列表。

安装后用户照常和 `main` 对话：`main` 按 `AGENTS.md` 中的分流规则识别复杂任务并读取 SKILL.md；用户也可以用 `/matrix-hybrid <需求>` 显式启用。普通对话不受影响。**已打开的旧会话不会重新加载 `AGENTS.md` 与 Skill，需要新开会话（`/new`）后生效。**

**S8.2 不派发原生 Agent**

Matrix 任务中禁止原生派发由 Skill 第 0 节规定，这是协议层面的约束，与用户是否配置了其它 Agent / 子 Agent 无关；本协议**不修改**用户的 `subagents`、`agentToAgent`、`acp` 等配置，也不删除或停用任何已有 Agent。pi 一侧由守卫扩展硬性拦截 worker 调用 `openclaw agent/acp` 与嵌套 `pi`。

可选加固（仅当用户明确希望 `main` 在**任何场景**都不派发原生 Agent 时，经 `ask_user` 同意后执行）：在 `agents.entries.main.tools.deny` 加入 `sessions_spawn`、`sessions_send`、`sessions_yield`。

**S8.3 exec 权限**

`main` 需要能用 `exec` 后台运行 `<skill>/bin/` 下的脚本，且 `tools.exec.notifyOnExit` 为 `true`（默认）。检查当前 exec 策略（`openclaw approvals get`）：
- 策略为 `full`：无需改动。
- 策略为 `allowlist`/`ask`：把 `<skill>/bin/` 下的 `mx-task`、`mx-pi-run`、`mx-job-run`、`mx-doctor` 以及 `tmux` 加入 `main` 的 allowlist（经 `ask_user` 同意）。
- 策略为 `deny` 或 exec 被工具策略禁用：告诉用户 Matrix-Hybrid 需要 exec，询问是否开启；不同意则停止安装。

不改动用户 exec 策略中与 Matrix 无关的部分。

**S8.3a Main 的上下文预算**

Main 在每个 worker 结束时都会被唤醒一次；上下文越大，每次唤醒越慢（实测：65 万 token 时每次调用 8–25 秒，一个简单任务的交接就累计了约 15 分钟）。检查 `main` 主模型的 `contextTokens`（`openclaw config get agents.defaults.model.primary`，再看 `models.providers.<provider>.models[].contextTokens`）：大于 200000 时向用户说明原因，经同意后改为 `200000`（`contextWindow` 不变），让 OpenClaw 在长会话中自动压缩。先备份 `openclaw.json`，改后执行 `openclaw config validate`。同时建议用户开始 Matrix 任务前用 `/new` 开新会话。

**S8.4 Gateway 服务环境**

在 Gateway 服务（systemd 用户单元的 drop-in，或 launchd plist）中补充：
- `PATH` 包含 `pi`、`node`、`python3`、`tmux` 所在目录（Matrix 脚本一律用绝对路径调用，无需加入 PATH）；
- S5 需要的模型凭证环境变量引用（若采用环境变量方式）；
- S7 记录的桌面变量（仅弹窗模式）。

Linux 示例（drop-in 文件 `~/.config/systemd/user/openclaw-gateway.service.d/matrix.conf`）：

```ini
[Service]
Environment=PATH=<原 PATH>:<pi 所在目录>
Environment=DISPLAY=:0
Environment=XDG_RUNTIME_DIR=/run/user/<uid>
```

写入后 `systemctl --user daemon-reload`（不重启，重启在 S9）。

### 5.7 S9 重启与验收

1. `ask_user`："配置已完成，需要重启 OpenClaw 服务让设置生效，重启时当前对话会中断约 10 秒，之后我会自动继续验收。" ① 现在重启（推荐）② 稍后我自己重启。
2. 重启前：写 `setup-state.json.phase = "VERIFY"`，并用 `openclaw cron` 创建一次性任务（重启后 1 分钟触发，目标为 `main`，消息为"继续 Matrix-Hybrid 安装验收"），保证重启后自动继续。
3. 执行 `systemctl --user restart openclaw-gateway`（macOS：`launchctl kickstart -k`）。
4. 重启后（由 cron 唤醒）Main 执行 `Architecture_hybrid.md` 第十一章全部验收项，另加：
   - 弹窗模式：创建 `mx-matrix` 会话并弹出唯一一个终端窗口，用户能看到 2 个 pi 窗格并行工作；`ask_user`："你看到窗口里有两个 pi 在工作了吗？" ① 看到了 ② 没看到。
   - `<skill>/bin/mx-doctor --full --agent main` 全部 PASS（含：每个模型实测、守卫拦截实测、tmux、Skill 已安装且可见）。
   - 端到端：`main` 以一个小任务（如"创建 hello.py 并验证"）走一次 LITE 流程，确认全程只出现 pi worker（`mx-pi-run`），没有创建任何 OpenClaw 子 Agent / ACP 会话。
5. 验收通过：删除一次性 cron 任务，`setup-state.json.phase = "DONE"`，告诉用户以后如何使用（见第 6 节）。
6. 验收失败：保留现场，报告失败项与选项（重试 / 回滚全部配置 / 保持现状稍后处理）。回滚即按 `setup-state.json` 中记录的备份逐一还原。

---

## 6. 安装完成后告诉用户的话（模板）

> "Matrix-Hybrid 已经装好了。以后你有复杂的需求，直接跟主助手 main 说就行（也可以用 `/matrix-hybrid` 开头明确要求），比如'帮我做一个能识别图片里猫的网页'。（请先新开一个对话再试）我会先问你几个简单问题，然后安排几个 pi 助手分头调研和动手，[弹出一个窗口让你看到它们在工作 / 你可以随时运行 `tmux attach -t mx-matrix` 查看]。遇到需要你拍板的事我会弹出选项问你。"

---

## 7. `setup-state.json` 结构

```json
{
  "version": "setup-hybrid-1",
  "phase": "DETECT | CHOOSE | INSTALL | PI | DEPLOY | WEB_VIEW | OPENCLAW | VERIFY | DONE | FAILED",
  "started_at": "<timestamp>",
  "updated_at": "<timestamp>",
  "env": {"os": "...", "pkg": "...", "node": "...", "pi": "...", "tmux": "...", "desktop": "...", "gateway_service": "..."},
  "choices": {"model_source": "openclaw | pi | login", "view": "popup | attach | off", "hard_deny_native": false},
  "models": {"strong": "<model-id>", "mid": "<model-id>", "light": "<model-id>"},
  "steps": {"S3": "DONE", "S4": "DONE", "S5": "FAILED: <摘要>"},
  "backups": ["<path>.bak-mx"],
  "cron_job_id": "<id-or-null>"
}
```

不得包含任何密钥、Token 或私密内容。文件位于 `<mx-home>/setup-state.json`（不在 Skill 文件夹内，Skill 更新不会丢失进度）。

---

## 8. 卸载 / 回滚

用户说"卸载 Matrix-Hybrid"时，Main：
1. `<skill>/bin/mx-agents-md remove --agent main` 移除常驻分流块；卸载 Skill（删除 `main` 工作区中的 `skills/matrix-hybrid/`）；按 `setup-state.json.backups` 逆序还原被修改过的 OpenClaw 配置与 Gateway 服务 drop-in；`daemon-reload`。
2. 删除 `<mx-home>`（先 `ask_user` 确认；其中 `memory/MAM.md`、`memory/decisions.md` 是长期记忆，询问用户是否先另存）。
3. pi 与 tmux 等通用工具默认保留（用户可能另有用途），询问后再卸载。
4. 提示需要重启 Gateway 生效（`ask_user` 确认后执行）。
