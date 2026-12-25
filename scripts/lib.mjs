import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export const SITE_URL = "https://athrunchen.github.io/mcp-and-agent-gateway-field-guide";
export const REPO_URL = "https://github.com/AthrunChen/mcp-and-agent-gateway-field-guide";
export const UTM = "?utm_source=github&utm_medium=oss&utm_campaign=mcp-and-agent-gateway-field-guide";
export const AINESTRA_HOME = `https://ainestracloud.com/${UTM}`;
export const AINESTRA_DOCS = `https://docs.ainestracloud.com/${UTM}`;
export const AINESTRA_SDK_DOCS = `https://docs.ainestracloud.com/clients/ide-sdk/${UTM}`;

function round2(n) {
  const v = Number(n);
  return Number.isFinite(v) ? Math.round(v * 100) / 100 : null;
}

function pickRates(obj) {
  if (!obj || typeof obj !== "object") return {};
  const out = {};
  for (const k of ["input", "output", "cache_read"]) {
    if (obj[k] !== undefined && obj[k] !== null) {
      const v = round2(obj[k]);
      if (v !== null) out[k] = v;
    }
  }
  return out;
}

/** Strict public allowlist: strips all internal group IDs, group labels, and private metadata. */
export function sanitizePublicPricing(raw) {
  const data = raw && typeof raw === "object" && raw.data ? raw.data : raw;
  if (!data || !Array.isArray(data.models)) {
    throw new Error("Invalid public pricing payload");
  }
  const models = data.models
    .filter((m) => m && typeof m.name === "string" && m.name.trim())
    .map((m) => ({
      name: String(m.name).trim(),
      provider: String(m.provider || "Unknown").trim(),
      platform: String(m.platform || "openai").trim().toLowerCase(),
      source_usd_per_million: pickRates(m.source_usd_per_million),
      gateway_cny_per_million: pickRates(m.gateway_cny_per_million),
      savings_percent: round2(m.savings_percent),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return {
    schema_version: 1,
    source_endpoint: "https://api.ainestracloud.com/api/v1/pricing/public",
    catalog_updated_at: String(data.price_catalog_updated_at || data.catalog_updated_at || "unknown"),
    model_count: models.length,
    models,
  };
}

export function computeContentHash(sanitized) {
  return crypto.createHash("sha256").update(JSON.stringify(sanitized)).digest("hex").slice(0, 16);
}

/** Estimate token overhead of attached MCP tools across a multi-turn session. */
export function estimateMcpSchemaOverhead({ toolCount = 24, avgTokensPerTool = 320, turns = 40, cacheHitRatio = 0.8 } = {}) {
  const perTurnTokens = Math.max(0, Math.round(toolCount * avgTokensPerTool));
  const totalTokens = perTurnTokens * Math.max(1, turns);
  const uncachedTokens = Math.round(totalTokens * (1 - Math.min(1, Math.max(0, cacheHitRatio))));
  const cachedTokens = totalTokens - uncachedTokens;
  return { per_turn_tokens: perTurnTokens, total_tokens: totalTokens, uncached_tokens: uncachedTokens, cached_tokens: cachedTokens };
}

export function renderMarkdownCatalog(sanitized, lang = "en") {
  const isZh = lang === "zh";
  const hdr = isZh
    ? "| Agent / 工具调用模型 | 厂商 | 协议 | 公开网关价 (CNY/1M 进/出/缓读) | 相对官价节省 |"
    : "| Agent & Tool-Calling Model | Vendor | Protocol | Gateway Public (CNY/1M In/Out/Cache) | Savings |";
  const rows = sanitized.models.map((m) => {
    const g = m.gateway_cny_per_million;
    const proto = m.platform === "anthropic" ? "Anthropic / OpenAI" : "OpenAI Chat & Responses";
    const sav = m.savings_percent !== null ? `**${m.savings_percent.toFixed(1)}%**` : "—";
    return `| \`${m.name}\` | ${m.provider} | ${proto} | ¥${g.input ?? "—"} / ¥${g.output ?? "—"} / ¥${g.cache_read ?? "—"} | ${sav} |`;
  });
  const note = isZh
    ? `> 公开目录更新时间：\`${sanitized.catalog_updated_at}\`（数据来自无鉴权接口 \`https://api.ainestracloud.com/api/v1/pricing/public\`，共 ${sanitized.model_count} 款模型）。`
    : `> Public catalog updated: \`${sanitized.catalog_updated_at}\` (from unauthenticated \`https://api.ainestracloud.com/api/v1/pricing/public\`, ${sanitized.model_count} models).`;
  return [note, "", hdr, "| --- | --- | --- | :---: | :---: |", ...rows].join("\n");
}

export function replaceMarkedSection(md, startMarker, endMarker, replacement) {
  const s = md.indexOf(startMarker);
  const e = md.indexOf(endMarker);
  if (s === -1 || e === -1 || e < s) throw new Error(`Missing markers ${startMarker}..${endMarker}`);
  return `${md.slice(0, s + startMarker.length)}\n\n${replacement.trim()}\n\n${md.slice(e)}`;
}

function esc(s) {
  return String(s).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

const CSS = `
:root{color-scheme:light dark;--bg:#f8fafc;--card:#fff;--bd:#e2e8f0;--fg:#0f172a;--muted:#475569;--acc:#0f766e;--code:#0f172a;--codefg:#e2e8f0}
@media (prefers-color-scheme:dark){:root{--bg:#090e14;--card:#111827;--bd:#1f2937;--fg:#f8fafc;--muted:#94a3b8;--acc:#2dd4bf;--code:#030712;--codefg:#e5e7eb}}
*{box-sizing:border-box}body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"PingFang SC",sans-serif;background:var(--bg);color:var(--fg);line-height:1.65}
a{color:var(--acc);text-decoration:none}a:hover{text-decoration:underline}
.wrap{max-width:1080px;margin:0 auto;padding:24px 20px 64px}
header.top{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;padding-bottom:16px;border-bottom:1px solid var(--bd);margin-bottom:28px}
.brand{font-weight:700;color:var(--fg)}nav{display:flex;flex-wrap:wrap;gap:14px;font-size:.92rem}
.hero{background:var(--card);border:1px solid var(--bd);border-radius:14px;padding:28px;margin-bottom:24px}
.hero h1{margin:0 0 10px;font-size:clamp(1.45rem,3vw,2.1rem);line-height:1.25}.hero p{margin:0 0 18px;color:var(--muted)}
.cta{display:flex;flex-wrap:wrap;gap:10px}.btn{padding:9px 16px;border-radius:9px;border:1px solid var(--bd);background:var(--card);color:var(--fg);font-weight:600;font-size:.92rem}
.btn.primary{background:var(--acc);color:#fff;border-color:var(--acc)}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:16px;margin:20px 0}
.card{background:var(--card);border:1px solid var(--bd);border-radius:12px;padding:18px}.card h3{margin:0 0 8px}.card p{margin:0;color:var(--muted);font-size:.92rem}
.tw{overflow-x:auto;background:var(--card);border:1px solid var(--bd);border-radius:12px;margin:16px 0}
table{width:100%;border-collapse:collapse;font-size:.9rem}th,td{padding:10px 12px;border-bottom:1px solid var(--bd);text-align:left;white-space:nowrap}
th{font-size:.8rem;text-transform:uppercase;color:var(--muted)}tr:last-child td{border-bottom:none}
code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:.88em}
pre{background:var(--code);color:var(--codefg);padding:14px 16px;border-radius:10px;overflow-x:auto;font-size:.86rem}
footer{margin-top:42px;padding-top:16px;border-top:1px solid var(--bd);color:var(--muted);font-size:.86rem}
`;

function pageHtml({ title, description, canonical, lang = "en", jsonLd, bodyHtml, prefix = "." }) {
  const ld = jsonLd ? `<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>` : "";
  return `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <link rel="canonical" href="${esc(canonical)}">
  <link rel="alternate" type="text/markdown" title="LLMs.txt" href="${prefix}/llms.txt">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${esc(canonical)}">
  <style>${CSS}</style>
  ${ld}
</head>
<body>
  <div class="wrap">
    <header class="top">
      <a class="brand" href="${prefix}/">MCP &amp; Agent Gateway Field Guide</a>
      <nav>
        <a href="${prefix}/">EN Home</a>
        <a href="${prefix}/zh/">中文指南</a>
        <a href="${prefix}/mcp-budget/">MCP Token Budget</a>
        <a href="${prefix}/agent-routing/">Agent SDK Routing</a>
        <a href="${REPO_URL}">GitHub Repo</a>
        <a href="${AINESTRA_SDK_DOCS}">SDK Docs</a>
      </nav>
    </header>
    ${bodyHtml}
    <footer>
      MIT Licensed field guide at <a href="${REPO_URL}">AthrunChen/mcp-and-agent-gateway-field-guide</a> ·
      <a href="https://athrunchen.github.io/ai-api-pricing-and-coding-agent-handbook/">Pricing Handbook</a> ·
      <a href="https://athrunchen.github.io/multimodal-ai-workflow-playbook/">Multimodal Playbook</a> ·
      <a href="${AINESTRA_HOME}">Ainestra Cloud</a>
    </footer>
  </div>
</body>
</html>
`;
}

function modelTableHtml(sanitized, zh = false) {
  const rows = sanitized.models
    .map(
      (m) => `<tr>
      <td><code>${esc(m.name)}</code></td>
      <td>${esc(m.provider)}</td>
      <td>${esc(m.platform === "anthropic" ? "Anthropic / OpenAI" : "OpenAI Chat & Responses")}</td>
      <td>¥${esc(m.gateway_cny_per_million.input ?? "—")} / ¥${esc(m.gateway_cny_per_million.output ?? "—")} / ¥${esc(m.gateway_cny_per_million.cache_read ?? "—")}</td>
      <td>${m.savings_percent !== null ? `${m.savings_percent.toFixed(1)}%` : "—"}</td>
    </tr>`
    )
    .join("\n");
  return `<div class="tw"><table>
    <thead><tr>
      <th>${zh ? "模型 ID" : "Model ID"}</th>
      <th>${zh ? "厂商" : "Vendor"}</th>
      <th>${zh ? "协议" : "Protocol"}</th>
      <th>${zh ? "网关公开价 (CNY/1M 进/出/缓读)" : "Gateway (CNY/1M In/Out/Cache)"}</th>
      <th>${zh ? "节省" : "Savings"}</th>
    </tr></thead>
    <tbody>${rows}</tbody>
  </table></div>`;
}

export function renderSite(sanitized, outDir) {
  fs.mkdirSync(path.join(outDir, "zh"), { recursive: true });
  fs.mkdirSync(path.join(outDir, "mcp-budget"), { recursive: true });
  fs.mkdirSync(path.join(outDir, "agent-routing"), { recursive: true });

  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: "How many tokens do MCP server tool schemas consume per turn?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Each registered MCP tool JSON schema typically adds 200 to 500 input tokens on every request. 40 active tools can silently add 12k–20k tokens per turn unless pruned or cached.",
        },
      },
      {
        "@type": "Question",
        name: "How do I configure automatic multi-model failover across LangGraph, Pydantic AI, and OpenAI Agents SDK?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Point ChatOpenAI or OpenAI clients to a unified gateway base URL (https://api.ainestracloud.com/v1) with a primary reasoning model and a low-cost fallback model on HTTP 429/5xx, or scaffold directly with npx -y github:AthrunChen/multi-agent-gateway-starter.",
        },
      },
    ],
  };

  const sampleBudget = estimateMcpSchemaOverhead({ toolCount: 30, avgTokensPerTool: 350, turns: 40, cacheHitRatio: 0.8 });

  const enBody = `
    <section class="hero">
      <h1>MCP Server Token Budget &amp; Multi-Agent LLM Gateway Field Guide</h1>
      <p>Production patterns for keeping Model Context Protocol (MCP) tool bloat under control, enforcing CI gateway smoke checks, and wiring multi-model failover across OpenAI Agents SDK, LangGraph, Pydantic AI, Vercel AI SDK, n8n, and ComfyUI behind one unified API key.</p>
      <div class="cta">
        <a class="btn primary" href="${AINESTRA_HOME}">Get Unified API Key</a>
        <a class="btn" href="./mcp-budget/">MCP Token Budget Guide</a>
        <a class="btn" href="./agent-routing/">Multi-Agent SDK Routing</a>
        <a class="btn" href="./zh/">切换中文指南</a>
      </div>
    </section>

    <h2>Why MCP Context Bloat Silently Doubles Agent Bills</h2>
    <div class="grid">
      <div class="card"><h3>30 Tools × 40 Turns</h3><p>At 350 tokens/tool, schemas inject <strong>${sampleBudget.per_turn_tokens.toLocaleString()} tokens/turn</strong> (${sampleBudget.total_tokens.toLocaleString()} total input tokens over 40 turns).</p></div>
      <div class="card"><h3>Prune Before Deploying</h3><p>Audit stdio MCP servers in CI with <code>npx -y github:AthrunChen/mcp-tool-token-budget</code> and fail builds when schema overhead crosses budget.</p></div>
      <div class="card"><h3>Verify Cache &amp; Failover</h3><p>Combine <code>prompt-cache-radar</code> with <code>llm-gateway-smoke</code> so prompt prefixes stay cacheable and 429/5xx fails over cleanly.</p></div>
    </div>

    <h2>2026-12 Frontier Agent &amp; Tool-Calling Lineup (8 Families)</h2>
    <div class="tw"><table>
      <thead><tr><th>Role in Multi-Agent Graph</th><th>Recommended Frontier Models</th><th>Protocol</th></tr></thead>
      <tbody>
        <tr><td>Planner / Complex Tool Orchestration</td><td><code>claude-opus-5-6</code> · <code>claude-sonnet-5-6</code> · <code>gpt-6.3-astra</code> · <code>gemini-4-carbon</code></td><td>Anthropic / OpenAI / Gemini</td></tr>
        <tr><td>Fast Worker / Structured Extraction</td><td><code>gpt-6.2-sol</code> · <code>gemini-3.8-flash</code> · <code>qwen-3.8-max</code> · <code>kimi-k2.7-code</code></td><td>OpenAI Chat &amp; Responses</td></tr>
        <tr><td>High-Throughput Fallback (429/5xx)</td><td><code>deepseek-v4.1-flash</code> · <code>deepseek-v4-pro</code> · <code>glm-5.3-flash</code> · <code>minimax-m3</code></td><td>OpenAI Compatible</td></tr>
      </tbody>
    </table></div>

    <h2>Live Public Agent &amp; Tool-Calling Model Pricing (${sanitized.model_count} Public Benchmark Models)</h2>
    <p style="color:var(--muted)">Catalog updated: <code>${esc(sanitized.catalog_updated_at)}</code></p>
    ${modelTableHtml(sanitized, false)}

    <h2>Verified Live Ecosystem Integrations</h2>
    <div class="grid">
      <div class="card"><h3>Official MCP Registry &amp; 5/5 GHCR Docker</h3><p>5 active servers on <a href="https://registry.modelcontextprotocol.io/v0.1/servers?search=AthrunChen"><code>registry.modelcontextprotocol.io</code></a> with 5/5 Glama listings, SHA-256 <code>.mcpb</code> bundles &amp; public <code>linux/amd64+arm64</code> GHCR images (<code>ghcr.io/athrunchen/*:latest</code>): <code>ainestra-multimodal-mcp</code> (<a href="https://glama.ai/mcp/servers/AthrunChen/ainestra-multimodal-mcp">Glama A</a>), <code>prompt-cache-radar</code>, <code>mcp-tool-token-budget</code>, <code>hyperframes-ai-assets</code> &amp; <code>toonflow-media-bridge</code>.</p></div>
      <div class="card"><h3>Official Dify Marketplace</h3><p>Live plugin <a href="https://marketplace.dify.ai/plugins/athrunchen/ainestra"><code>athrunchen/ainestra</code></a> brings multi-group routing, <code>Retry-After</code> retries, and <code>fallback_model</code> failover to Dify.</p></div>
      <div class="card"><h3>7 Official Upstream Merges</h3><p>Native provider merged in <a href="https://github.com/ThinkInAIXYZ/deepchat/pull/2793">DeepChat</a>, plus live listings in <a href="https://sagargupta.online/awesome-mcp-servers/">Awesome MCP Servers</a>, <a href="https://sagargupta.online/awesome-skills/?q=HyperFrames%20AI%20Assets">Awesome Agent Skills</a> &amp; TensorBlock MCP Index.</p></div>
    </div>

    <h2>One-Line Zero-Install &amp; Docker Diagnostics</h2>
    <pre><code># Audit MCP tool schema token overhead (npx or multi-arch GHCR Docker)
docker run --rm -i ghcr.io/athrunchen/mcp-tool-token-budget:latest
npx -y github:AthrunChen/mcp-tool-token-budget demo

# Verify 7-lane OpenAI / Responses / Anthropic / Images gateway conformance
npx -y github:AthrunChen/llm-gateway-smoke demo

# Run unified 10-tool multimodal MCP server via GHCR Docker
docker run --rm -i -e AINESTRA_API_KEY="sk-your-key" ghcr.io/athrunchen/ainestra-multimodal-mcp:latest</code></pre>
  `;

  const zhBody = `
    <section class="hero">
      <h1>MCP 工具 Token 预算与多 Agent 网关实战指南（中文版）</h1>
      <p>面向 Claude Code、Cursor、LangGraph、Pydantic AI、n8n 与 ComfyUI 开发者的生产级工程指南：系统解决 MCP 工具定义撑爆上下文、多模型主备容错、CI 网关冒烟验收与多协议统一路由。</p>
      <div class="cta">
        <a class="btn primary" href="${AINESTRA_HOME}">前往 Ainestra Cloud 获取统一 Key</a>
        <a class="btn" href="${AINESTRA_SDK_DOCS}">查看官方 SDK 文档</a>
        <a class="btn" href="../">English Edition</a>
      </div>
    </section>

    <h2>生产环境多 Agent 网关四大守则</h2>
    <div class="grid">
      <div class="card"><h3>1. 给 MCP Schema 设 CI 预算红线</h3><p>30 个未裁剪工具每轮就会静默吞掉约 ${sampleBudget.per_turn_tokens.toLocaleString()} 个输入 Token；按角色拆分最小工具集。</p></div>
      <div class="card"><h3>2. 推理与执行双层路由</h3><p>规划与复杂工具编排走 <code>claude-opus-5-6</code> / <code>claude-sonnet-5-6</code> / <code>gpt-6.3-astra</code> / <code>gemini-4-carbon</code>，高频提取与重试回退走 <code>deepseek-v4.1-flash</code> / <code>glm-5.3-flash</code> / <code>kimi-k2.7-code</code> / <code>qwen-3.8-max</code> / <code>minimax-m3</code>。</p></div>
      <div class="card"><h3>3. 自动化冒烟与降级演练</h3><p>在 CI 中用 <code>llm-gateway-smoke</code> 与 <code>agent-eval-matrix</code> 校验 JSON Schema 与 Tool Call 准确率。</p></div>
      <div class="card"><h3>4. 7 项官方合入与 5/5 多架构容器镜像</h3><p>同一生态已全线覆盖 <a href="https://registry.modelcontextprotocol.io/v0.1/servers?search=AthrunChen">全球官方 MCP Registry（5 项在架）</a>、<strong>5/5 公开多架构 GHCR 容器镜像</strong>、Glama A 级 <a href="https://glama.ai/mcp/servers/AthrunChen/ainestra-multimodal-mcp">MCP v1.3.0</a>、<a href="https://marketplace.dify.ai/plugins/athrunchen/ainestra">Dify 官方市场</a>、<a href="https://github.com/ThinkInAIXYZ/deepchat/pull/2793">DeepChat 原生内置</a> 及 <a href="https://sagargupta.online/awesome-mcp-servers/">Awesome MCP/Skills 目录</a>。</p></div>
    </div>

    <h2>公开模型实时报价（共 ${sanitized.model_count} 款）</h2>
    ${modelTableHtml(sanitized, true)}
  `;

  const mcpBody = `
    <section class="hero">
      <h1>MCP Tool Schema Token Budget Playbook</h1>
      <p>Practical formulas and CI guardrails to prevent verbose MCP tool descriptions from eroding context windows and inflating multi-turn agent bills.</p>
    </section>
    <h2>Recommended Tool Budget Tiers</h2>
    <div class="tw"><table>
      <thead><tr><th>Agent Role</th><th>Recommended Max Tools</th><th>Target Schema Budget / Turn</th><th>Action When Exceeded</th></tr></thead>
      <tbody>
        <tr><td>Coding Assistant (Claude Code / Cline)</td><td>8 – 15 tools</td><td>&lt; 4,500 tokens</td><td>Disable unused DB/design MCP servers per repo</td></tr>
        <tr><td>Multimodal Creative Agent</td><td>6 – 12 tools</td><td>&lt; 3,500 tokens</td><td>Use unified <code>ainestra-multimodal-mcp</code></td></tr>
        <tr><td>Enterprise Ops / n8n Workflow</td><td>5 – 10 tools</td><td>&lt; 3,000 tokens</td><td>Split specialized sub-agents per domain</td></tr>
      </tbody>
    </table></div>
  `;

  const routingBody = `
    <section class="hero">
      <h1>Multi-Agent SDK Routing &amp; Failover Patterns</h1>
      <p>Drop-in base URL &amp; failover configurations for LangChain, LangGraph, Pydantic AI, OpenAI Agents SDK, Vercel AI SDK, and Anthropic SDK.</p>
    </section>
    <h2>Python (OpenAI SDK / LangChain / Pydantic AI)</h2>
    <pre><code>from openai import OpenAI

client = OpenAI(
    base_url="https://api.ainestracloud.com/v1",
    api_key="YOUR_AINESTRA_API_KEY",
)

resp = client.chat.completions.create(
    model="deepseek-v4.1-flash",
    messages=[{"role": "user", "content": "Return JSON with status ok."}],
)</code></pre>
    <h2>TypeScript (Vercel AI SDK / Node.js)</h2>
    <pre><code>import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { generateText } from "ai";

const ainestra = createOpenAICompatible({
  name: "ainestra",
  baseURL: "https://api.ainestracloud.com/v1",
  apiKey: process.env.AINESTRA_API_KEY,
});

const { text } = await generateText({
  model: ainestra("claude-sonnet-5-6"),
  prompt: "Summarize circuit breaker failover in one sentence.",
});</code></pre>
  `;

  fs.writeFileSync(
    path.join(outDir, "index.html"),
    pageHtml({
      title: "MCP Server Token Budget & Multi-Agent LLM Gateway Field Guide",
      description:
        "Production playbook for MCP tool-schema token budgeting, multi-agent SDK failover across LangGraph, Pydantic AI, and Vercel AI SDK, plus live public model pricing.",
      canonical: `${SITE_URL}/`,
      lang: "en",
      jsonLd: faqLd,
      bodyHtml: enBody,
      prefix: ".",
    })
  );
  fs.writeFileSync(
    path.join(outDir, "zh", "index.html"),
    pageHtml({
      title: "MCP 工具 Token 预算与多 Agent 网关实战指南",
      description:
        "中文开源工程攻略：控制 MCP 工具定义 Token 开销、实现多模型主备容错与跨生态统一网关接入。",
      canonical: `${SITE_URL}/zh/`,
      lang: "zh-Hans",
      jsonLd: faqLd,
      bodyHtml: zhBody,
      prefix: "..",
    })
  );
  fs.writeFileSync(
    path.join(outDir, "mcp-budget", "index.html"),
    pageHtml({
      title: "MCP Tool Schema Token Budget Guide",
      description: "Target MCP tool count and schema token budgets per turn for coding and ops agents.",
      canonical: `${SITE_URL}/mcp-budget/`,
      lang: "en",
      bodyHtml: mcpBody,
      prefix: "..",
    })
  );
  fs.writeFileSync(
    path.join(outDir, "agent-routing", "index.html"),
    pageHtml({
      title: "Multi-Agent SDK Routing & Failover Patterns",
      description: "Python & TypeScript multi-model routing examples for LangGraph, Pydantic AI, and Vercel AI SDK.",
      canonical: `${SITE_URL}/agent-routing/`,
      lang: "en",
      bodyHtml: routingBody,
      prefix: "..",
    })
  );

  const lastmod = sanitized.catalog_updated_at.slice(0, 10) || "2026-12-25";
  const urls = [`${SITE_URL}/`, `${SITE_URL}/zh/`, `${SITE_URL}/mcp-budget/`, `${SITE_URL}/agent-routing/`];
  fs.writeFileSync(
    path.join(outDir, "sitemap.xml"),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
      .map((u) => `  <url><loc>${u}</loc><lastmod>${lastmod}</lastmod></url>`)
      .join("\n")}\n</urlset>\n`
  );
  fs.writeFileSync(path.join(outDir, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`);
  fs.writeFileSync(
    path.join(outDir, "llms.txt"),
    [
      "# MCP & Agent Gateway Field Guide",
      "",
      "> Open-source bilingual guide for MCP tool-schema token budgeting, multi-agent SDK routing (OpenAI Agents SDK, LangGraph, Pydantic AI, Vercel AI SDK, Anthropic SDK), and live public LLM pricing.",
      "",
      "## Field Guide Pages",
      `- [English Guide](${SITE_URL}/)`,
      `- [Chinese Guide](${SITE_URL}/zh/)`,
      `- [MCP Token Budget](${SITE_URL}/mcp-budget/)`,
      `- [Agent SDK Routing](${SITE_URL}/agent-routing/)`,
      `- [GitHub Repo](${REPO_URL})`,
      "",
      "## Canonical Ainestra Cloud Discovery Stack",
      `- [Official LLMs.txt](https://ainestracloud.com/llms.txt)`,
      `- [Full 31-Doc Knowledge Base (Single Markdown)](https://docs.ainestracloud.com/llms-full.txt)`,
      `- [Autonomous Agent Setup Guide](https://ainestracloud.com/agents.md)`,
      `- [MCP Server Discovery Manifest (JSON)](https://ainestracloud.com/.well-known/mcp.json) — \`npx -y github:AthrunChen/ainestra-multimodal-mcp\``,
      `- [Agent Card (JSON)](https://ainestracloud.com/.well-known/agent-card.json)`,
      `- [Ainestra Cloud](${AINESTRA_HOME})`,
      `- [Get API Key](https://api.ainestracloud.com/home?utm_source=github&utm_medium=oss&utm_campaign=mcp-field-guide-llms)`,
      "",
      "## Sibling Playbooks",
      "- [AI API Pricing & Coding Agent Handbook](https://athrunchen.github.io/ai-api-pricing-and-coding-agent-handbook/)",
      "- [Multimodal AI Workflow Playbook](https://athrunchen.github.io/multimodal-ai-workflow-playbook/)",
      "",
    ].join("\n")
  );
  fs.writeFileSync(path.join(outDir, ".nojekyll"), "");
}
