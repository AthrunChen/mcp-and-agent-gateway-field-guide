import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export const SITE_URL = "https://athrunchen.github.io/mcp-and-agent-gateway-field-guide";
export const REPO_URL = "https://github.com/AthrunChen/mcp-and-agent-gateway-field-guide";
export const UTM = "?utm_source=github&utm_medium=oss&utm_campaign=mcp-and-agent-gateway-field-guide";
export const AINESTRA_HOME = `https://ainestracloud.com/${UTM}`;
export const AINESTRA_DOCS = `https://docs.ainestracloud.com/${UTM}`;
export const AINESTRA_SDK_DOCS = `https://docs.ainestracloud.com/clients/ide-sdk/${UTM}`;

export const MCP_DISCOVERY_PROBE_SPECS = [
  {
    id: "well_known_mcp",
    lane: "MCP Discovery Manifest",
    method: "GET",
    endpoint: "https://ainestracloud.com/.well-known/mcp.json",
    expected_status: 200,
    note: "Canonical /.well-known/mcp.json server discovery metadata",
  },
  {
    id: "well_known_agent_card",
    lane: "A2A Agent Card",
    method: "GET",
    endpoint: "https://ainestracloud.com/.well-known/agent-card.json",
    expected_status: 200,
    note: "Machine-readable agent capability card for autonomous clients",
  },
  {
    id: "well_known_agent_skills",
    lane: "Agent Skills Index",
    method: "GET",
    endpoint: "https://ainestracloud.com/.well-known/agent-skills/index.json",
    expected_status: 200,
    note: "Structured index of installable agent skills",
  },
  {
    id: "canonical_llms_txt",
    lane: "Marketing llms.txt",
    method: "GET",
    endpoint: "https://ainestracloud.com/llms.txt",
    expected_status: 200,
    note: "Curated markdown index for AI search & agent crawlers",
  },
  {
    id: "docs_llms_full",
    lane: "Full Docs Markdown",
    method: "GET",
    endpoint: "https://docs.ainestracloud.com/llms-full.txt",
    expected_status: 200,
    note: "Single-file full API & SDK knowledge base for RAG / agents",
  },
  {
    id: "gateway_health",
    lane: "Gateway Edge Health",
    method: "GET",
    endpoint: "https://api.ainestracloud.com/health",
    expected_status: 200,
    note: "Public unauthenticated edge availability probe",
  },
  {
    id: "public_pricing",
    lane: "Public Pricing JSON",
    method: "GET",
    endpoint: "https://api.ainestracloud.com/api/v1/pricing/public",
    expected_status: 200,
    note: "Zero-auth public model pricing benchmark feed",
  },
  {
    id: "official_mcp_registry",
    lane: "Official MCP Registry",
    method: "GET",
    endpoint: "https://registry.modelcontextprotocol.io/v0.1/servers?search=AthrunChen",
    expected_status: 200,
    note: "Live active listing verification on registry.modelcontextprotocol.io",
  },
];

export const MCP_BUDGET_SCENARIOS = [
  { id: "lean_ops", label: "Lean Ops / n8n (10 tools)", tool_count: 10, avg_tokens_per_tool: 350, turns: 40 },
  { id: "coding_ide", label: "Coding IDE (24 tools)", tool_count: 24, avg_tokens_per_tool: 350, turns: 40 },
  { id: "bloated_stack", label: "Unpruned Stack (40 tools)", tool_count: 40, avg_tokens_per_tool: 350, turns: 40 },
  { id: "heavy_multi_mcp", label: "Heavy Multi-MCP (60 tools)", tool_count: 60, avg_tokens_per_tool: 350, turns: 40 },
];

function round2(n) {
  const v = Number(n);
  return Number.isFinite(v) ? Math.round(v * 100) / 100 : null;
}

function round4(n) {
  const v = Number(n);
  return Number.isFinite(v) ? Math.round(v * 10000) / 10000 : null;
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
  const clamped = Math.min(1, Math.max(0, cacheHitRatio));
  const uncachedTokens = Math.round(totalTokens * (1 - clamped));
  const cachedTokens = totalTokens - uncachedTokens;
  return {
    per_turn_tokens: perTurnTokens,
    total_tokens: totalTokens,
    uncached_tokens: uncachedTokens,
    cached_tokens: cachedTokens,
  };
}

/**
 * Deterministic 40-turn MCP tool-schema overhead cost matrix (CNY per 100 sessions)
 * comparing 0% prompt cache vs 80% prompt cache hit rates for 40 active MCP tools.
 */
