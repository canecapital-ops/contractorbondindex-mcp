// Local verification: calls every tool over MCP Streamable HTTP with the official client,
// then checks each answer against the dataset snapshot AND against the live public dataset.
// Usage: node test/verify.mjs [http://127.0.0.1:8787/mcp]
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";

const endpoint = process.argv[2] || "http://127.0.0.1:8787/mcp";
const local = JSON.parse(readFileSync(new URL("../data/contractor-bond-dataset.json", import.meta.url)));
const sha = (b) => createHash("sha256").update(b).digest("hex");
const calcSrc = readFileSync(new URL("../data/SOURCE-calculator.ts.txt", import.meta.url), "utf8");

const results = [];
const mismatches = [];
function check(name, cond, detail = "") {
  results.push({ name, pass: !!cond, detail });
  if (!cond) mismatches.push({ name, detail });
}

// live dataset parity
let liveInfo = "not fetched";
try {
  const resp = await fetch("https://contractorbondindex.com/data/contractor-bond-dataset.json");
  const buf = Buffer.from(await resp.arrayBuffer());
  liveInfo = "HTTP " + resp.status + " sha256 " + sha(buf);
  check("snapshot matches live public dataset", sha(buf) === sha(readFileSync(new URL("../data/contractor-bond-dataset.json", import.meta.url))), liveInfo);
} catch (e) { liveInfo = "fetch failed: " + e.message; }

const S = (code) => local.records.find((r) => r.recordType === "state" && r.stateCode === code);
const T = (code, t) => local.records.find((r) => r.recordType === "state-trade" && r.stateCode === code && r.trade === t);
const M = (t) => local.records.find((r) => r.recordType === "trade-market-range" && r.trade === t);
const bands = { excellent: [0.005, 0.015], good: [0.015, 0.03], fair: [0.03, 0.06] };
for (const [k, [a, b]] of Object.entries(bands))
  check("premium band " + k + " present in site calculator source", calcSrc.includes(k + ": [" + a + ", " + b + "]"));

const client = new Client({ name: "cbi-verify", version: "0.1.0" });
await client.connect(new StreamableHTTPClientTransport(new URL(endpoint)));
const tools = (await client.listTools()).tools;
const names = tools.map((t) => t.name).sort();
check("6 tools listed", names.length === 6, names.join(","));
for (const t of tools) check("annotations read-only: " + t.name, t.annotations?.readOnlyHint === true && t.annotations?.destructiveHint === false && t.annotations?.openWorldHint === false);

