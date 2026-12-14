/**
 * Runs every fixture through the real analysis engine and prints accuracy.
 *   npm run eval            (English)
 *   npm run eval -- pcm     (Pidgin)
 * Targets: >= 85% correct, and no genuine message marked Scam.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { analyze } from "../lib/analyze";
import type { Lang, VerdictKind } from "../lib/types";

type Fixture = { id: string; type: string; expect: VerdictKind; text: string };

const lang: Lang = process.argv[2] === "pcm" ? "pcm" : "en";
const fixtures = JSON.parse(readFileSync(join(__dirname, "..", "fixtures", "messages.json"), "utf8")) as Fixture[];

// A scam caught as "suspicious" is still a safe outcome, so it counts as correct.
const correct = (expect: VerdictKind, got: string) =>
  expect === got || (expect === "scam" && got === "suspicious") || (expect === "suspicious" && got === "scam");

async function main() {
  if (!process.env.GROQ_API_KEY) {
    console.error("Set GROQ_API_KEY in .env.local first.");
    process.exit(1);
  }
  let ok = 0;
  let falseScam = 0;
  const times: number[] = [];
  for (const f of fixtures) {
    const t0 = Date.now();
    const r = await analyze({ text: f.text, language: lang });
    const ms = Date.now() - t0;
    times.push(ms);
    const got = r.kind === "verdict" ? r.verdict : "unreadable";
    const pass = correct(f.expect, got);
    if (pass) ok++;
    if (f.expect === "ok" && got === "scam") falseScam++;
    const flag = pass ? "PASS" : "FAIL";
    const extra = r.kind === "verdict" ? `${r.confidence}/${r.scamType}${r.fallback ? " FALLBACK" : ""}` : "";
    console.log(`${flag}  ${f.id.padEnd(6)} expect=${f.expect.padEnd(10)} got=${got.padEnd(10)} ${extra.padEnd(22)} ${ms}ms`);
    if (!pass && r.kind === "verdict") console.log(`        summary: ${r.summary}`);
  }
  const pct = Math.round((ok / fixtures.length) * 100);
  const sorted = [...times].sort((a, b) => a - b);
  console.log("\n-----------------------------------------");
  console.log(`Accuracy: ${ok}/${fixtures.length} (${pct}%)   target >= 85%  ${pct >= 85 ? "✓" : "✗"}`);
  console.log(`Genuine marked Scam: ${falseScam}   target 0  ${falseScam === 0 ? "✓" : "✗"}`);
  console.log(`Latency: median ${sorted[Math.floor(sorted.length / 2)]}ms, max ${sorted[sorted.length - 1]}ms`);
  process.exit(pct >= 85 && falseScam === 0 ? 0 : 1);
}

main();
