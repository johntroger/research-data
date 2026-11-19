/**
 * `pnpm worker manual score <packet>` (docs/extraction-v2.md, pilot): runs the machine checks on the answers of a packet, full or core,
 * without the database, and reports what the pilot criteria need: badges and problem rate, completeness, hypothesis tests of experiments
 * that carry neither a coefficient nor a test statistic, the AI-reworded statements whose quote is (not) on its page, the size of the
 * answers, and the token usage of the run when the operator wrote it into usage.json. Writes score.json beside packet.json.
 */
import { existsSync } from "node:fs";
import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { loadTextLayer } from "../pdf/ocr.js";
import { analysePaper } from "../verify/analyse.js";
import { normaliseMatrixIndices } from "../verify/matrix-index.js";
import { verifyQuote } from "../verify/quote.js";
import type { FullData } from "../verify/verify-full.js";
import { type CoreExtras, coreToFull, parseCoreAnswer } from "./core.js";
import { loadAnswers } from "./import.js";
import { PACKET_FILES, type PacketMeta } from "./packet.js";
import { CORE_FILES, coreStudyFileName } from "./packet-core.js";

export interface Usage {
  model?: string;
  input_tokens?: number;
  output_tokens?: number;
  total_tokens?: number;
  tool_uses?: number;
  duration_ms?: number;
}

export interface PacketScore {
  code: string;
  profile: "full" | "core";
  studies: number;
  fields: number;
  badges: Record<string, number>;
  /** (⚠ + hidden) / (✓ + ⚠ + hidden), the threshold rule of CLAUDE.md. */
  problemRate: number;
  missing: string[];
  tests: { all: number; hypothesised: number; experimentHypothesised: number; experimentWithoutResult: number };
  /** Core only: AI-reworded statements (one-line summary, research question, key findings) whose quote was found on its page or the next. */
  reworded: { total: number; quoteFound: number } | null;
  answerChars: number;
  usage: Usage | null;
}

async function loadCore(dir: string): Promise<{ full: FullData; extras: CoreExtras }> {
  const out = path.join(dir, PACKET_FILES.out);
  const read = async <N extends "paper" | "study">(file: string, name: N) => {
    const parsed = parseCoreAnswer(name, await readFile(path.join(out, file), "utf8"));
    if (!parsed.ok) throw new Error(`${file}: ${parsed.error} (run manual check first)`);
    return parsed.data;
  };
  const paper = await read(CORE_FILES.paper, "paper");
  const studies = [];
  for (const [i] of paper.studies.entries()) studies.push(await read(coreStudyFileName(i + 1), "study"));
  return coreToFull(paper as never, studies as never);
}

export async function scorePacket(dir: string, repoRoot: string): Promise<PacketScore> {
  const meta = JSON.parse(await readFile(path.join(dir, PACKET_FILES.meta), "utf8")) as PacketMeta;
  const profile = meta.profile ?? "full";
  const pdf = new Uint8Array(await readFile(path.join(dir, PACKET_FILES.pdf)));
  const layer = await loadTextLayer(pdf, path.join(repoRoot, "extracted_data"));

  let full: FullData;
  let extras: CoreExtras | null = null;
  if (profile === "core") ({ full, extras } = await loadCore(dir));
  else full = (await loadAnswers(dir, meta, { tool: "score", model: "score" }, PACKET_FILES.pdf)).saved;

  const analysis = analysePaper(layer, normaliseMatrixIndices(full).data);
  const badges: Record<string, number> = {};
  for (const f of analysis.fields) badges[f.badge] = (badges[f.badge] ?? 0) + 1;
  const ok = badges.auto_verified ?? 0;
  const attention = badges.needs_attention ?? 0;
  const hidden = badges.hidden ?? 0;

  const isExperiment = (s: FullData["studies"][number], i: number) =>
    s.design.experimental_design !== null || /experiment/.test(full.structure.studies[i]?.research_design ?? "");
  const tested = full.studies.flatMap((s, i) => s.paths.map((p, index) => ({ p, index, label: s.study_label, experiment: isExperiment(s, i) }))).filter((t) => t.p.effect_type !== "control");
  const hypothesised = tested.filter((t) => t.p.status !== "not_hypothesized");
  const experimentHyp = hypothesised.filter((t) => t.experiment);
  const hasTest = (t: (typeof experimentHyp)[number]) =>
    t.p.t_or_z !== null || (extras?.tests.some((x) => x.studyLabel === t.label && x.index === t.index && x.testStat) ?? false);
  const experimentWithoutResult = experimentHyp.filter((t) => t.p.estimate === null && !hasTest(t)).length;

  let reworded: PacketScore["reworded"] = null;
  if (extras) {
    const statements = [extras.oneLineSummary, extras.researchQuestion, ...extras.keyFindings].filter((s): s is NonNullable<typeof s> => s !== null);
    const found = statements.filter((s) => verifyQuote(layer, s.evidence.quote, s.evidence.pdf_page).match !== "not_found").length;
    reworded = { total: statements.length, quoteFound: found };
  }

  const outDir = path.join(dir, PACKET_FILES.out);
  let answerChars = 0;
  for (const f of await readdir(outDir)) if (f.endsWith(".json")) answerChars += (await readFile(path.join(outDir, f), "utf8")).length;
  const usageFile = path.join(dir, "usage.json");
  const usage = existsSync(usageFile) ? (JSON.parse(await readFile(usageFile, "utf8")) as Usage) : null;

  const score: PacketScore = {
    code: meta.code,
    profile,
    studies: full.studies.length,
    fields: analysis.fields.length,
    badges,
    problemRate: ok + attention + hidden === 0 ? 0 : (attention + hidden) / (ok + attention + hidden),
    missing: analysis.missing.map((m) => `${m.kind}: ${m.item}`),
    tests: { all: tested.length, hypothesised: hypothesised.length, experimentHypothesised: experimentHyp.length, experimentWithoutResult },
    reworded,
    answerChars,
    usage,
  };
  await writeFile(path.join(dir, "score.json"), `${JSON.stringify(score, null, 2)}\n`);
  return score;
}

export function formatScore(s: PacketScore): string {
  const b = s.badges;
  const lines = [
    `${s.code} (${s.profile}): ${s.studies} stud${s.studies === 1 ? "y" : "ies"}, ${s.fields} fields: ✓ ${b.auto_verified ?? 0} · ⚠ ${b.needs_attention ?? 0} · ◇ ${b.ai_interpreted ?? 0} · hidden ${b.hidden ?? 0}`,
    `  problem rate ${(100 * s.problemRate).toFixed(1)}% (limit 20%)`,
    `  tests ${s.tests.all}, hypothesised ${s.tests.hypothesised}; experiments: ${s.tests.experimentHypothesised} hypothesised, ${s.tests.experimentWithoutResult} with neither coefficient nor test statistic`,
    `  missing (machine completeness check): ${s.missing.length ? s.missing.join("; ") : "none"}`,
  ];
  if (s.reworded) lines.push(`  AI-reworded statements with their quote on the page: ${s.reworded.quoteFound}/${s.reworded.total}`);
  lines.push(`  answers ${s.answerChars} chars (≈ ${Math.round(s.answerChars / 4)} tokens); usage: ${s.usage ? JSON.stringify(s.usage) : "none recorded (usage.json)"}`);
  return lines.join("\n");
}
