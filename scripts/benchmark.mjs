#!/usr/bin/env node
/**
 * Live reproducible MCP Discovery Stack, Global Registry & 40-Turn Schema Token Cost benchmark runner.
 * Zero credentials required; probes public /.well-known/*, llms.txt, health, public pricing, and Official MCP Registry.
 */
import fs from "node:fs";
import path from "node:path";
import { performance } from "node:perf_hooks";
import { fileURLToPath } from "node:url";
import {
  MCP_DISCOVERY_PROBE_SPECS,
  computeMcpBudgetCostMatrix,
  sanitizeBenchmarkReport,
  sanitizePublicPricing,
} from "./lib.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const PRICING_PATH = path.join(ROOT, "data", "public-pricing.json");
const BENCH_PATH = path.join(ROOT, "data", "live-benchmarks.json");
const PUBLIC_URL = "https://api.ainestracloud.com/api/v1/pricing/public";

async function probeOnce(spec) {
  const t0 = performance.now();
  const resp = await fetch(spec.endpoint, {
    method: spec.method,
    headers: {
      "User-Agent": "mcp-and-agent-gateway-field-guide-benchmark/2.0",
      Accept: "application/json, text/plain, */*",
    },
    signal: AbortSignal.timeout(15000),
  });
  const text = await resp.text();
  return { status: resp.status, elapsedMs: Math.round(performance.now() - t0), text };
}

function median(values) {
  const s = [...values].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 === 0 ? Math.round((s[m - 1] + s[m]) / 2) : s[m];
}

function countActiveRegistryServers(jsonText) {
  try {
    const parsed = JSON.parse(jsonText);
    const list = Array.isArray(parsed?.servers) ? parsed.servers : [];
    const uniqueNames = new Set();
    for (const item of list) {
      const srv = item?.server || item;
      const meta = item?._meta?.["io.modelcontextprotocol.registry/official"] || {};
      const status = String(meta.status || srv?.status || "active").toLowerCase();
      if (srv?.name && status === "active") uniqueNames.add(srv.name);
    }
    return uniqueNames.size;
  } catch {
    return 0;
  }
}

async function main() {
  const pricingResp = await fetch(PUBLIC_URL, {
    headers: { "User-Agent": "mcp-and-agent-gateway-field-guide-benchmark/2.0" },
    signal: AbortSignal.timeout(15000),
  });
  if (!pricingResp.ok) throw new Error(`HTTP ${pricingResp.status} fetching public pricing`);
  const pricing = sanitizePublicPricing(await pricingResp.json());

  const probes = [];
  let activeRegistryServers = 0;

  for (const spec of MCP_DISCOVERY_PROBE_SPECS) {
    const samples = [];
    let lastStatus = 0;
    let lastBody = "";
    for (let i = 0; i < 2; i += 1) {
      const r = await probeOnce(spec);
      lastStatus = r.status;
      lastBody = r.text;
      samples.push(r.elapsedMs);
    }
    if (spec.id === "official_mcp_registry" && lastStatus === 200) {
      activeRegistryServers = countActiveRegistryServers(lastBody);
    }
    probes.push({
      id: spec.id,
      lane: spec.lane,
      method: spec.method,
      endpoint: spec.endpoint,
      expected_status: spec.expected_status,
      observed_status: lastStatus,
      pass: lastStatus === spec.expected_status && (spec.id !== "official_mcp_registry" || activeRegistryServers >= 5),
      median_ms: median(samples),
      note: spec.note,
    });
  }

  const report = sanitizeBenchmarkReport({
    schema_version: 2,
    measured_at_utc: new Date().toISOString(),
    catalog_updated_at: pricing.catalog_updated_at,
    official_mcp_registry_active_servers: activeRegistryServers,
    methodology: {
      discovery_probes:
        "Zero-credential HTTPS probes (2 samples each) verifying /.well-known/mcp.json, agent-card.json, agent-skills/index.json, llms.txt, docs/llms-full.txt, gateway /health, public pricing, and live active listings on registry.modelcontextprotocol.io.",
      mcp_schema_budget_workload:
        "Deterministic cost of 40 active MCP tool schemas (14,000 tokens/turn = 56M schema input tokens across 100 forty-turn sessions) comparing 0% cache hit vs 80% prompt-cache hit rates.",
    },
    discovery_probes: probes,
    mcp_budget_cost_matrix: computeMcpBudgetCostMatrix(pricing),
  });

  fs.mkdirSync(path.dirname(BENCH_PATH), { recursive: true });
  fs.writeFileSync(PRICING_PATH, `${JSON.stringify(pricing, null, 2)}\n`);
  fs.writeFileSync(BENCH_PATH, `${JSON.stringify(report, null, 2)}\n`);

  const passed = report.discovery_probes.filter((p) => p.pass).length;
  console.log(
    JSON.stringify({
      ok: passed === report.discovery_probes.length,
      measured_at_utc: report.measured_at_utc,
      probes_passed: passed,
      probes_total: report.discovery_probes.length,
      official_mcp_registry_active_servers: activeRegistryServers,
      models: report.mcp_budget_cost_matrix.length,
    })
  );
  if (passed !== report.discovery_probes.length) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
