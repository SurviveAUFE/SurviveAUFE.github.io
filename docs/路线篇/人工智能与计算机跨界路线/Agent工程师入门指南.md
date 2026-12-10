# AI 应用开发与 Agent 工程入门路线

这篇路线面向准备切入 **AI 应用开发与 Agent 工程** 的同学：围绕现有大模型，把搜索、工具、上下文与业务系统衔接起来，让模型能够稳定完成具体任务。

动手前要先建立一个清醒认知：AI 应用本身并没有太多高不可攀的黑箱，真正决定项目能不能落地、面试能不能聊深、线上能不能扛住异常的，往往还是扎实的计算机与工程基础（数据库索引与事务、HTTP/SSE 网络协议、超时重试与自动化测试验收）。阅读下文每一个模块时，可以始终对照两个验收问题：**学完能做出什么东西，以及用什么办法验证自己确实学会了。**

## 一、LLM 基础：先把一次模型调用看明白

这一阶段是后续所有系统设计的底座，目标是看懂底层机制，并把精力集中到调用过程中真正影响系统行为的问题上。

### 1. 生成机制、Token 与上下文窗口

- **生成底座**：理解 Transformer 结构、预训练、指令微调与对齐（RLHF / RLAIF），分清两个核心机制：自回归生成（根据上文预测下一个 Token）与上下文学习（In-Context Learning，模型如何在当前给定的指令与示例下完成任务）。入门可先看 [图解 Transformer（Illustrated Transformer）](https://jalammar.github.io/illustrated-transformer/)，再逐步补齐训练与对齐基础。
- **Token 与窗口余量**：分清分词化（Tokenization）、输入 Token、输出 Token、上下文窗口与最大输出长度。英文单词与中文汉字均与 Token 数量不存在固定一一对应关系；系统提示、对话历史、工具 Schema 与检索材料都在抢占同一份输入空间，还要为模型输出留出足够余量。
- **上下文溢出与迷失在中间**：当请求接近或超出窗口限制时，程序必须有明确策略（裁剪旧对话、摘要压缩或精简检索片段）。同时，上下文更长不代表每条信息都被同等地利用，「迷失在中间（Lost in the Middle）」现象表明放在长上下文中段的证据更容易被忽略。计数与边界机制可参考 [OpenAI Token 与计数文档](https://help.openai.com/en/articles/4936856-what-are-tokens-and-how-to-count-them)。

### 2. 采样参数与适用边界

常见控制生成随机性与终止的采样参数包括：`temperature`、`top_p`、`top_k`、`frequency_penalty`、`presence_penalty`、`seed` 以及 `stop`（停止序列）。学习时要关注它们如何影响候选词采样范围、重复抑制与终止条件，同时注意两条边界：**不要把某一份文档的参数清单当成所有供应商接口都支持的统一标准，也不要把低 `temperature` 等同于事实一定正确**（`seed` 同样不能在所有服务端实现下保证绝对无差异复现）。参数细节可对照 [vLLM SamplingParams 参考文档](https://docs.vllm.ai/en/v0.6.4/dev/sampling_params.html) 及实际调用模型的官方说明。

### 3. 模型分工、API 协议与流式/结构化输出

- **模型分工**：对话模型、推理模型、多模态模型、Embedding 模型、Rerank 模型与实时语音模型各司其职。Embedding 负责把文本表示为向量，Rerank 负责对召回候选精排，二者在链路中的位置与生成模型完全不同。
- **API 请求抽象**：读懂 `messages` / `input`、各角色（`system`、`user`、`assistant`、`tool`）的职责，以及 `model`、`tools`、`tool_choice`、`response_format`、`stream`、`usage` 与 `finish_reason` / `stop_reason` 等核心字段，换用不同厂商 SDK 时能快速找到对应映射。可对照比较 [OpenAI Chat Completions](https://platform.openai.com/docs/api-reference/chat/create)、[OpenAI Responses](https://platform.openai.com/docs/api-reference/responses)、[Claude Messages](https://platform.claude.com/docs/en/build-with-claude/working-with-messages) 与 [Claude Stop Reasons](https://docs.anthropic.com/en/api/handling-stop-reasons)。
- **流式输出（Streaming）**：前端「打字机效果」只是表象，应用层需要完整处理 SSE 事件流、增量文本、工具调用参数分片到达、网络断连、用户主动取消以及半截响应的清理恢复，见 [OpenAI 流式响应指南](https://platform.openai.com/docs/guides/streaming-responses) 与 [Claude Streaming](https://docs.anthropic.com/en/docs/build-with-claude/streaming)。
- **结构化输出（Structured Outputs）**：JSON Mode 只尽量约束 JSON 语法，而按 JSON Schema 约束的结构化输出进一步限定字段名、类型、必填项、枚举与嵌套对象。但必须记住：**结构合法不代表字段里的业务判断和实体抽取一定正确**，代码层依然要处理模型拒答、输出截断、语义校验失败以及局部修复重试。参考 [JSON Schema 基础](https://json-schema.org/understanding-json-schema/basics) 与 [OpenAI Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs)。

### 4. 工具调用、多轮会话与 Embedding

- **工具调用（Tool / Function Calling）**：严格区分「模型提出调用请求」与「业务系统执行工具」。你提供工具说明与参数 Schema，模型产出调用请求，业务系统校验权限、校验参数并真正执行，再按 `tool_call_id` 准确对应回传成功结果或错误信息（并处理并行发起多次调用时的分别回填）。详见 [OpenAI Function Calling](https://developers.openai.com/api/docs/guides/function-calling) 与 [Claude Tool Use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview)。
- **多轮会话与记忆状态**：无状态请求接口不会自动记住界面上的聊天记录。要么由后端维护历史列表、摘要压缩与长短期记忆，要么按文档约定使用供应商提供的会话状态机制（须清楚每轮实际传进了哪些上下文），详见 [OpenAI Conversation State](https://developers.openai.com/api/docs/guides/conversation-state)。
- **Embedding 与相似度**：掌握文本向量化、向量维度、单位向量归一化、余弦相似度 / 点积 / L2 距离、模型选型与批量生成开销，详见 [OpenAI Embeddings](https://platform.openai.com/docs/guides/embeddings)。

::: tip 阶段实战项目 1：大模型 API Playground
- **功能要求**：自己动手写一个整合基础对话、流式响应（含中途取消与错误恢复）、JSON Schema 结构化输出、至少 1 个本地工具调用以及 Embedding 相似度计算的小应用；记录每次请求的模型名、输入输出、Token 用量与延迟，并对比至少两个模型或两家供应商的接口差异。
- **验收标准**：能脱离框架黑箱，完整讲清「请求发送 -> 事件流返回 -> 工具调用与回填 -> 结束原因判断」全链路；能现场演示工具报错或结构化校验失败时程序如何兜底；仓库保留清晰 README、运行步骤、示例请求与自动化测试用例。
:::

## 二、Prompt Engineering：把任务、材料和验收说清楚

这一部分不单独设置孤立项目，而是作为方法论直接放进后续所有工程项目里接受测试集验证。

1. **提示词核心构成**：明确包含角色职责、任务目标、上下文、输入数据、输出格式、边界约束与拒答规则（如知识库问答必须交代资料不足时怎么回答、引用如何标注、哪些请求属于越界）。参考 [OpenAI Prompt Engineering](https://platform.openai.com/docs/guides/prompt-engineering) 与 [Claude 提示词指南](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/overview)。
2. **常见策略与边界**：Zero-shot 靠直给要求完成，而边界条件复杂时用少量贴近真实样本的 Few-shot 示例往往比继续堆砌形容词更稳定（见 [Few-shot 指南](https://www.promptingguide.ai/zh/techniques/fewshot)）。进一步可理解拆解推理的 [CoT](https://www.promptingguide.ai/zh/techniques/cot)、结合工具观察推进的 [ReAct](https://www.promptingguide.ai/zh/techniques/react) 以及让模型复核改写的 [Reflexion](https://www.promptingguide.ai/zh/techniques/reflexion)。需要特别避开一个误区：**面对专门训练过的推理模型，强行追加「请一步一步思考」未必带来收益**，建议对照 [OpenAI 推理模型提示建议](https://developers.openai.com/api/docs/guides/reasoning-best-practices) 调整写法。
3. **验证习惯**：模型自查之后依然必须依赖外部依据（测试脚本、Schema 校验、原文引用核对或人工复审），不能仅凭模型口头回复「已核对无误」就放行。**后续每个项目的 README 里，至少记录 3 组同一批输入在 Prompt 修改前后的对比结果**，写明改了哪里、修了什么错误、有没有顺带引入新回归，再决定是否保留。

## 三、RAG：把资料变成可检索、可引用的证据

当系统需要接入校内文档、企业私有资料或持续更新的知识库时，RAG 负责把外部证据精准召回并放进当轮上下文，顺着完整流水线排查才能找准瓶颈。

### 1. 解析与分块：源头决定检索上限

PDF、Word、HTML、Markdown、源码、表格以及图片 OCR 在结构上完全不同，不能用一套纯文本提取一刀切。一旦表格行列错位、章节标题丢失或代码块被腰斩，后面的向量模型再强也救不回来。加载方法可看 [LlamaIndex 文档加载指南](https://docs.llamaindex.ai/en/stable/module_guides/loading/)。

分块（Chunking）需要对比固定长度、语义分块、按 Markdown / 代码语法边界分块、父子文档分块（小块命中、大块送入上下文）以及滑动窗口重叠（Overlap），结合自己的真实文本做消融测试，参考 [Pinecone 分块策略](https://www.pinecone.io/learn/chunking-strategies/)。

### 2. 向量、关键词与元数据权限混合检索

- **向量库与索引**：常用方案包括 FAISS、Milvus、Qdrant、Weaviate、Chroma、Pinecone、pgvector 与 Redis Stack，底层涉及 FLAT、IVF、HNSW、PQ 等索引。入门建议先选一种（如 `pgvector` 或轻量本地库）把增删改查跑通，再根据数据规模、延迟和召回要求权衡索引方案，参考 [Pinecone 向量数据库入门](https://www.pinecone.io/learn/vector-database/)。
- **混合检索（Hybrid Search）**：遇到课程编号、报错码、专有缩写或型号时，纯向量检索容易丢字面精确匹配，需结合 **BM25** 等关键词检索并用倒数排名融合（RRF）及多查询改写补足，详见 [Pinecone 混合检索](https://www.pinecone.io/learn/hybrid-search/)。
- **元数据与权限过滤**：在切片时保留文档来源、标题、章节、更新时间与权限标签，并权衡「先过滤权限再检索（Pre-filtering）」与「先检索再过滤（Post-filtering）」对召回数量和越权泄露的影响，确保无权限片段绝不进入模型上下文。

### 3. 重排、引用生成与持续评估

- **粗排 + 精排**：先由双编码器向量检索快速召回候选片段，再用交叉编码器模型（如 `bge-reranker`、Cohere Rerank、Jina Rerank）按问题与片段的细粒度相关性重排，见 [Cohere Reranking 文档](https://docs.cohere.com/docs/reranking)。
- **忠实引用与拒答**：把重排后的片段组织进上下文时要留意「迷失在中间」问题，要求严格依据检索到的证据作答并给出原文位置；资料未覆盖或片段之间冲突时明确拒答。参考 [Pinecone RAG 流程梳理](https://www.pinecone.io/learn/retrieval-augmented-generation/)。
- **评估与进阶边界**：围绕检索准确率、召回率、答案忠实度（Faithfulness）、上下文相关性与幻觉率建立评测基线（参考 [Ragas 文档](https://docs.ragas.io/)）。至于 Query Rewrite、HyDE、Self-Query、Agentic RAG 乃至 [Microsoft GraphRAG](https://github.com/microsoft/graphrag)，务必等基础流程暴露出跨文档推理或歧义查询等具体失败后再按需引入。

::: tip 阶段实战项目 2：RAG + Tool Calling Agent
- **功能要求**：支持导入 Markdown 与 PDF 文档并完成结构化切分、向量化入库与检索，生成带明确来源引用的回答并在无依据时主动拒答；至少实现 2 个实用工具（如网页检索、计算器、本地文件读取或时间查询），由 Agent 根据问题自主决定是否检库或调工具；记录每步任务进展摘要、工具入参与返回结果供回溯复盘（注意进展摘要仅用于解释执行路径，不等同于模型内部推理全景）。
- **测试与验收**：自建**至少 20 条测试题**，覆盖单文档直查、跨文档关联、需工具计算、资料无答案（检验拒答）以及工具返回异常五类情况；验收时须讲清权限过滤、模型工具调用与普通函数调用的边界，并拿出检索结果、回答质量评估与失败案例分析。
:::

## 四、Agent 应用：跑通循环，理解 Harness

把前几部分拼成真正自主推进任务的 Agent 时，先把架构边界划清，比一上来套用复杂编排框架更重要。

### 1. Chatbot、Workflow 与 Agent 的取舍

- **Chatbot**：围绕单轮或多轮对话交互，不主导外部环境长链操作。
- **Workflow**：由代码提前固定编排执行顺序与分支条件，路径可预测、易调试。
- **Agent**：由模型根据当前上下文与上一步工具反馈动态决定下一步动作，直至达成目标。

并非所有业务都要做成高度自主的 Agent；只要固定工作流加几次模型调用就能稳定解决的问题，用 Workflow 往往更省成本也更可控。系统对比见 Anthropic 的 [Building Effective Agents](https://www.anthropic.com/engineering/building-effective-agents)，中文概念入门可辅助阅读 [AI Agent 白皮书中文译文](https://arthurchiao.art/blog/ai-agent-white-paper-zh/)。

### 2. 跟踪 Agent Loop 与极简 Harness

Agent 的核心循环可以浓缩为一句话：**模型提出下一步动作 -> 系统校验并执行工具 -> 执行结果回填上下文 -> 模型基于新事实继续推进，直到完成任务或触发终止条件**。详细生命周期可参考 [Claude Agent Loop 文档](https://code.claude.com/docs/en/agent-sdk/agent-loop)。

如果想从零看清 Agent Loop 与支撑它运转的 Harness（工具封装、权限校验、循环调度与 TUI 交互层）在真实代码里是怎么写出来的，建议直接研读开源项目 [Pi（earendil-works/pi）](https://github.com/earendil-works/pi)。它的整体结构足够精简直接，没有层层包装的厚重抽象，非常适合先读懂「模型与循环怎样接在一起」，再回过头理解更复杂的商业编程代理。

## 五、补齐工程闭环：状态、安全边界、评测与上线验收

原书前面提到的各种模块一旦要真正在课程项目、实习或生产环境中跑起来，最后必须补齐下面四块工程底座，否则很容易停在「本地演示能跑、换批输入就崩」的阶段：

1. **状态与记忆分工**：明确哪些信息随用随丢（单轮临时检索结果）、哪些在会话内滑动裁剪与定期摘要（短期记忆），以及哪些结构化事实（用户偏好、业务订单、文档索引）必须落盘进关系数据库或向量库持久化，避免靠无限堆长聊天窗口充当内存。
2. **安全护栏与成本上限**：所有 Agent 循环必须硬性设置最大步数（`max_steps`）、单次工具超时、Token/费用上限、参数白名单与读写分级权限；凡涉及修改数据库、发邮件或删文件的外部写操作，应加设二次确认（Human-in-the-loop）。
3. **全链路可观测性（Trace）**：把每一轮的用户输入、组装后的完整上下文长度、模型参数、工具调用入参/出参、单步耗时、Token 消耗与 `finish_reason` 完整记录下来。没有 Trace，线上出现幻觉或死循环时根本无从定位。
4. **离线回归评测与最终交付**：把你在 Playground 与 RAG 阶段积累的测试集固化为自动化回归脚本；每次调整模型版本、改写 Prompt 或更换切分参数，都在同一批样本上重跑通过率、幻觉率、平均耗时与单次成本。最终交付仓库应具备清晰 README、环境变量模板、一键运行与测试命令、真实评测对比表及失败案例分析，并在面试或答辩中能把这套取舍讲透。

- 站内配套阅读：[深度学习与大模型实践](/路线篇/人工智能与计算机跨界路线/深度学习与大模型实践) ｜ [OpenAI Codex 实战入门](/路线篇/人工智能与计算机跨界路线/Codex实战入门指南) ｜ [Google Antigravity 实战入门](/路线篇/人工智能与计算机跨界路线/Antigravity实战入门指南) ｜ [AI Coding 经验沉淀与复盘](/路线篇/人工智能与计算机跨界路线/AI编程经验沉淀与复盘)
