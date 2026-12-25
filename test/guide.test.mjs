import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  computeContentHash,
  estimateMcpSchemaOverhead,
  renderMarkdownCatalog,
  renderSite,
  replaceMarkedSection,
  sanitizePublicPricing,
} from "../scripts/lib.mjs";

const FIXTURE = {
  data: {
    price_catalog_updated_at: "2026-12-24T16:06:46Z",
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

test("renderSite emits complete GitHub Pages mirror with valid JSON-LD and discovery files", () => {
  const clean = sanitizePublicPricing(FIXTURE);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "mcp-guide-"));
  try {
    renderSite(clean, tmp);
    for (const rel of [
      "index.html",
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
    const html = fs.readFileSync(path.join(tmp, "index.html"), "utf8");
    const m = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    assert.ok(m);
    assert.equal(JSON.parse(m[1])["@type"], "FAQPage");
    assert.equal(html.includes("hidden-"), false);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
