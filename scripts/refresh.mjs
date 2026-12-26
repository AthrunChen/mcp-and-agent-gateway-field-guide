#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  computeContentHash,
  renderMarkdownBenchmarkSummary,
  renderMarkdownCatalog,
  renderSite,
  replaceMarkedSection,
  sanitizeBenchmarkReport,
  sanitizePublicPricing,
} from "./lib.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DATA_PATH = path.join(ROOT, "data", "public-pricing.json");
const BENCH_PATH = path.join(ROOT, "data", "live-benchmarks.json");
const README_PATH = path.join(ROOT, "README.md");
const ZH_PATH = path.join(ROOT, "docs", "zh-guide.md");
const DIST_DIR = path.join(ROOT, "dist");
const PUBLIC_URL = "https://api.ainestracloud.com/api/v1/pricing/public";

function parseArgs(argv) {
  const args = { fromFile: null, outDir: DIST_DIR };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--from-file" && argv[i + 1]) args.fromFile = path.resolve(ROOT, argv[++i]);
    else if (argv[i] === "--out-dir" && argv[i + 1]) args.outDir = path.resolve(ROOT, argv[++i]);
  }
  return args;
}

async function loadRaw(fromFile) {
  if (fromFile) return JSON.parse(fs.readFileSync(fromFile, "utf8"));
  const resp = await fetch(PUBLIC_URL, {
    headers: { "User-Agent": "mcp-agent-gateway-field-guide-refresh/2.0" },
    signal: AbortSignal.timeout(15000),
  });
  if (!resp.ok) throw new Error(`HTTP ${resp.status} fetching public pricing`);
  return resp.json();
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const prevHash = fs.existsSync(DATA_PATH)
    ? computeContentHash(JSON.parse(fs.readFileSync(DATA_PATH, "utf8")))
    : null;
  const sanitized = sanitizePublicPricing(await loadRaw(args.fromFile));
  const nextHash = computeContentHash(sanitized);
  const benchmarkReport = fs.existsSync(BENCH_PATH)
    ? sanitizeBenchmarkReport(JSON.parse(fs.readFileSync(BENCH_PATH, "utf8")))
    : null;

  fs.mkdirSync(path.dirname(DATA_PATH), { recursive: true });
  fs.writeFileSync(DATA_PATH, `${JSON.stringify(sanitized, null, 2)}\n`);

  if (fs.existsSync(README_PATH)) {
    let md = fs.readFileSync(README_PATH, "utf8");
    md = replaceMarkedSection(md, "<!-- LIVE_PRICING_START -->", "<!-- LIVE_PRICING_END -->", renderMarkdownCatalog(sanitized, "en"));
    if (benchmarkReport && md.includes("<!-- LIVE_BENCHMARKS_START -->")) {
      md = replaceMarkedSection(
        md,
        "<!-- LIVE_BENCHMARKS_START -->",
        "<!-- LIVE_BENCHMARKS_END -->",
        renderMarkdownBenchmarkSummary(benchmarkReport, "en")
      );
    }
    fs.writeFileSync(README_PATH, md);
  }
  if (fs.existsSync(ZH_PATH)) {
    let zh = fs.readFileSync(ZH_PATH, "utf8");
    zh = replaceMarkedSection(zh, "<!-- LIVE_PRICING_START -->", "<!-- LIVE_PRICING_END -->", renderMarkdownCatalog(sanitized, "zh"));
    if (benchmarkReport && zh.includes("<!-- LIVE_BENCHMARKS_START -->")) {
      zh = replaceMarkedSection(
        zh,
        "<!-- LIVE_BENCHMARKS_START -->",
        "<!-- LIVE_BENCHMARKS_END -->",
        renderMarkdownBenchmarkSummary(benchmarkReport, "zh")
      );
    }
    fs.writeFileSync(ZH_PATH, zh);
  }
  renderSite(sanitized, args.outDir, benchmarkReport);

  console.log(
    JSON.stringify({
      ok: true,
      changed: prevHash !== nextHash,
      model_count: sanitized.model_count,
      catalog_updated_at: sanitized.catalog_updated_at,
      content_hash: nextHash,
      has_benchmarks: Boolean(benchmarkReport),
    })
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