async function call(name, args = {}) {
  const r = await client.callTool({ name, arguments: args });
  return { text: r.content?.map((c) => c.text).join("\n") ?? "", s: r.structuredContent, isError: !!r.isError };
}
const REQUIRED = ["statutory", "verified", "Disclaimer:", "contractorbondindex.com"];
function hasRequired(label, r, { statutoryWord = true } = {}) {
  const t = r.text;
  check(label + ": has statutory/illustrative label", /statutory|illustrative/i.test(t));
  check(label + ": has verification date", /Last verified: (\d{4}-\d{2}-\d{2}|not stated)/.test(t));
  check(label + ": has disclaimer", t.includes("Disclaimer:") && /not legal/.test(t));
  check(label + ": has contractorbondindex.com link", /https:\/\/contractorbondindex\.com\//.test(t));
  check(label + ": structured has disclaimer + calculator", !!r.s?.disclaimer && !!r.s?.calculator?.url);
}

const examples = {};

// 1 list_coverage
let r = await call("list_coverage");
examples.list_coverage = r.text;
const codes = local.records.filter((x) => x.recordType === "state").map((x) => x.stateCode);
check("list_coverage: 13 states", r.s.stateCount === 13 && codes.every((c) => r.s.states.some((s) => s.stateCode === c)));
check("list_coverage: 5 trades", r.s.tradeCount === 5);
hasRequired("list_coverage", r);

// 2 lookup: California, Texas, trades
const cases = [
  { state: "California", entity_type: "sole" },
  { state: "CA", entity_type: "entity" },
  { state: "CA", trade: "electrician" },
  { state: "Texas" },
  { state: "TX", trade: "hvac" },
  { state: "TX", trade: "general-contractor" },
  { state: "TX", trade: "plumber" },
  { state: "Arizona", trade: "electrician" },
  { state: "AZ", trade: "general-contractor", annual_revenue_usd: 2000000 },
  { state: "Illinois", trade: "roofer" },
  { state: "Washington", trade: "electrician" },
  { state: "Nevada" },
  { state: "north carolina", trade: "general-contractor" },
];
for (const c of cases) {
  r = await call("lookup_state_requirements", c);
  const label = "lookup " + JSON.stringify(c);
  examples[label] = r.text;
  const code = S_code(c.state);
  const st = S(code);
  const ov = c.trade ? T(code, c.trade) : null;
  const ent = c.entity_type === "entity";
  const app = ov && ov.tradeApplicationFeeUsd != null ? ov.tradeApplicationFeeUsd : st.applicationFeeUsd;
  const init = ov && ov.tradeInitialFeeUsd != null ? ov.tradeInitialFeeUsd : ent ? st.initialLicenseFeeEntityUsd : st.initialLicenseFeeSoleUsd;
  const ren = ov && ov.tradeRenewalFeeUsd != null ? ov.tradeRenewalFeeUsd : ent ? st.renewalFeeEntityUsd : st.renewalFeeSoleUsd;
  let bond = ov ? ov.tradeBondAmountUsd : c.trade && c.trade !== "general-contractor" ? st.bondSpecialtyAmountUsd : st.bondGeneralAmountUsd;
  if (code === "AZ" && c.trade === "general-contractor" && c.annual_revenue_usd != null) {
    const v = c.annual_revenue_usd; bond = v <= 150000 ? 5000 : v <= 500000 ? 15000 : v <= 1000000 ? 25000 : v <= 5000000 ? 50000 : v <= 10000000 ? 75000 : 100000;
  }
  const f = r.s.figures;
  check(label + ": application fee", f.applicationFeeUsd.value === app, f.applicationFeeUsd.value + " vs " + app);
  check(label + ": initial total", f.initialTotalUsd.value === Math.round((app + init) * 100) / 100, f.initialTotalUsd.value + " vs " + (app + init));
  check(label + ": renewal", f.renewalFeeUsd.value === ren, f.renewalFeeUsd.value + " vs " + ren);
  check(label + ": bond", f.bondAmountUsd.value === bond, f.bondAmountUsd.value + " vs " + bond);
  check(label + ": llc extra", f.llcExtraBondUsd.value === (ent ? st.llcExtraBondUsd : 0));
  check(label + ": verified date = dataset", r.s.basis.lastVerifiedDate === st.lastVerifiedDate);
  check(label + ": sources from dataset", st.sources.every((s) => r.s.basis.sources.some((x) => x.url === s.url)));
  check(label + ": calculator url", r.s.calculator.url.startsWith(st.calculatorUrl));
  hasRequired(label, r);
}
function S_code(s) {
  const m = local.records.find((x) => x.recordType === "state" && (x.state.toLowerCase() === s.toLowerCase() || x.stateCode.toLowerCase() === s.toLowerCase()));
  return m.stateCode;
}

// 3 bond premium
for (const c of [{ state: "CA", credit_tier: "good" }, { state: "CA", entity_type: "entity", credit_tier: "excellent" }, { state: "Texas", trade: "electrician" }, { state: "WA", trade: "electrician" }, { state: "California", trade: "roofer" }]) {
  r = await call("estimate_bond_premium", c);
  const label = "premium " + JSON.stringify(c);
  examples[label] = r.text;
  const code = S_code(c.state);
  const st = S(code);
  const ov = c.trade ? T(code, c.trade) : null;
  const bond = ov ? ov.tradeBondAmountUsd : c.trade && c.trade !== "general-contractor" ? st.bondSpecialtyAmountUsd : st.bondGeneralAmountUsd;
  const face = bond + (c.entity_type === "entity" ? st.llcExtraBondUsd : 0);
  check(label + ": face", r.s.totalBondFaceUsd === face, r.s.totalBondFaceUsd + " vs " + face);
  for (const e of r.s.premiumEstimates) {
    const [lo, hi] = bands[e.creditTier];
    const expLo = Math.max(100, Math.round(face * lo)), expHi = Math.max(150, Math.round(face * hi));
    check(label + ": " + e.creditTier + " premium", e.annualPremiumLowUsd === expLo && e.annualPremiumHighUsd === expHi, e.annualPremiumLowUsd + "-" + e.annualPremiumHighUsd + " vs " + expLo + "-" + expHi);
  }
  check(label + ": zero bond -> no estimate", face > 0 || r.s.premiumEstimates.length === 0);
  check(label + ": labeled illustrative", /illustrative/i.test(r.text));
  hasRequired(label, r);
}

// 4 trade ranges
for (const c of [{ trade: "roofer" }, { trade: "hvac", state: "California" }, { trade: "electrician", state: "TX" }]) {
  r = await call("get_trade_insurance_ranges", c);
  const label = "ranges " + JSON.stringify(c);
  examples[label] = r.text;
  const m = M(c.trade);
  check(label + ": GL range", r.s.glMonthlyUsd.low === m.glMonthlyLowUsd && r.s.glMonthlyUsd.high === m.glMonthlyHighUsd);
  check(label + ": WC range", r.s.wcRatePer100PayrollUsd.low === m.wcRatePer100LowUsd && r.s.wcRatePer100PayrollUsd.high === m.wcRatePer100HighUsd);
  check(label + ": illustrative label", /illustrative/i.test(r.text));
  check(label + ": calculator url", r.s.calculator.url.startsWith(m.calculatorUrl));
  hasRequired(label, r);
}

// 5 compare
r = await call("compare_states", { states: ["California", "Texas", "WA"], trade: "electrician" });
examples["compare CA/TX/WA electrician"] = r.text;
for (const row of r.s.rows) {
  const ov = T(row.stateCode, "electrician");
  check("compare " + row.stateCode + ": bond", row.bondAmountUsd === ov.tradeBondAmountUsd, row.bondAmountUsd + " vs " + ov.tradeBondAmountUsd);
}
r = await call("compare_states", { states: ["CA", "Ohio"] });
check("compare with uncovered state errors safely", r.isError === true, r.text.slice(0, 120));

// 6 calculator url
r = await call("get_calculator_url", { state: "TX", trade: "plumber" });
examples["get_calculator_url TX plumber"] = r.text;
check("calculator url state", r.s.stateCalculatorUrl.startsWith(S("TX").calculatorUrl));
check("calculator url trade", r.s.tradeCalculatorUrl.startsWith(M("plumber").calculatorUrl));

// negative
r = await call("lookup_state_requirements", { state: "Ohio" });
examples["lookup Ohio (not covered)"] = r.text;
check("uncovered state returns error, no figures", r.isError && !/\$\d/.test(r.text));
r = await call("lookup_state_requirements", { state: "CA", trade: "welder" }).catch((e) => ({ text: String(e.message), isError: true, rejected: true }));
check("unknown trade rejected", r.isError === true, r.text.slice(0, 120));

await client.close();

// calculator links resolve
const urls = new Set();
for (const s of local.records) if (s.calculatorUrl) urls.add(s.calculatorUrl);
for (const u of urls) {
  try { const x = await fetch(u, { method: "HEAD" }); check("link live " + u, x.status === 200, "HTTP " + x.status); }
  catch (e) { check("link live " + u, false, e.message); }
}

const passed = results.filter((x) => x.pass).length;
const report = { endpoint, ranAt: new Date().toString(), liveDataset: liveInfo, total: results.length, passed, failed: results.length - passed, mismatches, results, examples };
writeFileSync(new URL("./results.json", import.meta.url), JSON.stringify(report, null, 2));
console.log("checks: " + passed + "/" + results.length + " passed; mismatches: " + mismatches.length);
for (const m of mismatches) console.log("MISMATCH", m.name, m.detail);