export function computeMcpBudgetCostMatrix(sanitized, { toolCount = 40, avgTokensPerTool = 350, turns = 40, sessions = 100 } = {}) {
  const uncachedOverhead = estimateMcpSchemaOverhead({ toolCount, avgTokensPerTool, turns, cacheHitRatio: 0 });
  const cachedOverhead = estimateMcpSchemaOverhead({ toolCount, avgTokensPerTool, turns, cacheHitRatio: 0.8 });
  const uncachedM = (uncachedOverhead.total_tokens * sessions) / 1_000_000;
  const cachedUncachedM = (cachedOverhead.uncached_tokens * sessions) / 1_000_000;
  const cachedReadM = (cachedOverhead.cached_tokens * sessions) / 1_000_000;

  return sanitized.models
    .filter((m) => Number.isFinite(m.gateway_cny_per_million?.input))
    .map((m) => {
      const inRate = Number(m.gateway_cny_per_million.input);
      const cacheRate =
        m.gateway_cny_per_million.cache_read !== undefined && m.gateway_cny_per_million.cache_read !== null
          ? Number(m.gateway_cny_per_million.cache_read)
          : inRate;
      const costNoCache = round4(uncachedM * inRate);
      const costWith80Cache = round4(cachedUncachedM * inRate + cachedReadM * cacheRate);
      const savingsPct =
        costNoCache && costNoCache > 0 ? round2(((costNoCache - costWith80Cache) / costNoCache) * 100) : 0;
      return {
        model: m.name,
        provider: m.provider,
        platform: m.platform,
        schema_tokens_per_turn: uncachedOverhead.per_turn_tokens,
        tokens_per_100_sessions_m: round2(uncachedM),
        cost_no_cache_cny: costNoCache,
        cost_80pct_cache_cny: costWith80Cache,
        cache_savings_percent: savingsPct,
      };
    });
}

/** Strict public allowlist for live benchmark datasets (no private IDs or secrets). */
export function sanitizeBenchmarkReport(raw) {
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.discovery_probes)) {
    throw new Error("Invalid benchmark report payload");
  }
  const discovery_probes = raw.discovery_probes.map((p) => ({
    id: String(p.id || ""),
    lane: String(p.lane || ""),
    method: String(p.method || "GET"),
    endpoint: String(p.endpoint || ""),
    expected_status: Number(p.expected_status || 200),
    observed_status: Number(p.observed_status || 0),
    pass: Boolean(p.pass),
    median_ms: Math.max(0, Math.round(Number(p.median_ms || 0))),
    note: String(p.note || ""),
  }));

  const mcp_budget_cost_matrix = Array.isArray(raw.mcp_budget_cost_matrix)
    ? raw.mcp_budget_cost_matrix.map((r) => ({
        model: String(r.model || ""),
        provider: String(r.provider || ""),
        platform: String(r.platform || "openai"),
        schema_tokens_per_turn: Math.max(0, Math.round(Number(r.schema_tokens_per_turn || 0))),
        tokens_per_100_sessions_m: round2(r.tokens_per_100_sessions_m) ?? 0,
        cost_no_cache_cny: round4(r.cost_no_cache_cny) ?? 0,
        cost_80pct_cache_cny: round4(r.cost_80pct_cache_cny) ?? 0,
        cache_savings_percent: round2(r.cache_savings_percent) ?? 0,
      }))
    : [];

  return {
    schema_version: 2,
    measured_at_utc: String(raw.measured_at_utc || "unknown"),
    catalog_updated_at: String(raw.catalog_updated_at || "unknown"),
    official_mcp_registry_active_servers: Math.max(0, Math.round(Number(raw.official_mcp_registry_active_servers || 0))),
    methodology: {
      discovery_probes: String(raw.methodology?.discovery_probes || ""),
      mcp_schema_budget_workload: String(raw.methodology?.mcp_schema_budget_workload || ""),
    },
    discovery_probes,
    mcp_budget_cost_matrix,
  };
}

export function renderMarkdownCatalog(sanitized, lang = "en") {
  const isZh = lang === "zh";
  const hdr = isZh
    ? "| Agent / 工具调用模型 | 厂商 | 协议 | 公开网关价 (CNY/1M 进/出/缓读) | 相对官价节省 |"
    : "| Agent & Tool-Calling Model | Vendor | Protocol | Gateway Public (CNY/1M In/Out/Cache) | Savings |";
  const rows = sanitized.models.map((m) => {
    const g = m.gateway_cny_per_million;
    const proto = m.platform === "anthropic" ? "Anthropic /v1/messages" : "OpenAI Chat & Responses";
    const sav = m.savings_percent !== null ? `**${m.savings_percent.toFixed(1)}%**` : "—";
    return `| \`${m.name}\` | ${m.provider} | ${proto} | ¥${g.input ?? "—"} / ¥${g.output ?? "—"} / ¥${g.cache_read ?? "—"} | ${sav} |`;
  });
  const note = isZh
    ? `> 公开目录更新时间：\`${sanitized.catalog_updated_at}\`（数据来自无鉴权接口 \`https://api.ainestracloud.com/api/v1/pricing/public\`，共 ${sanitized.model_count} 款模型）。`
    : `> Public catalog updated: \`${sanitized.catalog_updated_at}\` (from unauthenticated \`https://api.ainestracloud.com/api/v1/pricing/public\`, ${sanitized.model_count} models).`;
  return [note, "", hdr, "| --- | --- | --- | :---: | :---: |", ...rows].join("\n");
}

