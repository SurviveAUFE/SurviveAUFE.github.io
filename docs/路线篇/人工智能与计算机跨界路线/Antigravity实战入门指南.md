# Google Antigravity（AGY）实战入门指南

Google Antigravity（简称 AGY）是一套面向代理协作的开发与工作流平台，提供桌面端应用（Antigravity App）、终端命令行（`agy` CLI）、主流 IDE 扩展以及云端远程代理。和只做单轮代码补全的插件相比，Antigravity 更适合用来接管「工具调用密集、需要读大量资料或跨文件查验」的工程与知识库杂活：把复杂验证和反复修改交给带合适沙箱权限的 Agent，人只盯住关键决策与最终验收。

## 一、入口选择、初始化设置与账号网络避坑

### 1. 选择合适入口并完成安装

各入口共享同一套 Google 账号配置与使用额度，日常不必全部装齐，按习惯选主入口即可：

- **Antigravity App（推荐主力入口）**：集成最完整，包含侧边栏内置浏览器、PDF 阅读器、Markdown 预览、插件市场与定时任务面板。前往 [antigravity.google/download](https://antigravity.google/download) 下载对应系统安装包（macOS 13+ / Windows 10/11 / Linux）。
- **Antigravity CLI（`agy`）**：适合终端工作流以及被外部工具（如 Obsidian 插件）调用。常用安装与校验命令如下：

```bash
# macOS / Linux（默认安装到 ~/.local/bin/agy）
curl -fsSL https://antigravity.google/cli/install.sh | bash

# Windows PowerShell（默认安装到 %LOCALAPPDATA%\agy\bin）
irm https://antigravity.google/cli/install.ps1 | iex

# Windows CMD
curl -fsSL https://antigravity.google/cli/install.cmd -o install.cmd && install.cmd && del install.cmd

# 验证安装并启动交互终端（配置文件位于 ~/.gemini/antigravity-cli/settings.json）
agy --version
agy
```

- **IDE 扩展与独立 IDE**：在 VS Code 扩展市场搜索安装 `Google.google-antigravity`，或直接使用官方提供的独立 Antigravity IDE。
- **第三方界面汉化（可选）**：如需全中文界面辅助适应，可自行查阅 GitHub 开源汉化工具 [Antigravity-Hans](https://github.com/yuexps/Antigravity-Hans)（使用第三方补丁前请核验版本兼容性与仓库来源）。

### 2. 打开后先检查三项初始化设置

首次启动桌面端打开本地文件夹作为 Project（支持一个项目挂载多个目录）后，建议先看清三处控制开关：

1. **核对工作目录与 Git Worktree**：输入框上方会显示当前绑定目录；若目录属于 Git 仓库，分支菜单里通常支持开启新工作树（`Work in a New Worktree`）。需要改动代码或大批量改文件时，优先让 Agent 在独立工作树里修改，确认 Diff 无误再合回主工作区。
2. **新手先锁定人工审核模式**：Antigravity 使用统一权限引擎，规则优先级为 **Deny > Ask > Allow**（资源规则形如 `action(target)`）。刚上手建议保持 `Request Review / Ask`，每条终端命令和敏感操作确认后再放行，切勿一上来就打开无限制自动执行（`Always proceed / Turbo`）。
3. **按需开启浏览器子代理权限**：进入 `Settings -> General`（右下/左下设置入口），可细调文件、终端、MCP 与计划审核策略；提前安装好 Chrome 并放开浏览器子代理所需的网页操作与脚本执行权限，后续即可在对话里用 `/browser` 自动打开本地页面验收。

### 3. 网络环境与账号订阅避坑

- **节点环境尽量保持干净**：首次登录若提示「当前地区未开放」，不要连续盲目重试，切到稳定、支持且尽量独享的合规网络节点后，清理浏览器缓存并刷新页面再重新登录；尽量避免使用多人高频混用的高风险共享节点，以降低触发风控验证的概率。
- **善用正规学生与官方订阅**：订阅额度应优先通过 Google 官方页面或符合条件的高校学生教育优惠通道办理，核实学校邮箱与个人 Google 账号归属；不建议使用来源不明的拼车账号或违规跨区购买方案，以免中途掉权或封号导致历史会话与工作流丢失。

## 二、知识库与文档工作流：Obsidian + Notion MCP + Claudian

这类「读写工具多、单步结构化 JSON 交互密集」的知识整理任务，如果直接用昂贵的按量计费推理接口跑，额度消耗很快。配合 Antigravity 的内置插件与高速轻量 Flash 档模型，可以显著降低单次整理成本。

### 1. 通过 Marketplace 接入 Notion MCP

1. 在左侧 `Customizations -> Marketplace` 中搜索 `Notion`，点击右侧 `+` 启动接入。
2. 按浏览器跳转提示登录自己的 Notion 账号，精确勾选授权读写的页面或数据库范围；授权完成后复制页面生成的授权码并回填回 Antigravity。
3. 打开 Notion 插件详情页查看 `Accounts`，确认状态显示 `CONNECTED`，再用对话实测查询一条已授权页面，确认读写权限正常。

同时建议定期点开 `Customizations` 面板，查看已加载 Rules、Skills 与 MCP 工具的明细及 Token 占用；规则和 MCP 接得过多时适当精简，避免无谓挤占每轮上下文。新版 App 内建的 PDF 阅读器与 Markdown 预览也适合直接读论文或资料时对照整理。

### 2. 用 Claudian 把 `agy` 拉进 Obsidian

如果平时主力在 Obsidian 记笔记，不想在编辑器和桌面端之间频繁切窗，可以借助社区插件 **Claudian**（作者 Yishen Tu，仓库 [YishenTu/claudian](https://github.com/YishenTu/claudian)）直接把笔记库作为 Agent 工作目录：

1. 先按第一节安装并登录好本地 **`agy` CLI**（Claudian 调用的是本地命令行，仅装桌面 App 不够），在终端跑一次 `agy` 确认登录态正常。
2. 在 Obsidian `设置 -> 第三方插件 -> 社区插件` 中浏览搜索 `Claudian`，认准作者 `Yishen Tu` 后安装启用（注意区分同名分叉插件）。
3. 在 Claudian 设置里切换到 Antigravity 后端并启用开关，插件会自动识别本地 CLI 与可用模型；在侧边栏调出对话面板、选好合适的 Flash 档模型后，即可直接用 `@` 引用库内笔记或文件夹，或划选段落让它就地润色改写。

## 三、复杂排错与多代理协作：优先 `/boost`，慎用 `/teamwork`

真遇到跨文件调用链摸不清、偶现 Bug 定位困难时，单靠普通单轮对话容易越改越乱，可以按需调用内建工作流命令，但两者的代价差异很大：

- **优先用 `/boost`（付费套餐可用）**：触发三阶段多代理深推理管线（目标拆解 -> 在隔离环境分派子代理调研或实现 -> 交叉验证与汇总结果）。遇到复杂排查时，推荐固定加一句「只查不改」：

```text
/boost 调查 [具体报错或异常现象]
1. 先通读相关源码，梳理完整调用路径与触发条件
2. 本轮不要修改任何文件
3. 给出有文件行号支撑的结论、未排除的疑点以及下一步验证方法
```

确认根因准确后再让它动手修复，能大幅降低多代理并发误改仓库的风险。另外需要注意，Antigravity 的子代理完成一轮任务后默认会保持空闲待命状态而不是立刻销毁，因此紧接着追问相关细节时，通常可以沿用此前已读入的代码上下文继续分析。

- **慎用 `/teamwork`**：相比 `/boost`，`/teamwork` 会组织规模更大、周期更长的子代理团队并执行多轮对抗审查，收敛速度慢且额度消耗明显偏高。除非确实要做超大规模跨目录重构，且你在提示词里明确要求缩小团队规模并切到 Flash 档轻量模型，否则日常九成以上的疑难排查直接使用 `/boost` 已经足够利落。

## 四、前端验收与插件生态：`/browser` 与内置浏览器

改网页或做前端页面时，常见问题是「编译没报错，浏览器里却错位」。此时不必人肉切出去反复点刷新：

- **用 `/browser` 做自动化对照验收**：输入 `/browser` 后，Antigravity 会调起浏览器子代理访问本地开发端口，按指令点击交互组件、切换桌面与移动端视口宽度，并截图回传对照参考图修正细节。
- **善用右侧边栏内置浏览器**：新版桌面端支持在右侧辅助栏直接内嵌预览网页效果，边改代码边实时对照，进一步减少切窗干扰。
- **补充现代前端规范插件**：如果发现生成的页面样式偏向陈旧，可在 `Customizations -> Marketplace` 中按需搜索安装类似 `Chrome Modern Web Guidance` 的前端规范类插件，或按需要接入 Google Docs / Sheets / Drive 等协作插件。

## 五、外出协作：Remote Control 与 Remote Agents 怎么选

Antigravity 提供两种容易混淆但适用前提完全不同的远程方式：

| 对比维度 | Remote Control（远程控制本机/服务器） | Remote Agents（云端远程代理） |
| :--- | :--- | :--- |
| **执行位置** | 你自己开机并联网的电脑或服务器本地环境 | Google 托管的云端隔离环境 |
| **断网/合盖后是否继续** | 否，宿主机需保持开机在线 | 是，关闭浏览器或电脑休眠后云端照常执行 |
| **开启与使用方式** | 设置里开启 `Settings -> Application -> Enable Remote Control`（可自定义设备名），在任意设备浏览器访问 `https://antigravity.google.com` 切换实例接管 | 在 Web、App 或 CLI 发起远程会话（面向个人账号 Google AI Pro / Ultra 逐步开放），支持绑定 GitHub 仓库、Google Drive 与本地上传文件 |
| **适合场景** | 人离开工位后用手机继续驱动本地环境、查看进度或发新指令 | 长耗时任务后台推进、跨设备接力整理不依赖本机算力的仓库或文档 |

需要注意，Remote Agents 拥有独立的全局权限面板（`Settings -> General -> Permissions -> Remote`，或 CLI `/config -> Remote Agent`），配置时单独核对一次规则即可。

## 六、模型分流、额度池与权限边界

1. **按任务性质分流模型**：日常知识库梳理、Notion MCP 连续读写、`/browser` 页面微调以及一般性 `/boost` 排查，优先交给 **Flash 档 Gemini 模型**，兼顾响应速度与额度余量；把用量更紧张的旗舰推理模型留给真正卡壳的单点难题。
2. **分开盯紧不同模型家族的额度池**：在模型选择菜单的用量详情中，可以看到不同模型组的周额度（Weekly limit）以及滚动刷新池（如 5 小时窗口）。**最容易提前抽干配额的错误，就是顶着高消耗旗舰模型直接开 `/boost` 或 `/teamwork`**；遇到工具调用特别多的重活，先切回 Flash 档再派发。
3. **守住文件与终端权限底线**：千万不要把 `Always proceed / Turbo` 当成普通「加速档」。涉及删除文件、批量改配置或操作关键仓库前，优先使用 Worktree 隔离，并确保设置里的工具权限、命令黑白名单与浏览器域名允许列表已经收紧到位。

## 七、高频斜杠命令速查与官方入口

日常不需要死记硬背全部开关，下面这组常用斜杠命令已覆盖绝大多数开发与文档场景（在 CLI 中随时输入 `/help` 可查看当前版本完整命令列表）：

| 命令 | 典型使用场景 | 搭配建议 |
| :--- | :--- | :--- |
| `/plan` | 需求复杂、跨多个文件、动手前先定方案 | 可配合 `/grill-me` 先逐项厘清需求边界后再开干 |
| `/goal` | 目标清晰、验收标准与测试命令已明确 | 写清交付物与必须通过的验证命令再启动 |
| `/boost` | 疑难 Bug 定位、复杂调用链排查 | 先限定「只调查、列出证据、不改代码」，确认根因再改 |
| `/browser` | 前端界面、响应式布局或交互流程验收 | 搭配 Flash 档模型自动截图对比参考图 |
| `/compact` | 长对话导致上下文变慢或偏离重点 | 及时压缩前序对话历史后再继续 |
| `/schedule` | 定期整理目录变更或周期性巡检 | 仅对流程高度可预测的固定任务启用定时调度 |

进一步查阅更新日志、权限规范与 CLI 详细参数，建议直接以官方在线文档为准（在文档 URL 末尾加 `.md` 也可直接查看纯 Markdown 版本）：

- 官方文档入口：[快速上手（Getting Started）](https://antigravity.google/docs/getting-started) ｜ [更新日志（Changelog）](https://antigravity.google/docs/changelog) ｜ [权限与安全（Permissions）](https://antigravity.google/docs/permissions)
- 专项机制说明：[Boost 深推理（/boost）](https://antigravity.google/docs/boost) ｜ [远程控制（Remote Control）](https://antigravity.google/docs/remote-control) ｜ [云端远程代理（Remote Agents）](https://antigravity.google/docs/remote-agents)
- 站内配套阅读：[AI 应用开发与 Agent 工程入门](/路线篇/人工智能与计算机跨界路线/Agent工程师入门指南) ｜ [OpenAI Codex 实战入门](/路线篇/人工智能与计算机跨界路线/Codex实战入门指南) ｜ [AI Coding 经验沉淀与复盘](/路线篇/人工智能与计算机跨界路线/AI编程经验沉淀与复盘) ｜ [当 AI 成为我的第二套认知系统](/研学篇/当AI成为我的第二套认知系统)
