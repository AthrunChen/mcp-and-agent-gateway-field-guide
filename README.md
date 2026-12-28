# MCP Discovery Stack, Tool-Schema Token Budget & Multi-Agent Gateway Benchmarks

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Live Benchmarks](https://img.shields.io/badge/GitHub%20Pages-Live%20Benchmarks-0f766e)](https://athrunchen.github.io/mcp-and-agent-gateway-field-guide/benchmarks/)

> **Live Benchmark Site (EN + ZH)**: [https://athrunchen.github.io/mcp-and-agent-gateway-field-guide/benchmarks/](https://athrunchen.github.io/mcp-and-agent-gateway-field-guide/benchmarks/)  
> **Machine-Readable Dataset (JSON)**: [https://athrunchen.github.io/mcp-and-agent-gateway-field-guide/data/live-benchmarks.json](https://athrunchen.github.io/mcp-and-agent-gateway-field-guide/data/live-benchmarks.json)  
> **中文实战版**：[docs/zh-guide.md](./docs/zh-guide.md) · [中文在线镜像页](https://athrunchen.github.io/mcp-and-agent-gateway-field-guide/zh/)

An open-source, reproducible benchmark site and engineering field guide for verifying **Model Context Protocol (MCP) & A2A discovery stacks**, auditing 40-turn **MCP tool-schema token & prompt-cache costs**, and wiring automatic multi-model failover across **OpenAI Agents SDK, LangGraph, Pydantic AI, Vercel AI SDK, Claude Code, Dify, n8n, and ComfyUI** using 2026-12 frontier models (**Claude 5.6, GPT-6.3/6.2, Gemini 4/3.8, DeepSeek V4.1, GLM 5.3, Kimi K3/K2.7-Code, Qwen 3.8 Max, MiniMax M3**) via [Ainestra Cloud](https://ainestracloud.com/?utm_source=github&utm_medium=oss&utm_campaign=mcp-and-agent-gateway-field-guide).

---

## Live MCP Discovery Stack & Global Registry Benchmark

Reproduce anytime with zero credentials via `npm run benchmark`:

<!-- LIVE_BENCHMARKS_START -->

> Last measured (UTC): `2026-12-28T03:45:04.186Z` | Discovery probes: **8/8 PASS** | Official MCP Registry verified active: **5 servers** | Full interactive benchmark page: [Live Benchmarks](https://athrunchen.github.io/mcp-and-agent-gateway-field-guide/benchmarks/) (JSON: [live-benchmarks.json](https://athrunchen.github.io/mcp-and-agent-gateway-field-guide/data/live-benchmarks.json))

| Discovery & Gateway Probe | Endpoint | Status | Median Latency | Result |
| --- | --- | :---: | :---: | :---: |
| MCP Discovery Manifest | `ainestracloud.com/.well-known/mcp.json` | HTTP 200 | 631 ms | PASS |
| A2A Agent Card | `ainestracloud.com/.well-known/agent-card.json` | HTTP 200 | 244 ms | PASS |
| Agent Skills Index | `ainestracloud.com/.well-known/agent-skills/index.json` | HTTP 200 | 256 ms | PASS |
| Marketing llms.txt | `ainestracloud.com/llms.txt` | HTTP 200 | 274 ms | PASS |
| Full Docs Markdown | `docs.ainestracloud.com/llms-full.txt` | HTTP 200 | 935 ms | PASS |
| Gateway Edge Health | `api.ainestracloud.com/health` | HTTP 200 | 1046 ms | PASS |
| Public Pricing JSON | `api.ainestracloud.com/api/v1/pricing/public` | HTTP 200 | 325 ms | PASS |
| Official MCP Registry | `registry.modelcontextprotocol.io/v0.1/servers?search=AthrunChen` | HTTP 200 | 622 ms | PASS |

<!-- LIVE_BENCHMARKS_END -->

---

## 2026-12 Frontier Agent & Tool-Calling Tiers

| Graph Role | Frontier Model Picks | Protocol |
| --- | --- | --- |
| **Planner / Tool Orchestration** | `claude-opus-5-6` · `claude-sonnet-5-6` · `gpt-6.3-astra` · `gemini-4-carbon` | Anthropic / OpenAI / Gemini |
| **Fast Worker / JSON Extraction** | `gpt-6.2-sol` · `gemini-3.8-flash` · `qwen-3.8-max` · `kimi-k2.7-code` | OpenAI Chat & Responses |
| **429/5xx Automatic Fallback** | `deepseek-v4.1-flash` · `deepseek-v4-pro` · `glm-5.3-flash` · `minimax-m3` | OpenAI Compatible |

> Head-to-head model selection guides: [Claude Opus 5.6 vs GPT-6.3 Astra](https://ainestracloud.com/compare/claude-opus-5-6-vs-gpt-6-3-astra/?utm_source=github&utm_medium=oss&utm_campaign=mcp-and-agent-gateway-field-guide) · [DeepSeek V4 vs Claude Sonnet 5.6](https://ainestracloud.com/compare/deepseek-v4-vs-claude-sonnet-5-6/?utm_source=github&utm_medium=oss&utm_campaign=mcp-and-agent-gateway-field-guide).

---

## Live Public Agent & Tool-Calling Model Pricing

<!-- LIVE_PRICING_START -->

> Public catalog updated: `2026-12-26T07:56:05.931925447Z` (from unauthenticated `https://api.ainestracloud.com/api/v1/pricing/public`, 8 models).

| Agent & Tool-Calling Model | Vendor | Protocol | Gateway Public (CNY/1M In/Out/Cache) | Savings |
| --- | --- | --- | :---: | :---: |
| `claude-fable-5` | Anthropic | Anthropic /v1/messages | ¥14 / ¥70 / ¥1.4 | **80.6%** |
| `claude-opus-4-8` | Anthropic | Anthropic /v1/messages | ¥2 / ¥10 / ¥0.2 | **94.4%** |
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
- **40 active tools × 350 tokens/tool = 14,000 tokens/turn** (`56,000,000` input tokens per 100 forty-turn sessions before user code or file diffs are even counted!).
- **Recommended CI gate**: run `npx -y github:AthrunChen/mcp-tool-token-budget demo` and enforce a `< 4,500 tokens/turn` ceiling for coding assistants and `< 3,000 tokens/turn` for ops/n8n agents, paired with 80%+ prompt-cache hit rates.

---

## Reproduce Benchmarks & Multi-Agent Diagnostics

```bash
# 1. Reproduce 8-endpoint MCP discovery + 40-turn schema cache cost benchmarks (zero API key)
npm run benchmark && npm run build && npm test

# 2. Audit MCP tool schema token footprint
npx -y github:AthrunChen/mcp-tool-token-budget demo

# 3. Scaffold LangGraph, Pydantic AI, OpenAI Agents & Vercel AI SDK with 429/5xx failover
npx -y github:AthrunChen/multi-agent-gateway-starter demo

# 4. Run zero-dep multimodal MCP server (v1.4.0: SSRF-hardened, Official MCP Registry, Glama A, ToolSDK, GHCR Docker)
docker run --rm -i -e AINESTRA_API_KEY="sk-your-key" ghcr.io/athrunchen/ainestra-multimodal-mcp:latest
```

---

## Live Official Ecosystem Integrations (24 Official Upstream Merges · 847.7K★)

- **[Official Global MCP Registry (5 Live Active Servers)](https://registry.modelcontextprotocol.io/v0.1/servers?search=AthrunChen) + [ToolSDK MCP Registry (`#2480`/`#2489`)](https://github.com/toolsdk-ai/toolsdk-mcp-registry/pull/2480) + 5/5 Multi-Arch GHCR Docker**: Published with MCP `2025-03-26` tool annotations, strict schemas, SHA-256 `.mcpb` bundles, **5/5 Glama listings**, and public `linux/amd64` + `linux/arm64` containers (`v1.4.0` SSRF-hardened `ainestra-multimodal-mcp`, `v1.2.0` `hyperframes-ai-assets`, `prompt-cache-radar`, `mcp-tool-token-budget`, `toonflow-media-bridge`).
- **[Official Dify Marketplace (2 Live Plugins)](https://marketplace.dify.ai/plugins/athrunchen/ainestra), [ComfyUI-Manager (`#3804`)](https://github.com/Comfy-Org/ComfyUI-Manager/pull/3804), [Hermes Agent (`#177076`)](https://github.com/NousResearch/hermes-agent/pull/177076) & [SillyTavern `v1.0.0`](https://github.com/AthrunChen/sillytavern-ainestra-cloud)**: BOTH Dify plugins live in Official Dify Marketplace ([`athrunchen/ainestra v1.2.0`](https://marketplace.dify.ai/plugins/athrunchen/ainestra) + [`athrunchen/ainestra_multimodal`](https://marketplace.dify.ai/plugins/athrunchen/ainestra_multimodal)), 1-click official ComfyUI-Manager install, `hermes plugins install ainestra` merged in `276.7K★` Hermes Agent, and native SillyTavern `1.20+` Custom Provider API v1 extension.
- **Heavyweight Upstream Merges & Curated Directories (24 Official Merges)**: Merged upstream in [Hermes Agent (276.7K★, `#177076`)](https://github.com/NousResearch/hermes-agent/pull/177076), [Claw Code (194K★, `#4120`)](https://github.com/ultraworkers/claw-code/pull/4120), [MoneyPrinterTurbo (150.9K★, `#2003`)](https://github.com/harry0703/MoneyPrinterTurbo/pull/2003), [gpt4free (67.3K★, `#3702`)](https://github.com/xtekky/gpt4free/pull/3702), [Chinese Indie Dev (63K★, `#2729`)](https://github.com/1c7/chinese-independent-developer/pull/2729), [Fabric (45K★, `#2497`)](https://github.com/danielmiessler/Fabric/pull/2497), [ComfyUI-Manager (17.2K★, `#3804`)](https://github.com/Comfy-Org/ComfyUI-Manager/pull/3804), [ModelScope FunClip (6.7K★, `#281`)](https://github.com/modelscope/FunClip/pull/281), [OpenConnector (6.5K★, `#1227`)](https://github.com/oomol-lab/open-connector/pull/1227), [DeepChat (`#2793`)](https://github.com/ThinkInAIXYZ/deepchat/pull/2793), ToolSDK MCP Registry, TensorBlock MCP Index, [Awesome MCP Servers](https://sagargupta.online/awesome-mcp-servers/), and [Awesome Agent Skills](https://sagargupta.online/awesome-skills/?q=HyperFrames%20AI%20Assets) — plus active agent-framework PRs in [OmniRoute (`#24254`)](https://github.com/cheaper-inference/OmniRoute/pull/24254), [RAGFlow (`#24249`)](https://github.com/infiniflow/ragflow/pull/24249), [Pipecat (`#7728`)](https://github.com/pipecat-ai/pipecat/pull/7728), [CAMEL (`#4685`)](https://github.com/camel-ai/camel/pull/4685) & [OpenCodex (`#10303`)](https://github.com/lidge-jun/opencodex/pull/10303); full directory at [ainestracloud.com/ecosystem/](https://ainestracloud.com/ecosystem/?utm_source=github&utm_medium=oss&utm_campaign=mcp-and-agent-gateway-field-guide).

---

## Sister Live Benchmark Sites (`github.io` Triad)

- **[ai-api-pricing-and-coding-agent-handbook v2.0](https://athrunchen.github.io/ai-api-pricing-and-coding-agent-handbook/benchmarks/)** — Live 10-route protocol passthrough, 0%→90% prompt-cache hit & cost benchmarks
- **[multimodal-ai-workflow-playbook v2.0](https://athrunchen.github.io/multimodal-ai-workflow-playbook/benchmarks/)** — Live 7-route Image, Video, Music & 3D benchmarks + 10-episode short-drama cost curves
- **[comfyui-ainestra-nodes v1.1](https://github.com/AthrunChen/comfyui-ainestra-nodes)** · **[n8n-nodes-ainestra](https://github.com/AthrunChen/n8n-nodes-ainestra)** · **[Official SDK Docs](https://docs.ainestracloud.com/clients/ide-sdk/?utm_source=github&utm_medium=oss&utm_campaign=mcp-and-agent-gateway-field-guide)**
