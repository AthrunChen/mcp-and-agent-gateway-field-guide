import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  MCP_DISCOVERY_PROBE_SPECS,
  computeContentHash,
  computeMcpBudgetCostMatrix,
  estimateMcpSchemaOverhead,
  renderMarkdownBenchmarkSummary,
  renderMarkdownCatalog,
  renderSite,
  replaceMarkedSection,
  sanitizeBenchmarkReport,
  sanitizePublicPricing,
} from "../scripts/lib.mjs";

const FIXTURE = {
  data: {
    price_catalog_updated_at: "2026-12-26T10:00:00Z",
    public_anchor_groups: [{ id: 1, name: "hidden-internal-group" }],
    models: [
      {
        name: "claude-fable-5",
        provider: "Anthropic",
        platform: "anthropic",
        anchor_group: { id: 7, name: "hidden-anchor" },
        source_usd_per_million: { input: 10, output: 50, cache_read: 1 },
        gateway_cny_per_million: { input: 14, output: 70, cache_read: 1.4 },
        savings_percent: 80.56,
      },
      {
        name: "kimi-k3",
        provider: "Moonshot",
        platform: "openai",
        available_groups: [{ id: 22, name: "hidden-avail" }],
        source_usd_per_million: { input: 0.6, output: 2.5, cache_read: 0.1 },
        gateway_cny_per_million: { input: 0.8, output: 3.3, cache_read: 0.12 },
        savings_percent: 81.48,
      },
    ],
  },
};

test("sanitizePublicPricing strips group metadata and allowlists strictly public fields", () => {
  const clean = sanitizePublicPricing(FIXTURE);
  assert.equal(clean.model_count, 2);
  assert.deepEqual(
    clean.models.map((m) => m.name),
    ["claude-fable-5", "kimi-k3"]
  );
  const s = JSON.stringify(clean);
  assert.equal(s.includes("hidden-"), false);
  assert.equal(s.includes("anchor_group"), false);
  assert.equal(s.includes("available_groups"), false);
});

test("estimateMcpSchemaOverhead computes accurate per-turn and multi-turn token overhead", () => {
  const res = estimateMcpSchemaOverhead({ toolCount: 30, avgTokensPerTool: 350, turns: 40, cacheHitRatio: 0.8 });
  assert.equal(res.per_turn_tokens, 10500);
  assert.equal(res.total_tokens, 420000);
  assert.equal(res.cached_tokens, 336000);
  assert.equal(res.uncached_tokens, 84000);
});

test("computeMcpBudgetCostMatrix calculates 40-turn schema cache savings deterministically", () => {
  const clean = sanitizePublicPricing(FIXTURE);
  const matrix = computeMcpBudgetCostMatrix(clean);
  assert.equal(matrix.length, 2);
  const claude = matrix.find((r) => r.model === "claude-fable-5");
  assert.equal(claude.schema_tokens_per_turn, 14000);
  assert.equal(claude.tokens_per_100_sessions_m, 56);
  // 56M * 14 = 784 CNY without cache; with 80% cache: 11.2*14 + 44.8*1.4 = 156.8 + 62.72 = 219.52 CNY (72% savings)
  assert.equal(claude.cost_no_cache_cny, 784);
  assert.equal(claude.cost_80pct_cache_cny, 219.52);
  assert.equal(claude.cache_savings_percent, 72);
});

test("sanitizeBenchmarkReport strips non-allowlisted fields and renders markdown summary", () => {
  const clean = sanitizePublicPricing(FIXTURE);
  const sanitized = sanitizeBenchmarkReport({
    measured_at_utc: "2026-12-26T10:40:00Z",
    catalog_updated_at: clean.catalog_updated_at,
    official_mcp_registry_active_servers: 5,
    secret_field: "must-strip-secret",
    methodology: {
      discovery_probes: "Zero-credential HTTPS probes",
      mcp_schema_budget_workload: "40 tools x 40 turns x 100 sessions",
    },
    discovery_probes: MCP_DISCOVERY_PROBE_SPECS.map((s) => ({
      ...s,
      observed_status: 200,
      pass: true,
      median_ms: 120,
      internal_ip: "10.0.0.1",
    })),
    mcp_budget_cost_matrix: computeMcpBudgetCostMatrix(clean),
  });
  const s = JSON.stringify(sanitized);
  assert.equal(s.includes("must-strip-secret"), false);
  assert.equal(s.includes("internal_ip"), false);
  assert.equal(sanitized.discovery_probes.length, 8);
  const mdEn = renderMarkdownBenchmarkSummary(sanitized, "en");
  const mdZh = renderMarkdownBenchmarkSummary(sanitized, "zh");
  assert.match(mdEn, /8\/8 PASS/);
  assert.match(mdZh, /5 个 active 服务/);
});

test("renderMarkdownCatalog and replaceMarkedSection render deterministic EN/ZH blocks", () => {
  const clean = sanitizePublicPricing(FIXTURE);
  const en = renderMarkdownCatalog(clean, "en");
  const zh = renderMarkdownCatalog(clean, "zh");
  assert.match(en, /`claude-fable-5`/);
  assert.match(zh, /公开目录更新时间/);
  assert.equal(computeContentHash(clean).length, 16);
  const merged = replaceMarkedSection(
    "H\n<!-- LIVE_PRICING_START -->\nOLD\n<!-- LIVE_PRICING_END -->\nT",
    "<!-- LIVE_PRICING_START -->",
    "<!-- LIVE_PRICING_END -->",
    en
  );
  assert.equal(merged.includes("OLD"), false);
  assert.match(merged, /`kimi-k3`/);
});

test("renderSite emits complete GitHub Pages mirror with /benchmarks/ Dataset JSON-LD and live-benchmarks.json", () => {
  const clean = sanitizePublicPricing(FIXTURE);
  const bench = sanitizeBenchmarkReport({
    measured_at_utc: "2026-12-26T10:40:00Z",
    catalog_updated_at: clean.catalog_updated_at,
    official_mcp_registry_active_servers: 5,
    methodology: { discovery_probes: "test", mcp_schema_budget_workload: "test" },
    discovery_probes: MCP_DISCOVERY_PROBE_SPECS.map((s) => ({
      ...s,
      observed_status: 200,
      pass: true,
      median_ms: 145,
    })),
    mcp_budget_cost_matrix: computeMcpBudgetCostMatrix(clean),
  });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "mcp-guide-"));
  try {
    renderSite(clean, tmp, bench);
    for (const rel of [
      "index.html",
      "benchmarks/index.html",
      "data/live-benchmarks.json",
      "zh/index.html",
      "mcp-budget/index.html",
      "agent-routing/index.html",
      "sitemap.xml",
      "robots.txt",
      "llms.txt",
      ".nojekyll",
    ]) {
      assert.equal(fs.existsSync(path.join(tmp, rel)), true, `Missing ${rel}`);
    }
    const homeHtml = fs.readFileSync(path.join(tmp, "index.html"), "utf8");
    const homeLd = homeHtml.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    assert.ok(homeLd);
    assert.equal(JSON.parse(homeLd[1])["@type"], "FAQPage");

    const benchHtml = fs.readFileSync(path.join(tmp, "benchmarks/index.html"), "utf8");
    const benchLd = benchHtml.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    assert.ok(benchLd);
    const ds = JSON.parse(benchLd[1]);
    assert.equal(ds["@type"], "Dataset");
    assert.match(ds.distribution[0].contentUrl, /\/data\/live-benchmarks\.json$/);
    assert.equal(benchHtml.includes("hidden-"), false);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
