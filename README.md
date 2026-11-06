<p align="center">
  中文 | <a href="./README_EN.md">English</a>
</p>

# 🚀 OpenClaw-Matrix：自主多智能体矩阵引擎

> **基于 OpenClaw 构建的自驱动、状态集中、自举式多智能体协作协议。**

[![OpenClaw](https://img.shields.io/badge/Powered%20by-OpenClaw-blueviolet)](https://github.com/OpenClaw/OpenClaw)
[![License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Status](https://img.shields.io/badge/Status-V5.6--Stable-orange)](https://github.com/)

## 🌟 项目简介

**OpenClaw-Matrix** 是一个专为复杂 AI 任务设计的高性能编排框架。通过实现 **"集中式状态总线"** 与 **"严格角色解耦"**，本系统从根源上消除了多智能体工作流中的常见陷阱——上下文污染、逻辑漂移与无限循环。

系统的核心是 `state.md` 文件，它充当所有智能体的"共享黑板"。**最突出的特性是其自举能力：只需提供架构文档，OpenClaw 便会自行读取、解析并完成整个矩阵的配置。**

---

## 🧠 核心设计理念（V5.6 协议）

1. **Main 单写状态中心**：`state.md` 是任务的唯一主状态总线。仅 Main 可物理写入、更新、重置或归档；所有 Worker（Researcher、Executor、Debugger、Judge）均只读总线，完成后原子写入自身 `status.json`，向 Main 返回精简 `WORKER_DONE` 通知；Main 读取并验证状态快照、产物和证据后串行更新，Worker 可并行计算。
2. **严格沙盒隔离**：每个 Assignment 绑定独立 Session/Run、明确文件范围和验收标准。并行 Executor 使用独立工作树、分支或产物目录，不能直接争用同一工作树。
3. **摘要与按需证据索引**：状态总线只保留任务状态、节点摘要和必要的产物索引；Worker 的详细状态写入自身 `status.json`，大型产物和日志放在任务文件夹。普通任务默认相信 Worker 的完成回执，仅在用户要求、任务高风险或出现异常时使用额外证据。
4. **两层 DAG 与一次性 Frozen Delivery Manifest**：FULL 模式先建立 Research DAG，待**全部 RES 节点 accepted 后**，由 Main 一次性编译并冻结 Frozen Delivery Manifest（EXE 授权、DBG 映射、并行 wave、Integration predicate、Judge gate）；禁止旧式 Progressive Unlock（部分 RES 提前解锁 Delivery）。
5. **动态模型发现与按 Assignment 分配**：从部署时实际可用模型动态发现并建立能力画像，按每个 Assignment 的需求向量匹配，高能力/高价模型只用于高杠杆节点，轻量模型优先覆盖研究、格式校验与低风险执行，从而节省 Token 与成本。
6. **两级重试与熔断 + 失败分类**：失败先进行最多 3 次执行链重试，再退回 Researcher 进行最多 3 次实质修订；不影响无依赖链路。每个失败回执必须标注 `failure_class`（`PROVIDER_RUNTIME` / `CONTEXT_OR_TIMEOUT` / `WORKDIR_ROUTING` / `TOOL_OR_SESSION` / `BUDGET_EXCEEDED` / `RECEIPT_PROTOCOL` / `SCOPE_VIOLATION` / `IMPLEMENTATION_DEFECT`），Main 据此路由而非统一 rematch。
7. **生命周期自动化**：从 `New_Task_Flag` 检测新任务，到 Judge `PASS` 后自动归档与重置，系统自主管理完整生命周期，仅在破坏性/不可逆/外部/隐私敏感操作时才需用户确认。
8. **运行时可验证调度**：静态配置不等于已启用。配置后必须真实调用非 Main 子 Agent，以 Assignment、Session/Run、回执和 Main 写入证据证明调度有效。

---

## 🏗️ 矩阵角色定义

| 角色组 | ID | 职责 | 状态权限 | 关键产出 |
| :--- | :--- | :--- | :--- | :--- |
| **调度中心 (Main)** | `main` | 分流评分、两层 DAG、Assignment、回执验证、串行状态写入、归档 | 唯一可写 `state.md` | 状态、调度与验收记录 |
| **研究池 (Researcher)** | `res_1~3` | 需求/边界、方案/接口、风险/验收研究 | 只读 | `status.json` 与研究产物 |
| **执行池 (Executor)** | `exe_1~3` | 隔离实现、工具执行、产物生成；不执行 verify | 只读状态；仅改授权产物 | 产物与 `status.json` |
| **调试池 (Debugger)** | `dbg_1~3` | 逻辑、边界、性能、安全与回归检查 | 只读 | 质检产物与 `status.json` |
| **集成角色 (Integration)** | 由 Executor 承担的动态节点 | 独占集成产物、冲突仲裁、合并与回归 | 只读状态；独占集成范围 | 集成产物与回执 |
| **仲裁员 (Judge)** | `judge` | 独立完成门控与最终裁决 | 只读 | `PASS/REJECTED` 回执 |

各职能池并发上限：Researcher 最多 3；Executor 最多 3；Debugger 最多 3；同一集成产物仅 1 个有效 Integration 节点；Judge 默认 1 个实例。实际并发为 READY 节点数、可用 Agent 数、池上限三者最小值。

---

## ⚡ 推荐：Matrix-Hybrid（OpenClaw 编排 + pi 执行）

OpenClaw 负责与用户交互、需求澄清、联网调研调度、**任务拆分**、决策与长期记忆；**所有子任务（研究、评审、环境探测、执行、质检、裁决）都由 pi 进程并行完成**，并可在一个 tmux 窗口中分格实时查看。Main 为每个子任务写一份详细、自包含的工单（`task.md`），`state.md` 作为共享黑板只记录摘要、流程与进度；pi 只按工单执行，Matrix 内部文件中只能只读查看 `state.md`。

Matrix-Hybrid 是一个 OpenClaw Skill（源码即本仓库 `hybrid/` 目录），两种安装方式：

- 从 ClawHub：`openclaw skills install @<owner>/matrix-hybrid --agent main`，然后在新对话里对 main 说"设置 matrix-hybrid"。
- 从本仓库，对 OpenClaw 说一句话：**"请读取 `<本仓库路径>/SETUP_hybrid.md`，按其中的协议为我安装并配置 Matrix-Hybrid。"**

OpenClaw 会自动检测环境、安装 pi 与 tmux、复用已有模型凭证、在 main 的 AGENTS.md 写入分流规则并完成验收。以后在仓库修改 `hybrid/`，打标签 `skill-v<版本>` 即可自动发布到 ClawHub。

- 架构：[`Architecture_hybrid.md`](./Architecture_hybrid.md)
- 安装入口：[`SETUP_hybrid.md`](./SETUP_hybrid.md)，完整安装协议：[`hybrid/SETUP.md`](./hybrid/SETUP.md)
- Skill 包：[`hybrid/`](./hybrid/)

下文为 v5.6 纯 OpenClaw 模式（全部角色为 OpenClaw 原生子 Agent）。

---

## 🚀 快速上手与自举配置（v5.6 纯 OpenClaw 模式）

### 1. 前置条件

- 确保已安装 [OpenClaw](https://github.com/OpenClaw/OpenClaw) 并完成 LLM API 配置。
- 克隆仓库：

```bash
git clone https://github.com/WEI-6/OpenClaw-Multi-Agent-Matrix.git
cd OpenClaw-Multi-Agent-Matrix
```

### 2. 自举启动指令

向 **Main Agent** 发送以下指令，让 Main 读取架构文档，并按 V5.6 协议自动完成会话映射、自举配置、工作区初始化与一次可验证的自举流程：

> *"请读取并解析仓库根目录下的 `Architecture_v5.6.md` 文件（完整相对路径：`./Architecture_v5.6.md`）。请将 `Architecture_v5.6.md` 作为本次 Matrix 系统构建与自举的唯一架构依据，严格按照其中定义的角色、状态总线、DAG、回执、调度、验收与归档协议构建整套系统。以该文件所在目录为基准，检查我的 OpenClaw Matrix 会话配置，初始化同目录下的 `state.md` 总线，并严格按该文件同目录下的 `./prompts/` 目录中的角色提示词建立调度约束，进入新任务的 INIT 状态。"*

**Main 应按协议完成或核验：**
- 核验已配置的 Agent ID、Session 映射与可用模型，并将模型发现结果绑定到具体 Assignment。
- 确认各角色已在 OpenClaw 配置中使用 `./prompts/` 目录下的专属提示词（`main.md`、`res.md`、`exe.md`、`dbg.md`、`judge.md`；仅 nested 模式启用时使用 `coord.md`）。
- 在工作区初始化或检查 `state.md` 任务总线模板。
- Main 在每轮读取 `state.md` 时按协议处理 `New_Task_Flag`；OpenClaw 本身不因文件存在而自动轮询或启用 Matrix。
- 核验 Main 具备已配置的受限子 Agent 调度权限；权限与 allowlist 需由 OpenClaw 配置提供，不能由读取架构文档自动授予。
- 配置完成后，由 Main 发起一次运行时验收，确认子 Agent 的独立 Session、Main 单写状态总线和结构化回执均真实生效。

### 3. 运行时调度验收

> **重要：** `Architecture_v5.6.md` 是 Matrix 系统构建与自举的唯一架构依据，必须严格按其中定义的协议执行。`Architecture_v5.6.md` 与 `prompts/` 都以仓库根目录为基准。不要把 `prompts` 误解为 Linux 根目录下的 `/prompts`；这里指的是 `./prompts/`（即 `Architecture_v5.6.md` 同目录下的 `prompts/`）。


仅生成角色名单、提示词和配置文件，**不代表 Matrix 已经投入运行**。没有真实的子 Agent Session 和共享黑板写回，系统仍然只是静态部署。

配置完成后，Main Agent 必须执行一次最小验收任务：

1. 在 `state.md` 中创建唯一 `Task_ID`，写入明确的 `[Dispatch Plan]`。
2. 按计划真实调用至少一个非 Main 子 Agent（不得由 Main 模拟角色输出）。
3. 确认该角色运行在独立 Session 中，记录实际的 Agent ID、Session ID 或 Run ID。
4. 子 Agent 只读 `state.md`，完成后仅更新自身 `status.json`，再返回精简 `WORKER_DONE` 通知，不直接写入总线。
5. Main 读取 status.json 并按信任优先原则记录/推进；仅风险触发时交给 DBG/Judge 验证。
6. Judge 独立读取证据并返回 `PASS / REJECTED` 裁决；任一证据缺失均视为运行时调度未启用。

验收至少应同时满足：
- `state.md` 中存在当前任务的唯一 `Task_ID` 和最近更新时间。
- 至少一个已分配的非 Main Agent 存在真实 Session / Run。
- `READY` / `当前激活` 只表示节点可调度，不表示已执行；只有记录真实 Agent ID、Session Key 和 Run ID 后，Delivery/EXE 节点才算进入执行态。
- 子 Agent 回执中的 `Task_ID` 与共享黑板一致，且结果已由 Main 写入同一份 `state.md`。
- Main 或 Judge 已记录最终验收结论。

### 4. 首次运行初始化

首次启动子 Agent 时，OpenClaw 会为其 workspace 初始化 `MEMORY.md` 与 `memory/` 目录。若子 Agent 从未启动过，其记忆索引不会建立——这属于正常现象，启动一次对应会话即可自动完成初始化。活跃运行文件（如 `workspace/state.md`）应保留在运行者 workspace 中，不应提交进源码仓库。

---

## 📂 目录结构

```
<project-root>/
├── hybrid/             # matrix-hybrid Skill 包（SKILL.md、SETUP.md、脚本、守卫扩展、提示词），可直接发布到 ClawHub
├── Architecture_hybrid.md  # Matrix-Hybrid 架构
├── SETUP_hybrid.md     # 从源码安装的一句话入口
├── .github/workflows/publish-skill.yml  # 打标签 skill-v<版本> 时自动发布 hybrid/ 到 ClawHub
├── prompts/            # v5.6 各角色专属协议提示词（main.md, res.md, exe.md, dbg.md, judge.md, coord.md）
├── Architecture_v5.6.md  # V5.6 全局架构方案（自举配置的"可信源"文档）
├── LICENSE
└── README.md / README_EN.md
```

> `workspace/state.md`、`workspace/history/` 与可选的任务级 `MAM_state.md` 等运行时文件由使用者在 workspace 中生成或维护，不应视为仓库随附源码文件。

---

## 🔄 协议核心机制

### 任务分流与评分模式

Main 在接收任务后，先应用硬覆盖，再按多维加法评分确定模式，并将每个加分项及理由写入 `state.md`：

| 模式 | 分数 | 适用场景 |
|---|---|---|
| `MAIN_ONLY` | 0–2 | 纯对话、只读查询、微小可逆操作；Main 直接处理，不派发子 Agent |
| `MINIMAL` | 3–5 | 轻量 Matrix 路径：Main 跳过 Research DAG，直接建立 Frozen Delivery Manifest 并派发真实非 Main 角色（EXE-* 等）；链路为 Main 分流/模型分配 → Frozen Delivery Manifest → EXE-* → DBG-*（按风险）→ Integration（按需）→ Judge（按风险）|
| `FULL` | ≥6 | 完整两层结构：Research DAG → （全部 RES accepted）→ 一次性 Frozen Delivery Manifest → EXE-* → DBG-* → Integration → Judge |

硬覆盖（优先于分数）：用户明确要求 Matrix/独立 QA → `FULL`；需要安全确认 → `WAITING_USER`；纯对话/只读 → `MAIN_ONLY`。

评分维度（加法）：安全与失败影响 `+3`；多文件或跨组件 `+2`；实现与工具执行 `+2`；独立质量验证 `+2`；独立交付物与并行价值 `+2`；集成复杂度 `+2`；研究与需求不确定性 `+1`；长时运行与恢复敏感 `+1`。

### 两层 DAG

FULL 模式采用 Research DAG → 一次性 Frozen Delivery Manifest 两层结构：

```
Research DAG:   RES-1 || RES-2 || RES-3
                         ↓ Main 验证每份回执，串行写入
【all-RES accepted 屏障】→ Main 一次性编译并冻结 Frozen Delivery Manifest
Delivery:       按 manifest 自动推进 EXE-* → DBG-* → INTEGRATION（按需）→ JUDGE
```

Main 每收到一个有效研究回执即串行写入 Research DAG；但 **FULL 模式的 Delivery 编译由 all-RES accepted 屏障统一触发**——只有在全部 RES 节点 `accepted` 之后，Main 才一次性编译并冻结 Frozen Delivery Manifest，禁止在部分 RES 未回时提前解锁 Delivery。**解锁不等于执行**：Delivery 节点从 `READY` 进入 `RUNNING` 必须有真实非 Main Agent 派发证据，包括 Agent ID、Session Key 与 Run ID；Main 自己完成的代码或文档修改不得补记为 EXE 产物，也不得解锁依赖 EXE PASS 的 DBG/Judge 节点。

### Assignment 与 WORKER_DONE 通知

Main 为每个子任务创建唯一 Assignment（`Task_ID/Subtask_ID/Attempt`）。Worker 状态变化时，先原子写入自身 `status.json`，再返回精简通知：

```json
{"schema_version":"2.0","event":"WORKER_DONE","task_id":"<task-id>","subtask_id":"<subtask-id>","assignment_id":"<assignment-id>","status":"PASS|FAIL|BLOCKED|CANCELLED","status_file":"<worker-workspace>/status.json","updated_at":"<timestamp>"}
```

`status.json` 保存详细摘要、产物索引、检查结果和问题；Main 收到通知后默认相信 Worker 的状态声明并更新 `state.md`；仅在高风险或异常时追加检查。Worker 不写 `state.md`，也不再生成长 `State_Patch` 或 `result_digest`。状态文件必须使用临时文件、flush、fsync、`os.replace` 原子写入。

### 并行隔离与集成

并行 Executor 各使用 `<task_folder>/artifacts/<subtask-id>/` 或独立工作树，不得争用同一工作树。所有相关 Executor 完成并退出后，Integration 节点才获得集成范围的独占修改权，并运行跨模块接口、构建与整体行为回归。

### 动态模型发现与按 Assignment 分配

Main 从 OpenClaw 当前配置与 allowlist、用户显式提供的模型清单、目录/元数据发现以及受控最小探测中动态发现可用模型，为每个模型建立能力、成本、运行时与合规画像。

分配时按每个 Assignment 的需求向量（角色、上下文、工具、预算、隐私等）先硬过滤、再打分。高能力/高价模型只分配给高杠杆或高难节点，轻量模型优先用于研究、格式校验和低风险执行，有效节省 Token 与成本。可用性证据（`configured_allowed`、`ready_marker`、`catalog_listed`、`targeted_probe`、`runtime_validated`）是并列维度而非线性授权链；仅"看得见"不等于"能执行"，runtime 验收必须由真实子 Agent 运行结果证明。

### 两级重试、失败分类与熔断

计数键为 `Task_ID + Subtask_ID + Stage + Root_Cause_Signature`。第一阶段：最多 3 次执行链重试（Attempt 1→4）；第四次重试仍失败则执行链熔断，退回 Researcher。第二阶段：Researcher 最多 3 次实质修订；第 3 次修订后仍失败进入 `WAITING_USER`。无依赖链路不受影响。

每个失败回执必须标注 `failure_class`（`PROVIDER_RUNTIME` / `CONTEXT_OR_TIMEOUT` / `WORKDIR_ROUTING` / `TOOL_OR_SESSION` / `BUDGET_EXCEEDED` / `RECEIPT_PROTOCOL` / `SCOPE_VIOLATION` / `IMPLEMENTATION_DEFECT`），Main 据此路由（rematch / 缩 scope / 修正路由 / 定向修复 / 拒绝回执 / WAITING_USER）而非统一当作模型问题 rematch。

### Judge 与完成门控

Judge 仅在所有必要 Executor 与 Debugger 通过、无未解决失败/阻塞/熔断时启动，独立核验交付物、证据、Assignment/Digest 与安全边界，裁决仅为 `PASS` 或 `REJECTED`。

Judge `PASS` 后，Main 原子幂等归档 `state.md` 至 `<workspace>/history/<task-id>/`，更新 `MAM_state.md` 长期记忆，重置活跃状态，报告完成——无需例行用户确认。破坏性/不可逆/外部/隐私敏感操作仍需用户同意。

### MAM（跨任务长期记忆）

`<task_folder>/MAM_state.md` 仅保留跨任务有效的项目概况、原则边界、关键决策、近期变更、验收证据与下一步起点。每个 Task 至多更新一次，且仅在 Judge `PASS` 后、归档前写入并回读验证。MAM 不包含完整 DAG、调度流水、运行日志或凭证。

### 生命周期状态

```
INIT → TRIAGED → DISPATCHING → RUNNING → VERIFYING → JUDGING → ARCHIVING → COMPLETED
```

侧边状态：`WAITING_USER`、`RETRYING`、`RECOVERING`、`CIRCUIT_OPEN`、`FAIL`

---

## 🤝 参与贡献

欢迎为 Matrix 协议贡献力量！无论是优化提示词效率、完善 `state.md` 结构，还是新增专业化角色，欢迎提交 PR。

---

## 📄 许可证

本项目基于 **MIT 许可证** 开源。

---
**为自主协作的未来而生。**
