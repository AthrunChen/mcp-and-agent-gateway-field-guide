# MCP 工具 Token 预算与多 Agent 网关实战指南（中文版）

> **在线网页版**：[https://athrunchen.github.io/mcp-and-agent-gateway-field-guide/zh/](https://athrunchen.github.io/mcp-and-agent-gateway-field-guide/zh/)  
> **官方 SDK 接入文档**：[docs.ainestracloud.com/clients/ide-sdk/](https://docs.ainestracloud.com/clients/ide-sdk/?utm_source=github&utm_medium=oss&utm_campaign=mcp-and-agent-gateway-field-guide)

---

## 一、公开模型实时报价（Agent 与工具调用主力）

<!-- LIVE_PRICING_START -->

> 公开目录更新时间：`2026-12-24T16:06:46.922126754Z`（数据来自无鉴权接口 `https://api.ainestracloud.com/api/v1/pricing/public`，共 8 款模型）。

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

## 二、MCP Schema 瘦身与多模型主备容错清单

1. **按仓库裁剪 MCP 工具集**：编码会话控制活跃工具数在 8–15 个（每轮 Schema 开销 `< 4,500 tokens`），避免无关工具每轮重复消耗上下文。
2. **双层前沿路由降本**：架构规划与复杂 Tool Calling 使用 `claude-opus-5-6` / `claude-sonnet-5-6` / `gpt-6.3-astra` / `gemini-4-carbon`，高频提取与容错降级走 `deepseek-v4.1-flash` / `gemini-3.8-flash` / `glm-5.3-flash` / `kimi-k2.7-code` / `qwen-3.8-max` / `minimax-m3`。
3. **CI 自动化冒烟与模板复用**：配合 `npx -y github:AthrunChen/llm-gateway-smoke` 与 `npx -y github:AthrunChen/multi-agent-gateway-starter` 一键验证多协议连通性与主备切换。
4. **已上架官方生态与多架构容器参考实现（7 项官方合入）**：
   - [全球官方 MCP Registry（5 项在架 `active` 服务）](https://registry.modelcontextprotocol.io/v0.1/servers?search=AthrunChen) + **5/5 多架构（`amd64 + arm64`）公开 GHCR Docker 镜像**（支持一行 `docker run --rm -i ghcr.io/athrunchen/<repo>:latest` 直跑）与 [Glama A 级 `ainestra-multimodal-mcp v1.3.0`](https://glama.ai/mcp/servers/AthrunChen/ainestra-multimodal-mcp)；
   - [Dify 官方插件市场 `athrunchen/ainestra`](https://marketplace.dify.ai/plugins/athrunchen/ainestra)、[DeepChat 原生内置供应商](https://github.com/ThinkInAIXYZ/deepchat/pull/2793)、[Awesome MCP Servers](https://sagargupta.online/awesome-mcp-servers/) 与 [Awesome Agent Skills](https://sagargupta.online/awesome-skills/?q=HyperFrames%20AI%20Assets)。