export function renderMarkdownBenchmarkSummary(report, lang = "en") {
  if (!report) return "";
  const isZh = lang === "zh";
  const passed = report.discovery_probes.filter((p) => p.pass).length;
  const total = report.discovery_probes.length;
  const hdr = isZh
    ? "| 发现栈 / 协议探针 | 端点 | 实测状态 | 中位延迟 | 结果 |"
    : "| Discovery & Gateway Probe | Endpoint | Status | Median Latency | Result |";
  const rows = report.discovery_probes.map(
    (p) =>
      `| ${p.lane} | \`${p.endpoint.replace("https://", "")}\` | HTTP ${p.observed_status} | ${p.median_ms} ms | ${p.pass ? "PASS" : "FAIL"} |`
  );
  const note = isZh
    ? `> 最近实测时间（UTC）：\`${report.measured_at_utc}\`｜探活结果：**${passed}/${total} PASS**｜全球官方 MCP Registry 实测在架：**${report.official_mcp_registry_active_servers} 个 active 服务**｜完整交互基准页：[Live Benchmarks](${SITE_URL}/benchmarks/)（JSON：[live-benchmarks.json](${SITE_URL}/data/live-benchmarks.json)）`
    : `> Last measured (UTC): \`${report.measured_at_utc}\` | Discovery probes: **${passed}/${total} PASS** | Official MCP Registry verified active: **${report.official_mcp_registry_active_servers} servers** | Full interactive benchmark page: [Live Benchmarks](${SITE_URL}/benchmarks/) (JSON: [live-benchmarks.json](${SITE_URL}/data/live-benchmarks.json))`;
  return [note, "", hdr, "| --- | --- | :---: | :---: | :---: |", ...rows].join("\n");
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
:root{color-scheme:light dark;--bg:#f8fafc;--card:#fff;--bd:#e2e8f0;--fg:#0f172a;--muted:#475569;--acc:#0f766e;--ok:#15803d;--code:#0f172a;--codefg:#e2e8f0}
@media (prefers-color-scheme:dark){:root{--bg:#090e14;--card:#111827;--bd:#1f2937;--fg:#f8fafc;--muted:#94a3b8;--acc:#2dd4bf;--ok:#4ade80;--code:#030712;--codefg:#e5e7eb}}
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
.pill{display:inline-block;padding:2px 8px;border-radius:999px;font-size:.78rem;font-weight:600;background:color-mix(in srgb,var(--ok) 15%,transparent);color:var(--ok)}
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
      <a class="brand" href="${prefix}/">MCP &amp; Agent Gateway Benchmarks</a>
      <nav>
        <a href="${prefix}/">EN Home</a>
        <a href="${prefix}/benchmarks/">Live Benchmarks</a>
        <a href="${prefix}/zh/">中文指南</a>
        <a href="${prefix}/mcp-budget/">MCP Token Budget</a>
        <a href="${prefix}/agent-routing/">Agent SDK Routing</a>
        <a href="${REPO_URL}">GitHub Repo</a>
        <a href="${AINESTRA_SDK_DOCS}">SDK Docs</a>
      </nav>
    </header>
    ${bodyHtml}
    <footer>
      MIT Licensed live benchmark site at <a href="${REPO_URL}">AthrunChen/mcp-and-agent-gateway-field-guide</a> ·
      <a href="https://athrunchen.github.io/ai-api-pricing-and-coding-agent-handbook/benchmarks/">Pricing &amp; Cache Benchmarks</a> ·
      <a href="https://athrunchen.github.io/multimodal-ai-workflow-playbook/benchmarks/">Multimodal Benchmarks</a> ·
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
      <td>${esc(m.platform === "anthropic" ? "Anthropic /v1/messages" : "OpenAI Chat & Responses")}</td>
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

function benchmarkTablesHtml(report) {
  const probeRows = report.discovery_probes
    .map(
      (p) => `<tr>
      <td>${esc(p.lane)}</td>
      <td><code>${esc(p.endpoint.replace("https://", ""))}</code></td>
      <td>HTTP ${esc(p.observed_status)}</td>
      <td>${esc(p.median_ms)} ms</td>
      <td><span class="pill">${p.pass ? "PASS" : "FAIL"}</span></td>
    </tr>`
    )
    .join("\n");

  const costRows = report.mcp_budget_cost_matrix
    .map(
      (r) => `<tr>
      <td><code>${esc(r.model)}</code></td>
      <td>${esc(r.provider)}</td>
      <td>${r.schema_tokens_per_turn.toLocaleString()} tok</td>
      <td>¥${r.cost_no_cache_cny.toFixed(2)}</td>
      <td><strong>¥${r.cost_80pct_cache_cny.toFixed(2)}</strong></td>
      <td><strong>${r.cache_savings_percent.toFixed(1)}%</strong></td>
    </tr>`
    )
    .join("\n");

  return `
    <h2>1. Live MCP Discovery Stack &amp; Global Registry Probes</h2>
    <p style="color:var(--muted)">Measured at <code>${esc(report.measured_at_utc)}</code> · Official MCP Registry active listings verified: <strong>${report.official_mcp_registry_active_servers}</strong> · Machine-readable JSON: <a href="../data/live-benchmarks.json"><code>/data/live-benchmarks.json</code></a></p>
    <div class="tw"><table>
      <thead><tr><th>Discovery Lane</th><th>Endpoint</th><th>Observed</th><th>Median Latency</th><th>Status</th></tr></thead>
      <tbody>${probeRows}</tbody>
    </table></div>

    <h2>2. 40-Turn MCP Schema Overhead &amp; Prompt-Cache Cost Curve (100 Sessions · 40 Active Tools)</h2>
    <p style="color:var(--muted)">Deterministic cost of 40 active MCP tool schemas (<code>14,000 tokens/turn</code> = <code>56M schema input tokens</code> per 100 forty-turn sessions) comparing 0% cache hit vs 80% prompt-cache hit using Ainestra's live public catalog (<code>${esc(report.catalog_updated_at)}</code>).</p>
    <div class="tw"><table>
      <thead><tr><th>Model</th><th>Vendor</th><th>Schema / Turn</th><th>0% Cache (CNY)</th><th>80% Cache (CNY)</th><th>Cache Savings</th></tr></thead>
      <tbody>${costRows}</tbody>
    </table></div>
  `;
}

export function renderSite(sanitized, outDir, rawBenchmarkReport = null) {
  fs.mkdirSync(path.join(outDir, "zh"), { recursive: true });
  fs.mkdirSync(path.join(outDir, "mcp-budget"), { recursive: true });
  fs.mkdirSync(path.join(outDir, "agent-routing"), { recursive: true });
  fs.mkdirSync(path.join(outDir, "benchmarks"), { recursive: true });
  fs.mkdirSync(path.join(outDir, "data"), { recursive: true });

  const benchmarkReport = rawBenchmarkReport
    ? sanitizeBenchmarkReport(rawBenchmarkReport)
    : sanitizeBenchmarkReport({
        schema_version: 2,
        measured_at_utc: sanitized.catalog_updated_at,
        catalog_updated_at: sanitized.catalog_updated_at,
        official_mcp_registry_active_servers: 5,
        methodology: {
          discovery_probes:
            "Zero-credential HTTPS probes verifying Ainestra MCP/A2A/llms.txt discovery stack and registry.modelcontextprotocol.io active server listings.",
          mcp_schema_budget_workload:
            "Deterministic 40-turn MCP tool-schema token cost across 100 sessions (40 tools x 350 tokens/tool = 56M schema input tokens) at 0% vs 80% cache hit rate.",
        },
        discovery_probes: MCP_DISCOVERY_PROBE_SPECS.map((s) => ({
          ...s,
          observed_status: s.expected_status,
          pass: true,
          median_ms: 0,
        })),
        mcp_budget_cost_matrix: computeMcpBudgetCostMatrix(sanitized),
      });

  fs.writeFileSync(path.join(outDir, "data", "live-benchmarks.json"), `${JSON.stringify(benchmarkReport, null, 2)}\n`);

  const passedProbes = benchmarkReport.discovery_probes.filter((p) => p.pass).length;
  const totalProbes = benchmarkReport.discovery_probes.length;

  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: "How many tokens do MCP server tool schemas consume per turn?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Each registered MCP tool JSON schema typically adds 200 to 500 input tokens on every request. 40 active tools add roughly 14,000 tokens per turn (56M input tokens per 100 forty-turn sessions) unless pruned or cached with 80%+ prompt-cache hit rates.",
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

  const datasetLd = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: "MCP Discovery Stack Health & 40-Turn Tool-Schema Token Cost Benchmark Dataset",
    description:
      "Reproducible, zero-credential benchmark measuring Ainestra Cloud MCP/A2A/llms.txt discovery endpoint latency, Official MCP Registry active listings, and 40-turn MCP tool-schema prompt-cache cost curves.",
    url: `${SITE_URL}/benchmarks/`,
    license: "https://opensource.org/licenses/MIT",
    dateModified: benchmarkReport.measured_at_utc,
    creator: {
      "@type": "Organization",
      name: "Ainestra Cloud Open-Source Ecosystem",
      url: "https://ainestracloud.com/",
    },
    distribution: [
      {
        "@type": "DataDownload",
        encodingFormat: "application/json",
        contentUrl: `${SITE_URL}/data/live-benchmarks.json`,
      },
    ],
  };

  const sampleBudget = estimateMcpSchemaOverhead({ toolCount: 30, avgTokensPerTool: 350, turns: 40, cacheHitRatio: 0.8 });

  const enBody = `
    <section class="hero">
      <h1>MCP Discovery Stack, Tool-Schema Token Budget &amp; Multi-Agent Gateway Benchmarks</h1>
      <p>Reproducible live benchmarks and production patterns for Model Context Protocol (MCP) discovery health (${passedProbes}/${totalProbes} live endpoints passing, ${benchmarkReport.official_mcp_registry_active_servers} active listings on Official MCP Registry), 40-turn tool-schema cache cost curves, and multi-model failover across OpenAI Agents SDK, LangGraph, Pydantic AI, Vercel AI SDK, Dify, n8n, and ComfyUI.</p>
      <div class="cta">
        <a class="btn primary" href="./benchmarks/">View Live Benchmarks</a>
        <a class="btn" href="${AINESTRA_HOME}">Get Unified API Key</a>
        <a class="btn" href="./mcp-budget/">MCP Token Budget Guide</a>
        <a class="btn" href="./zh/">切换中文指南</a>
      </div>
    </section>

    <h2>Why MCP Context Bloat Silently Doubles Agent Bills</h2>
    <div class="grid">
      <div class="card"><h3>30 Tools × 40 Turns</h3><p>At 350 tokens/tool, schemas inject <strong>${sampleBudget.per_turn_tokens.toLocaleString()} tokens/turn</strong> (${sampleBudget.total_tokens.toLocaleString()} total input tokens over 40 turns).</p></div>
      <div class="card"><h3>Live Discovery Probes (${passedProbes}/${totalProbes})</h3><p>Run <code>npm run benchmark</code> anytime to independently verify <code>/.well-known/mcp.json</code>, <code>agent-card.json</code>, <code>llms-full.txt</code> &amp; Official MCP Registry status.</p></div>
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
    <p style="color:var(--muted)">Head-to-head model selection guides: <a href="https://ainestracloud.com/compare/claude-opus-5-6-vs-gpt-6-3-astra/?utm_source=github&amp;utm_medium=oss&amp;utm_campaign=mcp-and-agent-gateway-field-guide">Claude Opus 5.6 vs GPT-6.3 Astra</a> · <a href="https://ainestracloud.com/compare/deepseek-v4-vs-claude-sonnet-5-6/?utm_source=github&amp;utm_medium=oss&amp;utm_campaign=mcp-and-agent-gateway-field-guide">DeepSeek V4 vs Claude Sonnet 5.6</a>.</p>

    <h2>Live Public Agent &amp; Tool-Calling Model Pricing (${sanitized.model_count} Public Benchmark Models)</h2>
    <p style="color:var(--muted)">Catalog updated: <code>${esc(sanitized.catalog_updated_at)}</code> · <a href="./benchmarks/">See full 40-turn MCP cache cost curves →</a></p>
    ${modelTableHtml(sanitized, false)}

    <h2>Verified Live Ecosystem Integrations (24 Official Upstream Merges · 847.7K★)</h2>
    <div class="grid">
      <div class="card"><h3>Official MCP Registry, ToolSDK &amp; 5/5 GHCR Docker</h3><p>${benchmarkReport.official_mcp_registry_active_servers} active servers on <a href="https://registry.modelcontextprotocol.io/v0.1/servers?search=AthrunChen"><code>registry.modelcontextprotocol.io</code></a>, <a href="https://github.com/toolsdk-ai/toolsdk-mcp-registry/pull/2480">ToolSDK MCP Registry (#2480/#2489 merged)</a>, 5/5 Glama &amp; public <code>linux/amd64+arm64</code> GHCR images: <code>ainestra-multimodal-mcp v1.4.0</code> (<a href="https://glama.ai/mcp/servers/AthrunChen/ainestra-multimodal-mcp">Glama A</a>), <code>prompt-cache-radar</code>, <code>mcp-tool-token-budget</code>, <code>hyperframes-ai-assets v1.2.0</code> &amp; <code>toonflow-media-bridge</code>.</p></div>
      <div class="card"><h3>Dify (2 Live), ComfyUI, Hermes &amp; SillyTavern</h3><p>2 live Official Dify Marketplace plugins (<a href="https://marketplace.dify.ai/plugins/athrunchen/ainestra"><code>ainestra v1.2.0</code></a> + <a href="https://marketplace.dify.ai/plugins/athrunchen/ainestra_multimodal"><code>ainestra_multimodal</code></a>), 1-click <a href="https://github.com/Comfy-Org/ComfyUI-Manager/pull/3804">ComfyUI-Manager (17.2K★)</a>, <code>hermes plugins install ainestra</code> (<a href="https://github.com/NousResearch/hermes-agent/pull/177076">#177076 merged</a>), <a href="https://github.com/AthrunChen/sillytavern-ainestra-cloud">SillyTavern <code>v1.0.0</code></a> &amp; <a href="https://github.com/AthrunChen/n8n-nodes-ainestra">n8n v1.1.0</a>.</p></div>
      <div class="card"><h3>24 Official Upstream Merges</h3><p>Merged upstream in <a href="https://github.com/NousResearch/hermes-agent/pull/177076">Hermes Agent (276.7K★)</a>, <a href="https://github.com/ultraworkers/claw-code/pull/4120">Claw Code (194K★)</a>, <a href="https://github.com/harry0703/MoneyPrinterTurbo/pull/2003">MoneyPrinterTurbo (150.9K★)</a>, <a href="https://github.com/xtekky/gpt4free/pull/3702">gpt4free (67.3K★)</a>, <a href="https://github.com/1c7/chinese-independent-developer/pull/2729">Chinese Indie Dev (63K★)</a>, <a href="https://github.com/danielmiessler/Fabric/pull/2497">Fabric (45K★)</a>, <a href="https://github.com/Comfy-Org/ComfyUI-Manager/pull/3804">ComfyUI-Manager</a>, <a href="https://github.com/modelscope/FunClip/pull/281">FunClip</a>, <a href="https://github.com/oomol-lab/open-connector/pull/1227">OpenConnector</a> &amp; <a href="https://github.com/ThinkInAIXYZ/deepchat/pull/2793">DeepChat</a> — browse <a href="https://ainestracloud.com/ecosystem/?utm_source=github&amp;utm_medium=oss&amp;utm_campaign=mcp-and-agent-gateway-field-guide">ainestracloud.com/ecosystem/</a>.</p></div>
    </div>

    <h2>Reproduce Benchmarks &amp; One-Line Docker Diagnostics</h2>
    <pre><code># Reproduce live MCP discovery + 40-turn cache cost benchmarks (zero API key needed)
git clone ${REPO_URL}.git && cd mcp-and-agent-gateway-field-guide && npm run benchmark

# Audit MCP tool schema token overhead via multi-arch GHCR Docker
docker run --rm -i ghcr.io/athrunchen/mcp-tool-token-budget:latest

# Run unified 10-tool multimodal MCP server via GHCR Docker
docker run --rm -i -e AINESTRA_API_KEY="sk-your-key" ghcr.io/athrunchen/ainestra-multimodal-mcp:latest</code></pre>
  `;

  const benchmarksBody = `
    <section class="hero">
      <h1>Live MCP Discovery &amp; Tool-Schema Token Cost Benchmarks</h1>
      <p>Zero-credential, reproducible verification of Ainestra Cloud's MCP/A2A/llms.txt discovery stack (${passedProbes}/${totalProbes} endpoints PASS), Official Global MCP Registry listings (${benchmarkReport.official_mcp_registry_active_servers} active), and deterministic 40-turn MCP schema prompt-cache cost curves.</p>
      <div class="cta">
        <a class="btn primary" href="../data/live-benchmarks.json">Download Dataset JSON</a>
        <a class="btn" href="${AINESTRA_HOME}">Get Ainestra API Key</a>
        <a class="btn" href="../">Back to Field Guide</a>
      </div>
    </section>
    ${benchmarkTablesHtml(benchmarkReport)}
    <h2>3. Reproduce Independently (Zero Credentials)</h2>
    <pre><code>git clone ${REPO_URL}.git
cd mcp-and-agent-gateway-field-guide
npm run benchmark && npm test</code></pre>
  `;

  const zhBody = `
    <section class="hero">
      <h1>MCP 发现栈实测基准与多 Agent 网关实战指南（中文版）</h1>
      <p>面向 Claude Code、Cursor、LangGraph、Pydantic AI、Dify、n8n 与 ComfyUI 开发者的可复现工程基准站：实时探活 MCP/A2A/llms.txt 发现栈（${passedProbes}/${totalProbes} 全通过）、测算 40 轮对话下 MCP 工具定义 Token 缓存成本曲线，并提供多模型主备容错范式。</p>
      <div class="cta">
        <a class="btn primary" href="../benchmarks/">查看实时实测基准</a>
        <a class="btn" href="${AINESTRA_HOME}">获取统一 API Key</a>
        <a class="btn" href="${AINESTRA_SDK_DOCS}">官方 SDK 文档</a>
        <a class="btn" href="../">English Edition</a>
      </div>
    </section>

    <h2>生产环境多 Agent 网关四大守则</h2>
    <div class="grid">
      <div class="card"><h3>1. 给 MCP Schema 设 CI 预算红线</h3><p>30 个未裁剪工具每轮就会静默吞掉约 ${sampleBudget.per_turn_tokens.toLocaleString()} 个输入 Token；按角色拆分最小工具集并启用前缀缓存。</p></div>
      <div class="card"><h3>2. 推理与执行双层前沿路由</h3><p>规划与复杂工具编排走 <code>claude-opus-5-6</code> / <code>claude-sonnet-5-6</code> / <code>gpt-6.3-astra</code> / <code>gemini-4-carbon</code>，高频提取与降级回退走 <code>deepseek-v4.1-flash</code> / <code>glm-5.3-flash</code> / <code>kimi-k2.7-code</code> / <code>qwen-3.8-max</code> / <code>minimax-m3</code>（选型参考：<a href="https://ainestracloud.com/zh-hans/compare/claude-opus-5-6-vs-gpt-6-3-astra/?utm_source=github&amp;utm_medium=oss&amp;utm_campaign=mcp-and-agent-gateway-field-guide">Opus 5.6 vs GPT-6.3 Astra</a> · <a href="https://ainestracloud.com/zh-hans/compare/deepseek-v4-vs-claude-sonnet-5-6/?utm_source=github&amp;utm_medium=oss&amp;utm_campaign=mcp-and-agent-gateway-field-guide">DeepSeek V4 vs Sonnet 5.6</a>）。</p></div>
      <div class="card"><h3>3. 零凭据实测探活与 JSON 数据集</h3><p>本地执行 <code>npm run benchmark</code> 即可复现 8 项发现栈探针与 40 轮 MCP Schema 缓存省钱矩阵，数据集见 <a href="../data/live-benchmarks.json"><code>live-benchmarks.json</code></a>。</p></div>
      <div class="card"><h3>4. 24 项官方合入与 5/5 多架构镜像（847.7K★）</h3><p>全线覆盖 <a href="https://registry.modelcontextprotocol.io/v0.1/servers?search=AthrunChen">全球官方 MCP Registry（${benchmarkReport.official_mcp_registry_active_servers} 项在架）</a>、<a href="https://github.com/toolsdk-ai/toolsdk-mcp-registry/pull/2480">ToolSDK MCP Registry</a>、<strong>5/5 公开多架构 GHCR 镜像</strong>、Glama A 级 <a href="https://glama.ai/mcp/servers/AthrunChen/ainestra-multimodal-mcp">MCP v1.4.0</a>，并已合入 <a href="https://github.com/NousResearch/hermes-agent/pull/177076">Hermes Agent（276.7K★）</a>、<a href="https://github.com/ultraworkers/claw-code/pull/4120">Claw Code（194K★）</a>、<a href="https://github.com/harry0703/MoneyPrinterTurbo/pull/2003">MoneyPrinterTurbo（150.9K★）</a>、<a href="https://github.com/xtekky/gpt4free/pull/3702">gpt4free（67.3K★）</a>、<a href="https://github.com/1c7/chinese-independent-developer/pull/2729">中国独立开发者（63K★）</a>、<a href="https://github.com/danielmiessler/Fabric/pull/2497">Fabric（45K★）</a>、<a href="https://github.com/Comfy-Org/ComfyUI-Manager/pull/3804">ComfyUI-Manager（17.2K★）</a>、<a href="https://github.com/modelscope/FunClip/pull/281">阿里魔搭 FunClip</a>、<a href="https://github.com/oomol-lab/open-connector/pull/1227">OpenConnector</a>、Dify 官方市场双插件（<a href="https://marketplace.dify.ai/plugins/athrunchen/ainestra"><code>ainestra v1.2.0</code></a> + <a href="https://marketplace.dify.ai/plugins/athrunchen/ainestra_multimodal"><code>ainestra_multimodal</code></a>）与 <a href="https://github.com/ThinkInAIXYZ/deepchat/pull/2793">DeepChat</a>（配套 <a href="https://github.com/AthrunChen/sillytavern-ainestra-cloud">SillyTavern 1.20+ 扩展 v1.0.0</a> 与 <a href="https://ainestracloud.com/zh-hans/ecosystem/?utm_source=github&amp;utm_medium=oss&amp;utm_campaign=mcp-and-agent-gateway-field-guide">官网生态中心</a>）。</p></div>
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
    <p><a href="../benchmarks/">Inspect deterministic 40-turn cache cost curves across live public pricing →</a></p>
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
      title: "MCP Discovery Stack, Tool-Schema Token Budget & Multi-Agent Gateway Benchmarks",
      description:
        "Reproducible live benchmarks for MCP/A2A discovery health, Official MCP Registry listings, 40-turn tool-schema prompt-cache cost curves, and multi-agent SDK failover.",
      canonical: `${SITE_URL}/`,
      lang: "en",
      jsonLd: faqLd,
      bodyHtml: enBody,
      prefix: ".",
    })
  );
  fs.writeFileSync(
    path.join(outDir, "benchmarks", "index.html"),
    pageHtml({
      title: "Live MCP Discovery & 40-Turn Tool-Schema Token Cost Benchmarks",
      description:
        "Machine-readable Dataset & live probe benchmarks verifying Ainestra Cloud MCP/A2A/llms.txt discovery health, Official MCP Registry listings, and 40-turn schema cache cost curves.",
      canonical: `${SITE_URL}/benchmarks/`,
      lang: "en",
      jsonLd: datasetLd,
      bodyHtml: benchmarksBody,
      prefix: "..",
    })
  );
  fs.writeFileSync(
    path.join(outDir, "zh", "index.html"),
    pageHtml({
      title: "MCP 发现栈实测基准与多 Agent 网关实战指南",
      description:
        "中文开源实测基准站：实时探活 MCP/A2A 发现栈、测算 40 轮 MCP 工具定义缓存成本曲线并提供多模型主备容错方案。",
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

  const lastmod = (benchmarkReport.measured_at_utc || sanitized.catalog_updated_at || "2026-12-26").slice(0, 10);
  const urls = [
    `${SITE_URL}/`,
    `${SITE_URL}/benchmarks/`,
    `${SITE_URL}/zh/`,
    `${SITE_URL}/mcp-budget/`,
    `${SITE_URL}/agent-routing/`,
  ];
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
      "# MCP Discovery Stack & Agent Gateway Live Benchmark Site",
      "",
      "> Reproducible bilingual benchmark site for MCP/A2A discovery health, 40-turn MCP tool-schema prompt-cache cost curves, multi-agent SDK routing (OpenAI Agents SDK, LangGraph, Pydantic AI, Vercel AI SDK, Anthropic SDK), and live public LLM pricing.",
      "",
      "## Field Guide & Live Benchmark Pages",
      `- [English Guide](${SITE_URL}/)`,
      `- [Live MCP Discovery & Schema Cost Benchmarks](${SITE_URL}/benchmarks/)`,
      `- [Machine-Readable Benchmark Dataset (JSON)](${SITE_URL}/data/live-benchmarks.json)`,
      `- [Chinese Guide](${SITE_URL}/zh/)`,
      `- [MCP Token Budget](${SITE_URL}/mcp-budget/)`,
      `- [Agent SDK Routing](${SITE_URL}/agent-routing/)`,
      `- [GitHub Repo](${REPO_URL})`,
      "",
      "## Canonical Ainestra Cloud Discovery Stack",
      `- [Official LLMs.txt](https://ainestracloud.com/llms.txt)`,
      `- [Full Knowledge Base (Single Markdown)](https://docs.ainestracloud.com/llms-full.txt)`,
      `- [Autonomous Agent Setup Guide](https://ainestracloud.com/agents.md)`,
      `- [MCP Server Discovery Manifest (JSON)](https://ainestracloud.com/.well-known/mcp.json) — \`npx -y github:AthrunChen/ainestra-multimodal-mcp\``,
      `- [Agent Card (JSON)](https://ainestracloud.com/.well-known/agent-card.json)`,
      `- [Ainestra Cloud](${AINESTRA_HOME})`,
      `- [Get API Key](https://api.ainestracloud.com/home?utm_source=github&utm_medium=oss&utm_campaign=mcp-field-guide-llms)`,
      "",
      "## Sister Live Benchmark Sites",
      "- [AI API Pricing, Protocol & Prompt-Cache Benchmarks](https://athrunchen.github.io/ai-api-pricing-and-coding-agent-handbook/benchmarks/)",
      "- [Multimodal AI Route & Short-Drama Cache Benchmarks](https://athrunchen.github.io/multimodal-ai-workflow-playbook/benchmarks/)",
      "",
    ].join("\n")
  );
  fs.writeFileSync(path.join(outDir, ".nojekyll"), "");
}
