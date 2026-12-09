# SurviveAUFE · 安徽财经大学生存指南

> **更适合安财学子的生存指南。**  
> 诚信博学 · 知行统一 | Welcome to AUFE. 开源共建。

SurviveAUFE 是一份面向安徽财经大学（Anhui University of Finance and Economics, AUFE）新生与在校生的开源经验指南。本项目部分通用篇章基于 MIT 协议开源项目 [SurviveXJTU](https://github.com/SurviveXJTU/SurviveXJTU.github.io)（AXi）适配改写，在此基础上结合安财校本实际编写经管、金融、会计、跨界与校园生活内容，并收录了关于 AI 协作与科研学习的原创长文（如「[当 AI 成为我的第二套认知系统](./docs/研学篇/当AI成为我的第二套认知系统.md)」「[如何读论文](./docs/研学篇/竞赛与科研/如何读论文.md)」「[你想要成为什么样的人](./docs/人生篇/你想要成为什么样的人.md)」）。

- 在线阅读：[https://b1ue13e.github.io/SurviveAUFE/](https://b1ue13e.github.io/SurviveAUFE/)
- 代码仓库：[https://github.com/b1ue13e/SurviveAUFE](https://github.com/b1ue13e/SurviveAUFE)

## 本地开发与预览

建议使用 Node.js 22+ 与 pnpm：

```bash
# 安装依赖
pnpm install

# 启动本地开发服务器
pnpm dev

# 构建静态站点（输出至 docs/.vitepress/dist）
pnpm build

# 本地预览构建产物
pnpm preview
```

## Giscus 评论区状态

站点内置零外部 npm 依赖的 [Giscus](https://giscus.app/zh-CN) 评论组件，并已完成仓库侧配置：

- **仓库配置就绪**：目标仓库 `b1ue13e/SurviveAUFE` 已开启 GitHub Discussions，并在 `docs/.vitepress/giscus.config.ts` 中配置真实 `repoId`（`R_kgDOWJvuIA`）、分类 `Announcements`（`categoryId: DIC_kwDOWJvuIM4DM3dO`）及 `enabled: true`。
- **评论区状态**：Giscus GitHub App 已可在关联 Discussions 上工作，后续若需调整评论分类或权限，只需在仓库的 [github.com/apps/giscus](https://github.com/apps/giscus) 与 GitHub Discussions 设置中确认授权即可。

## GitHub Pages 部署

仓库已内置 `.github/workflows/deploy.yml`：

1. 在 GitHub 仓库进入 **Settings → Pages**，将 **Source** 设置为 **GitHub Actions**。
2. 推送代码到 `main` 分支（或手动触发 `Deploy VitePress site to Pages` 工作流），Actions 将自动使用 Node 22 与 pnpm 构建 `docs/.vitepress/dist` 并发布。
3. 如使用非根路径子目录仓库名（而非 `<username>.github.io` 根域名），请同步调整 `docs/.vitepress/config.mts` 中的 `base` 字段。

## 参与贡献与自动检查

欢迎安财各校区、各学院的同学和校友共同完善本指南。无论你是否熟悉 Git，都可以选一种顺手的方式参与：

### 方式一：免 Git 站内投稿工作台（推荐）

不熟悉 Git 或暂时没有 GitHub 账号的同学，可以直接打开站内「[投稿与纠错工作台](https://b1ue13e.github.io/SurviveAUFE/前言/投稿工作台)」：

- **站内可视化填表**：支持纠错勘误、补充校内信息与新增攻略，提供纯文本安全预览，并在本地拦截脚本片段及未打码手机号、身份证号。
- **三种免 Git 提交方式**：支持一键生成规范邮件并直发至 `ljylikezmn999@gmail.com`、一键复制标准投稿包，或一键跳转至 GitHub 预填审核单（Issue Form）。
- **GitHub Issue 结构化审核**：仓库 `.github/ISSUE_TEMPLATE/` 内置「内容纠错 / 信息补充」与「新增投稿 / 经验分享」表单，提交后会自动标记 `community-submission`、`待审核` 等标签，经维护同学核实后合并。

### 方式二：通过 GitHub 提交 Pull Request

1. Fork 本仓库并创建新分支（例如 `docs/update-canteen`）。
2. 在 `docs/` 对应目录下修改或新增 Markdown 文档（请保持 UTF-8 无 BOM 编码，内部链接不带 `.md` 后缀）。
3. 本地运行 `pnpm dev` 或 `pnpm build` 确认无死链与构建报错。
4. 提交清晰的 Commit 并发起 Pull Request。

### PR 自动构建与隐私检查

仓库已启用 `.github/workflows/pr-check.yml`，所有向 `main` 分支发起的 Pull Request 均会自动执行以下检查：

1. **全站构建与死链校验**：自动运行 `pnpm install --frozen-lockfile || pnpm install` 与 `pnpm build`，拦截断链、错误站内路径及 Vue/Markdown 模板语法报错。
2. **Markdown 安全与隐私扫描**：自动检查本次 PR 新增或改动的 `.md` 文件，若命中 `<script` / `<iframe>` / 内联事件、`javascript:` 协议链接、疑似未脱敏的 11 位个人手机号或 18 位身份证号、破折号、弯引号及废旧邮箱，工作流将直接失败拦截并给出定位提示。
3. **目录与投稿配置一致性校验**：核验每篇 `docs/**/*.md` 文档是否已同步加入 `config.mts` 侧边栏与 `contribute.config.ts` 投稿清单，并校验两侧不存在失效路径。

更详细的写作规范与征集方向，请参阅站内「[贡献指南](./docs/前言/贡献指南.md)」与「[征集](./docs/前言/征集.md)」。

## 致敬与版权说明

本项目部分通用篇章适配自 MIT 协议开源项目 [SurviveXJTU](https://github.com/SurviveXJTU/SurviveXJTU.github.io)（AXi），同时向国内高校开源生存指南社区（如 [SurviveSJTU](https://survivesjtu.gitbook.io/)、USTC-CS-Guide 等）致敬。

- 原底本版权归属：`Copyright (c) 2023-present AXi / SurviveXJTU Contributors`
- 改编及新增内容版权归属：`Copyright (c) 2026 SurviveAUFE Contributors`

## License

[MIT License](./LICENSE)
