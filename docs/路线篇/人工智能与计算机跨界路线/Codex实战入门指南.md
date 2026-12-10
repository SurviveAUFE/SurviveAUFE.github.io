# OpenAI Codex 实战入门指南

OpenAI Codex 不是传统意义上的代码自动补全插件，而是一个可以直接在项目仓库里工作的编程代理（Coding Agent）。和只能在对话窗口里给片段建议的聊天工具不同，Codex 可以阅读整个代码库、跨文件修改源码、运行测试和 lint 检查、操作 Git 分支与提交记录，并在你做其他工作时在后台独立推进任务。

把 Codex 用好的关键，在于心态定位：**不要把它当作一次性的问答工具，而要把它当作一个需要明确规则、清晰上下文和持续磨合的工程协作者。**

## 一、四大使用界面怎么选

Codex 在多个工作界面间共享登录态与配置习惯，可根据当前任务节奏选择：

| 使用界面 | 入口与安装方式 | 适用场景 | 核心特点 |
| :--- | :--- | :--- | :--- |
| **Codex CLI**（推荐入门） | `npm i -g @openai/codex` | 终端优先工作流、快速迭代、精细控制每步执行 | Rust 编写且客户端开源；macOS/Linux 原生体验顺畅，Windows 推荐优先在 WSL2 中运行（也可按原生环境实测校验） |
| **IDE 扩展** | 在 VS Code / Cursor / Windsurf 扩展市场搜 `Codex`（`openai.chatgpt`） | 留在编辑器里边看代码边改边提交 | 与文件编辑、Diff 审阅深度结合，支持 Plan 模式 |
| **Codex App**（桌面应用） | 执行 `codex app` 或访问 [chatgpt.com/codex](https://chatgpt.com/codex) | 同时推进多个任务、项目级并行管理 | 支持多 Agent 线程、Git Worktree 隔离、可视化 Diff 面板、Skill 与定时自动化管理 |
| **Codex Cloud**（云端代理） | 访问 [chatgpt.com/codex](https://chatgpt.com/codex) | 后台长时任务、GitHub 集成与 PR 自动审查 | 在无外部网络的隔离云沙箱中运行，输出可审查 Diff 与 PR |

## 二、安装、认证与模型选择

准备 **Node.js**（含 `npm`）及有效的 ChatGPT 订阅或 OpenAI API 账号后，在终端安装并登录 Codex CLI：

```bash
# 全局安装 Codex CLI
npm i -g @openai/codex

# 验证安装与本地运行健康度
codex --version
codex doctor

# 推荐通过 ChatGPT 账号登录；策略要求按量计费时改用 API Key
codex login
```

后续升级可执行 `codex update`。需要注意两点：第一，若使用的是团队或企业托管工作区，是否开放 Codex 权限需由管理员在工作区设置中确认；第二，套餐配额、速率限制与 API 按 Token 计费规则处于持续迭代中，具体标准以 [OpenAI Codex 官方文档](https://developers.openai.com/codex) 与 [OpenAI 定价页](https://developers.openai.com/pricing) 实时公布为准。

日常选择模型时，不必所有任务都堆到最贵一档，按复杂度分流更划算：

- **复杂推理与多文件架构改造**：在会话中切换当前主流 Codex 旗舰推理模型，用来处理强依赖分析和跨模块修改。
- **日常修复、格式化与批处理任务**：选用官方轻量级或 mini 档 Codex 模型，在延迟与配额消耗之间取得平衡。

## 三、第一个实战任务：用测试闭环修 Bug

直接用一个带已知缺陷的小仓库跑通第一轮，最容易体会 Codex 的工作方式。

```bash
mkdir codex-demo && cd codex-demo
git init
```

新建包含百分比计算错误的文件 `pricing.py`：

```python
# pricing.py
def apply_discount(price: float, discount_percent: float) -> float:
    """对价格应用百分比折扣。"""
    if discount_percent < 0:
        raise ValueError("discount_percent 必须大于等于 0")
    return price * (1 - discount_percent / 10)  # Bug: 应为 / 100


def cart_total(items: list[dict], discount_percent: float = 0) -> float:
    """计算购物车商品折扣后的总价。"""
    subtotal = sum(item["price"] * item["quantity"] for item in items)
    return apply_discount(subtotal, discount_percent)
```

再写对应的 `pytest` 测试文件 `test_pricing.py` 并做一次初始提交：

```python
# test_pricing.py
from pricing import apply_discount, cart_total


def test_no_discount_returns_original_price():
    assert apply_discount(100.0, 0) == 100.0


def test_twenty_percent_discount_on_100_is_80():
    # 修复 Bug 前该用例会失败
    assert apply_discount(100.0, 20) == 80.0


def test_cart_total_with_discount():
    items = [
        {"price": 10.0, "quantity": 2},
        {"price": 5.0, "quantity": 1},
    ]
    assert cart_total(items, discount_percent=10) == 22.5
```

```bash
git add . && git commit -m "chore: add pricing module with known discount bug"
codex
```

启动 `codex` 后输入一条结构清晰的指令：

```text
修复 @test_pricing.py 中 test_twenty_percent_discount_on_100_is_80 的失败测试。
修改完成后运行 pytest，确认全部测试通过。
```

Codex 会先读取文件、运行测试定位失败行，把 `discount_percent / 10` 修正为 `discount_percent / 100`，再重跑 `pytest` 验证。

写提示词时，建议固定覆盖四个要素：**目标**（改什么）、**上下文**（用 `@文件名` 指明相关源码与测试）、**约束**（不许改哪些接口、遵守什么规范）以及**完成标准**（跑通哪条测试或 lint）。相比空泛的「帮我改进这段代码」，下面这类指令返工率低得多：

```text
上下文：
- 文件：@pricing.py 与 @test_pricing.py
- 当前行为：apply_discount 仅对负数折扣抛出 ValueError
- 期望行为：当 discount_percent > 100 时同样抛出 ValueError，提示信息说明折扣应在 0 到 100 之间

要求：
- 补充参数校验逻辑并在 @test_pricing.py 中增加对应边界测试
- 不要修改 apply_discount 的函数签名
- 完成后运行 pytest 验证所有用例通过
```

## 四、先规划再动手：Plan 模式与会话纪律

面对单文件小改动可以直接开干；但只要满足「跨越多个文件」「引入新架构做法」「缺乏自动化测试」或「改动失败代价高」中的任何一条，就应当先开 **Plan 模式**（规划模式），让 Codex 先调查仓库并向你核对方案，再动手写代码。

- **开启方式**：CLI 中输入 `/plan` 或按 `Shift+Tab`；VS Code 扩展与 Codex App 可直接在输入栏模式菜单切换。
- **引导模板**：告诉它「先读代码、用 5 到 10 条列出预计改动的文件与方案、指出未验证假设和高风险点，在我确认之前不要修改任何文件」。

对于多步骤长任务，还可以在仓库里放一份 `PLANS.md` 模板约束格式：

```markdown
# 执行计划模板

## 任务目标
[一句话说明目标与完成边界]

## 影响分析
- 预计修改文件：
- 潜在关联影响：

## 实施步骤
1. [ ] 补充或确认前置测试
2. [ ] 实施代码修改
3. [ ] 运行测试、类型检查与代码规范校验

## 验收标准
- [ ] 相关测试全部通过
- [ ] 已人工审阅 git diff
```

会话管理遵循一条简单纪律：**一个线程只服务一个工作单元**。同一问题的追问留在原线程以保留推理轨迹；需要并行尝试不同方向时再用 `/fork`（或命令行 `codex fork --last`）分叉；对话变长、上下文接近上限前及时用 `/compact` 压缩，或者直接开 `/new`。

## 五、用 AGENTS.md 与 config.toml 固定工程边界

### 1. AGENTS.md：仓库的持久规则书

Codex 会按层级自动加载 `AGENTS.md` 到会话上下文中，让协作者每次开工都遵守同一套项目约定：

```text
~/.codex/AGENTS.md       # 个人全局默认规则（跨项目生效）
repo/AGENTS.md           # 当前仓库共享规范
repo/src/AGENTS.md       # 子目录局部规则（补充或细化）
```

在 CLI 中运行 `/init` 可生成初始模板。一份实用的 `AGENTS.md` 不必写成长篇大论，说清目录结构、运行与检验命令、代码约定以及禁止事项即可：

```markdown
# AGENTS.md

## 项目概述
Python 定价计算模块，用于订单折扣与汇总计算。

## 常用检查命令
- 运行全部测试：`python -m pytest`
- 代码规范检查：`ruff check .`
- 格式化检查：`black --check .`
- 类型检查：`mypy .`

## 工程约束与禁止事项
- 公共函数必须保留类型注解，不随意修改已对外暴露的函数签名
- 禁止直接推送 main 分支，禁止通过删除或放宽现有测试来让构建通过
- 如无明确要求，不要整目录通读 docs/ 下的无关说明文档，避免污染上下文
```

每次发现 Codex 在同一类问题上反复踩坑，再回手把真正能改变下一次行动的条款补进 `AGENTS.md`；长期经验沉淀的筛选标准可配合阅读[AI Coding 经验沉淀与复盘](/路线篇/人工智能与计算机跨界路线/AI编程经验沉淀与复盘)。

### 2. config.toml：双安全旋钮与运行配置

Codex 的默认行为由全局 `~/.codex/config.toml`、项目 `.codex/config.toml` 以及命令行 `-c` / `-p` 参数共同决定。日常把控安全边界主要靠两个配置项：

- **`sandbox_mode`**（技术能力边界，命令行对应 `-s`）：`read-only`（只读探索，禁改文件与写入执行）、`workspace-write`（仅限当前工作区及临时目录写入，`.git` 与 `.codex` 等受保护路径保持只读）、`danger-full-access`（关闭沙箱，仅用于已有外层容器隔离的环境）。
- **`approval_policy`**（人类审批时机，命令行对应 `-a`）：`on-request`（日常推荐，操作越过预设边界时停下来问你）、`never`（不再逐次确认，须配合严格沙箱使用）。

下面是一份常用且语法符合新版 CLI 规范的 `config.toml` 示例：

```toml
# ~/.codex/config.toml
model = "gpt-5-codex"
sandbox_mode = "workspace-write"
approval_policy = "on-request"

[sandbox_workspace_write]
writable_roots = []
network_access = false

[profiles.strict]
sandbox_mode = "read-only"
approval_policy = "on-request"

[profiles.auto_local]
sandbox_mode = "workspace-write"
approval_policy = "never"
```

需要针对单次任务切换档位时，可直接执行 `codex -p strict` 或用 `-c model="..."` 临时覆盖。

## 六、MCP、Skill 与自动化（Automation）

当任务超出本地代码仓库本身时，可以通过三个层次把能力模块化：

1. **MCP（Model Context Protocol）**：用于连接仓库之外、需要实时读取的外部系统（Issue 跟踪器、数据库、监控平台或网页调试工具）。支持本地进程（STDIO）与远程服务（Streamable HTTP + OAuth）。常用 CLI 配置方式如下，写入后对应生成 `config.toml` 中的 `[mcp_servers.<name>]` 表：

```bash
# 添加远程 Streamable HTTP MCP 服务
codex mcp add github --url https://mcp.github.com

# 添加本地 STDIO MCP 服务（例如内存检索或本地文档服务）
codex mcp add custom-docs -- node /path/to/mcp-server.js

# 查看已配置的 MCP 服务列表
codex mcp list
```

建议每次只接入一两个真正消除「人肉复制粘贴」的高频 MCP 工具，避免同时塞入过多工具说明挤占上下文。

2. **Skill（可复用工作流）**：如果某套提示词和审查步骤在每次任务都要重复输入，适合沉淀为放在 `~/.agents/skills/`（个人全局）或 `.agents/skills/`（仓库团队共享）下的 `SKILL.md`。例如写一份代码审查 Skill：

```markdown
---
name: pr-review
description: 依据团队工程规范审查当前分支的代码改动、测试覆盖率与安全边界。
---

# PR 审查清单

1. 核对功能逻辑与边界条件，检查是否破坏既有调用方。
2. 确认新增或改动逻辑均有对应单元测试，不接受放宽断言。
3. 排查硬编码密钥、注入风险与越权读写，检查是否存在冗余循环或无分页查询。
4. 按严重程度（Critical / High / Medium / Low）分条输出发现与修改建议。
```

3. **Automation（定时调度，Codex App 专属）**：如果说 Skill 定义的是「怎么做」，Automation 定义的就是「什么时候自动做」。在 Codex App 中可以为指定仓库绑定固定时间表（如每天或每周自动拉取变更生成周报、依赖巡检或事故日志摘要），建议先在本地用 Skill 跑稳、确认步骤高度可预测后，再交由 Git Worktree 隔离的定时任务执行。

## 七、测试驱动、代码审查与规范驱动开发

想明显提高复杂修改的成功率，最有效的方法不是堆更长的提示词，而是用测试和书面规范把输出框死：

- **测试驱动（TDD）**：先明确要求 Codex 只写失败测试，自己核对断言是否准确；确认后，再让它改实现代码直到测试全部通过，并禁止修改已有测试。全覆盖测试能把 AI「顺着未设防代码路径投机取巧」的空间压缩到最低。
- **本地与云端代码审查**：交互会话内可用 `/review` 直接做改动检查；在终端或脚本中可用非交互审查命令：

```bash
# 审查当前未提交改动（含暂存、未暂存与未跟踪文件）
codex review --uncommitted

# 对比 main 分支审查当前开发分支改动
codex review --base main

# 审查指定提交的改动
codex review --commit abc1234
```

在 Codex App 的 Diff 面板里可以逐行点击批注，下一轮对话会自动带着行级反馈继续修改；在 Codex Cloud 与 GitHub 集成中，也可在 PR 评论里触发自动审查。

- **规范驱动开发（Spec-Driven Development）**：对于多人协作或需求容易反复的功能，先在仓库（例如 `specs/pricing-multicurrency.md`）写出书面规范、函数接口与验收测试用例，再让 Codex 阅读并严格实现：

````markdown
# specs/pricing-multicurrency.md

## 目标
让 `cart_total` 支持按指定货币结算汇总金额。

## 接口约定
```python
def cart_total(
    items: list[dict],
    discount_percent: float = 0,
    currency: str = "USD",
) -> float:
    ...
```

## 约束与验收
- 汇率从 `config.py` 的 `EXCHANGE_RATES` 读取，不支持的货币抛出 `ValueError`
- 默认 `"USD"` 行为保持向后兼容，补充欧元与日元测试并用 `pytest` 验证
````

随后发出指令：`阅读 @specs/pricing-multicurrency.md，先确认你理解全部接口与异常处理约定，确认无误后再开始修改。`

## 八、常用命令速查与 CLI 进阶

交互式终端内常用斜杠命令与快捷操作：

| 命令或操作 | 作用说明 |
| :--- | :--- |
| `/plan` 或 `Shift+Tab` | 切换至 Plan 规划模式 |
| `/init` | 在当前目录生成初始 `AGENTS.md` |
| `/status` | 查看当前会话状态、活跃模型与 Token 消耗 |
| `/model` | 切换或查看当前模型 |
| `/permissions` | 交互式查看或调整沙箱与审批策略 |
| `/review` 与 `/diff` | 启动代码改动审查或查看当前差异 |
| `/compact` | 压缩较长的会话上下文 |
| `/fork` 与 `/new` | 分叉当前线程，或开启全新空白会话 |
| `/quit` | 退出当前会话 |
| `!命令` | 在会话内直接执行本地 Shell 命令（如 `!git status`、`!pytest`），输出进入上下文 |

常用命令行进阶与跨端衔接：

- **恢复与分叉会话**：本地会话以 JSONL 记录保存在 `~/.codex/sessions/` 中，CLI 与 VS Code 扩展共用这套会话文件（可在终端启动、再到编辑器续跑）。常用命令包括 `codex resume --last`、`codex resume <SESSION_ID>` 与 `codex fork --last`。
- **非交互批处理（脚本 / CI）**：通过 `codex exec`（简写 `codex e`）在无交互终端中执行并导出结果：

```bash
# 非交互运行并将最后一条回复写入文件
codex exec "根据最近提交整理本次发布说明" -o release-notes.md

# 指定严格配置档执行审查
codex -p strict review --base main
```

- **拉回云端改动**：使用 `codex cloud` 浏览云端任务，或用 `codex apply` 将最新 Diff 应用到本地工作区。

## 九、常见排查、适用边界与参考入口

日常遇到异常可先按下列方向定位：

| 现象 | 常见原因与处理方式 |
| :--- | :--- |
| 终端提示找不到 `codex` 命令 | npm 全局二进制目录未加入 `PATH`；运行 `npm config get prefix` 查路径并写入环境配置，重启终端 |
| Windows 下终端交互或工具行为异常 | 建议切换到 **WSL2** 终端安装运行；先跑 `codex doctor` 检查环境 |
| Codex 修改文件或执行命令被反复拦截 | 检查 `config.toml` 中的 `sandbox_mode` 与 `approval_policy`，避免混用已废弃的旧字段（如旧版 `approval_mode` 或 `untrusted`） |
| Codex Cloud 中无法安装新依赖或更新锁文件 | 云端沙箱默认**禁止访问互联网**（安全设计）；涉及装包或拉远程依赖的任务退回本地 CLI 执行 |
| 长对话后输出质量下滑或偏离规范 | 用 `/compact` 压缩历史，或把反复出错的硬规则提炼进 `AGENTS.md` 后 `/new` 重开线程 |

最后认清工具的能力边界同样重要。Codex 最擅长的是**边界清晰的任务**：修有复现测试的 Bug、补全单元测试、单模块重构、格式化维护以及基于清单的 PR 审查。而对于**没有测试保护的重大跨层架构重构**、**高度开放的探索性设计**，或者**需要极强实时同步默契的结对编写**，人依然需要站在问题定义与最终验收的位置上主导节奏。

进一步查阅官方文档与团队长期使用经验，可对照以下入口：

- 官方文档与参考：[OpenAI Codex 文档](https://developers.openai.com/codex) ｜ [Codex Cloud 文档](https://developers.openai.com/codex/cloud) ｜ [OpenAI 定价说明](https://developers.openai.com/pricing)
- 站内延伸阅读：[AI 应用开发与 Agent 工程入门](/路线篇/人工智能与计算机跨界路线/Agent工程师入门指南) ｜ [Google Antigravity 实战入门](/路线篇/人工智能与计算机跨界路线/Antigravity实战入门指南) ｜ [AI Coding 经验沉淀与复盘](/路线篇/人工智能与计算机跨界路线/AI编程经验沉淀与复盘) ｜ [当 AI 成为我的第二套认知系统](/研学篇/当AI成为我的第二套认知系统) ｜ [新生数码装备与工具箱](/入学篇/新生数码装备与工具箱)
