# MCP 发现栈实测基准与多 Agent 网关实战指南（中文版）

> **实时实测基准页**：[https://athrunchen.github.io/mcp-and-agent-gateway-field-guide/benchmarks/](https://athrunchen.github.io/mcp-and-agent-gateway-field-guide/benchmarks/)  
> **在线中文镜像**：[https://athrunchen.github.io/mcp-and-agent-gateway-field-guide/zh/](https://athrunchen.github.io/mcp-and-agent-gateway-field-guide/zh/)  
> **官方 SDK 接入文档**：[docs.ainestracloud.com/clients/ide-sdk/](https://docs.ainestracloud.com/clients/ide-sdk/?utm_source=github&utm_medium=oss&utm_campaign=mcp-and-agent-gateway-field-guide)

---

## 一、MCP / A2A 发现栈与全球官方注册表实测结果

无需任何 API Key，本地运行 `npm run benchmark` 即可复现：

<!-- LIVE_BENCHMARKS_START -->

> 最近实测时间（UTC）：`2026-12-26T10:45:22.548Z`｜探活结果：**8/8 PASS**｜全球官方 MCP Registry 实测在架：**5 个 active 服务**｜完整交互基准页：[Live Benchmarks](https://athrunchen.github.io/mcp-and-agent-gateway-field-guide/benchmarks/)（JSON：[live-benchmarks.json](https://athrunchen.github.io/mcp-and-agent-gateway-field-guide/data/live-benchmarks.json)）

| 发现栈 / 协议探针 | 端点 | 实测状态 | 中位延迟 | 结果 |
| --- | --- | :---: | :---: | :---: |
| MCP Discovery Manifest | `ainestracloud.com/.well-known/mcp.json` | HTTP 200 | 823 ms | PASS |
| A2A Agent Card | `ainestracloud.com/.well-known/agent-card.json` | HTTP 200 | 331 ms | PASS |
| Agent Skills Index | `ainestracloud.com/.well-known/agent-skills/index.json` | HTTP 200 | 321 ms | PASS |
| Marketing llms.txt | `ainestracloud.com/llms.txt` | HTTP 200 | 325 ms | PASS |
| Full Docs Markdown | `docs.ainestracloud.com/llms-full.txt` | HTTP 200 | 1207 ms | PASS |
| Gateway Edge Health | `api.ainestracloud.com/health` | HTTP 200 | 1167 ms | PASS |
| Public Pricing JSON | `api.ainestracloud.com/api/v1/pricing/public` | HTTP 200 | 372 ms | PASS |
| Official MCP Registry | `registry.modelcontextprotocol.io/v0.1/servers?search=AthrunChen` | HTTP 200 | 942 ms | PASS |

<!-- LIVE_BENCHMARKS_END -->

---

## 二、公开模型实时报价（Agent 与工具调用主力）

<!-- LIVE_PRICING_START -->

> 公开目录更新时间：`2026-12-26T07:46:46.902388287Z`（数据来自无鉴权接口 `https://api.ainestracloud.com/api/v1/pricing/public`，共 8 款模型）。

| Agent / 工具调用模型 | 厂商 | 协议 | 公开网关价 (CNY/1M 进/出/缓读) | 相对官价节省 |
| --- | --- | --- | :---: | :---: |
| `claude-fable-5` | Anthropic | Anthropic / OpenAI | ¥14 / ¥70 / ¥1.4 | **80.6%** |
| `claude-opus-4-8` | Anthropic | Anthropic / OpenAI | ¥2 / ¥10 / ¥0.2 | **94.4%** |
| `deepseek-v4-pro` | OpenAI | OpenAI Chat & Responses | ¥0.26 / ¥0.79 / ¥0.01 | **97.2%** |
| `glm-5.2` | OpenAI | OpenAI Chat & Responses | ¥0.27 / ¥0.86 / ¥0.05 | **97.3%** |
| `gpt-5.6-luna` | OpenAI | OpenAI Chat & Responses | ¥0.04 / ¥0.24 / ¥0 | **97.2%** |
| `gpt-5.6-sol` | OpenAI | OpenAI Chat & Responses | ¥0.5 / ¥3 / ¥0.05 | **98.6%** |
| `gpt-5.6-terra` | OpenAI | OpenAI Chat & Responses | ¥0.2 / ¥1.2 / ¥0.02 | **98.6%** |
| `kimi-k3` | OpenAI | OpenAI Chat & Responses | ¥0.54 / ¥2.7 / ¥0.05 | **97.5%** |

<!-- LIVE_PRICING_END -->

---

## 三、MCP Schema 瘦身与多模型主备容错清单

1. **按仓库裁剪 MCP 工具集**：编码会话控制活跃工具数在 8–15 个（每轮 Schema 开销 `< 4,500 tokens`）；40 个未裁剪工具在 100 场 40 轮会话下就会产生 `56M` Schema 输入 Token，开启 80% 提示词缓存可立省大幅输入成本。
2. **双层前沿路由降本**：架构规划与复杂 Tool Calling 使用 `claude-opus-5-6` / `claude-sonnet-5-6` / `gpt-6.3-astra` / `gemini-4-carbon`，高频提取与容错降级走 `deepseek-v4.1-flash` / `gemini-3.8-flash` / `glm-5.3-flash` / `kimi-k2.7-code` / `qwen-3.8-max` / `minimax-m3`。
3. **CI 自动化冒烟与模板复用**：配合 `npx -y github:AthrunChen/llm-gateway-smoke` 与 `npx -y github:AthrunChen/multi-agent-gateway-starter` 一键验证多协议连通性与主备切换。
4. **已上架官方生态与多架构容器参考实现（11 项官方合入）**：
   - [全球官方 MCP Registry（5 项在架 `active` 服务）](https://registry.modelcontextprotocol.io/v0.1/servers?search=AthrunChen) + **5/5 多架构（`amd64 + arm64`）公开 GHCR Docker 镜像**与 [Glama A 级 `ainestra-multimodal-mcp v1.3.0`](https://glama.ai/mcp/servers/AthrunChen/ainestra-multimodal-mcp)；
   - [Dify 官方插件市场 `athrunchen/ainestra`](https://marketplace.dify.ai/plugins/athrunchen/ainestra)、[ComfyUI v1.1.0](https://github.com/AthrunChen/comfyui-ainestra-nodes)、[DeepChat 原生内置供应商](https://github.com/ThinkInAIXYZ/deepchat/pull/2793)、TensorBlock MCP Index 与 [Awesome MCP/Skills 目录](https://sagargupta.online/awesome-mcp-servers/)。
