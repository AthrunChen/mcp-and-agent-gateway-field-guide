# MCP Server Token Budget & Multi-Agent LLM Gateway Field Guide

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Live Web Mirror](https://img.shields.io/badge/GitHub%20Pages-Live%20Field%20Guide-0f766e)](https://athrunchen.github.io/mcp-and-agent-gateway-field-guide/)

> **Live Web Mirror (EN + ZH)**: [https://athrunchen.github.io/mcp-and-agent-gateway-field-guide/](https://athrunchen.github.io/mcp-and-agent-gateway-field-guide/)  
> **中文实战版**：[docs/zh-guide.md](./docs/zh-guide.md) · [中文在线镜像页](https://athrunchen.github.io/mcp-and-agent-gateway-field-guide/zh/)

An open-source, daily-refreshed engineering field guide for keeping **Model Context Protocol (MCP)** tool-schema overhead under control, verifying multi-protocol LLM gateways in CI, and wiring automatic multi-model failover across **OpenAI Agents SDK, LangGraph, Pydantic AI, Vercel AI SDK, Claude Code, n8n, and ComfyUI** using 2026-12 frontier models (**Claude 5.6, GPT-6.3/6.2, Gemini 4/3.8, DeepSeek V4.1, GLM 5.3, Kimi K3/K2.7-Code, Qwen 3.8 Max, MiniMax M3**) via [Ainestra Cloud](https://ainestracloud.com/?utm_source=github&utm_medium=oss&utm_campaign=mcp-and-agent-gateway-field-guide).

---

## 2026-12 Frontier Agent & Tool-Calling Tiers

| Graph Role | Frontier Model Picks | Protocol |
| --- | --- | --- |
| **Planner / Tool Orchestration** | `claude-opus-5-6` · `claude-sonnet-5-6` · `gpt-6.3-astra` · `gemini-4-carbon` | Anthropic / OpenAI / Gemini |
| **Fast Worker / JSON Extraction** | `gpt-6.2-sol` · `gemini-3.8-flash` · `qwen-3.8-max` · `kimi-k2.7-code` | OpenAI Chat & Responses |
| **429/5xx Automatic Fallback** | `deepseek-v4.1-flash` · `deepseek-v4-pro` · `glm-5.3-flash` · `minimax-m3` | OpenAI Compatible |

---

## Live Public Agent & Tool-Calling Model Pricing

<!-- LIVE_PRICING_START -->

> Public catalog updated: `2026-12-24T16:06:46.922126754Z` (from unauthenticated `https://api.ainestracloud.com/api/v1/pricing/public`, 8 models).

| Agent & Tool-Calling Model | Vendor | Protocol | Gateway Public (CNY/1M In/Out/Cache) | Savings |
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

## MCP Tool-Schema Token Budget Guardrails

Every active MCP tool injects its JSON Schema into every single LLM turn:
- **30 tools × 350 tokens/tool = 10,500 tokens/turn** (`420,000` input tokens over a 40-turn session before user code or file diffs are even counted!).
- **Recommended CI gate**: run `npx -y github:AthrunChen/mcp-tool-token-budget demo` and enforce a `< 4,500 tokens/turn` ceiling for coding assistants and `< 3,000 tokens/turn` for ops/n8n agents.

---

## Multi-Agent SDK Failover & Routing Quickstarts

```bash
# 1. Audit MCP tool schema token footprint
npx -y github:AthrunChen/mcp-tool-token-budget demo

# 2. Scaffold LangGraph, Pydantic AI, OpenAI Agents & Vercel AI SDK with 429/5xx failover
npx -y github:AthrunChen/multi-agent-gateway-starter demo

# 3. Verify 7-lane gateway conformance (Chat, Responses, Anthropic, Images, Failover)
npx -y github:AthrunChen/llm-gateway-smoke demo

# 4. Run zero-dep multimodal MCP server (v1.3.0: Official MCP Registry, Glama A, Multi-Arch GHCR Docker)
docker run --rm -i -e AINESTRA_API_KEY="sk-your-key" ghcr.io/athrunchen/ainestra-multimodal-mcp:latest
# Or run via npx directly from GitHub:
npx -y github:AthrunChen/ainestra-multimodal-mcp
```

---

## Live Official Ecosystem Integrations

- **[Official Global MCP Registry (5 Live Active Servers)](https://registry.modelcontextprotocol.io/v0.1/servers?search=AthrunChen) + 5/5 Multi-Arch GHCR Docker Images**: Published with MCP `2025-03-26` tool annotations, strict schemas, SHA-256 `.mcpb` bundles, **5/5 Glama listings**, and public `linux/amd64` + `linux/arm64` containers (`ghcr.io/athrunchen/{ainestra-multimodal-mcp,prompt-cache-radar,mcp-tool-token-budget,hyperframes-ai-assets,toonflow-media-bridge}:latest`).
- **[Official Dify Plugin Marketplace](https://marketplace.dify.ai/plugins/athrunchen/ainestra)**: Live plugin `athrunchen/ainestra` with multi-group `route_slug/model` routing, `Retry-After` retries & `fallback_model` failover.
- **[DeepChat Desktop Client](https://github.com/ThinkInAIXYZ/deepchat/pull/2793)** & **Curated Directories (7 Official Merges)**: Native DeepChat provider + live entries on [TensorBlock MCP Index](https://github.com/TensorBlock/awesome-mcp-servers/pull/12232), [Awesome MCP Servers](https://sagargupta.online/awesome-mcp-servers/) (`#1859`/`#1864`/`#1869`), and [Awesome Agent Skills](https://sagargupta.online/awesome-skills/?q=HyperFrames%20AI%20Assets) (`#137`).

---

## Sister Flagship Handbooks (`github.io` Mirrors)

- **[ai-api-pricing-and-coding-agent-handbook](https://github.com/AthrunChen/ai-api-pricing-and-coding-agent-handbook)** ([Live Site](https://athrunchen.github.io/ai-api-pricing-and-coding-agent-handbook/)) — Live pricing benchmarks, interactive calculator & Coding Agent troubleshooting
- **[multimodal-ai-workflow-playbook](https://github.com/AthrunChen/multimodal-ai-workflow-playbook)** ([Live Site](https://athrunchen.github.io/multimodal-ai-workflow-playbook/)) — Image, Async Video, Music & 3D workflow architecture
- **[comfyui-ainestra-nodes](https://github.com/AthrunChen/comfyui-ainestra-nodes)** · **[n8n-nodes-ainestra](https://github.com/AthrunChen/n8n-nodes-ainestra)** · **[Official SDK Docs](https://docs.ainestracloud.com/clients/ide-sdk/?utm_source=github&utm_medium=oss&utm_campaign=mcp-and-agent-gateway-field-guide)**
