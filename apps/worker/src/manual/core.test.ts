import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { CORE_SCHEMAS, type CorePaper, type CoreStudy } from "@research-data/schema";
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { readTextLayer } from "../pdf/text-layer.js";
import { SYNTHETIC_PAPERS, type SyntheticPaper } from "../synthetic/papers.js";
import { renderPdf } from "../synthetic/render.js";
import { analysePaper } from "../verify/analyse.js";
import type { FullData } from "../verify/verify-full.js";
import { checkPacket } from "./check.js";
import { coreToFull, pFacts } from "./core.js";
import { writePacket } from "./export.js";
import { buildCorePacket, CORE_FILES, coreStudyFileName, isTablePage, paperText } from "./packet-core.js";
import { scorePacket } from "./score.js";

/** What an agent following the core rules would write for a paper whose full answer is known (the answer keys of the synthetic papers). */
function fullToCore(full: FullData): { paper: CorePaper; studies: CoreStudy[] } {
  const d = full.discussion;
  const firstStatement = d.theoretical_contributions[0] ?? full.structure.paper_type_evidence;
  const paper: CorePaper = {
    paper_type: full.structure.paper_type,
    paper_type_evidence: full.structure.paper_type_evidence,
    one_line_summary: { text: "A summary in the agent's own words.", evidence: firstStatement },
    research_question: null,
    gap_type: d.gap_type,
    gap_evidence: d.gap_evidence,
    contribution_type: d.contribution_type,
    studies: full.structure.studies,
    hypothesis_codes: full.structure.hypothesis_codes,
    tables: full.structure.tables,
    theories: full.structure.theories.filter((t) => t.application_role !== "mentioned"),
    key_findings: [],
    theoretical_contributions: d.theoretical_contributions.slice(0, 3),
    practical_implications: d.practical_implications.slice(0, 2),
    limitations: d.limitations.slice(0, 3),
    future_directions: d.future_directions.slice(0, 3),
  };
  const studies = full.studies.map((s): CoreStudy => {
    const { time_design, experimental_design, analysis_method, software, evidence } = s.design;
    const { n, n_evidence, unit_of_analysis, sample_type, country_iso, industry_code, market_type } = s.sample;
    return {
      study_label: s.study_label,
      design: { time_design, experimental_design, analysis_method, software, evidence },
      sample: { n, n_evidence, unit_of_analysis, sample_type, country_iso, industry_code, market_type, evidence: s.sample.evidence, platform: null },
      cmb: { cmb_procedural: s.bias_control.cmb_procedural, cmb_statistical: s.bias_control.cmb_statistical, evidence: s.bias_control.evidence },
      measurements: s.measurements.map((m) => {
        const copy: Partial<typeof m> = { ...m };
        delete copy.items;
        delete copy.HTMT_max;
        return copy as Omit<typeof m, "items" | "HTMT_max">;
      }),
      paths: s.paths
        .filter((p) => p.effect_type !== "control")
        .map((p) => {
          const optional = Object.fromEntries(
            (["se", "ci_low", "ci_high", "ci_method", "t_or_z", "r2_dv", "indirect_effect", "boot_ci"] as const).filter((k) => p[k] !== null).map((k) => [k, p[k]]),
          );
          return {
            hypothesis_code: p.hypothesis_code,
            iv_label_original: p.iv_label_original,
            dv_label_original: p.dv_label_original,
            effect_type: p.effect_type,
            estimate_type: p.estimate_type,
            estimate: p.estimate,
            p_reported_as: p.p_reported_as,
            status: p.status,
            evidence: p.evidence,
            ...(p.mediator_labels.length ? { mediator_labels: p.mediator_labels } : {}),
            ...(p.moderator_labels.length ? { moderator_labels: p.moderator_labels } : {}),
            ...optional,
          };
        }),
      correlation_matrices: s.correlation_matrices,
      condition_cells: s.condition_cells,
    };
  });
  return { paper, studies };
}

const pdfs = new Map<string, Uint8Array>();
beforeAll(async () => {
  for (const p of SYNTHETIC_PAPERS) pdfs.set(p.id, await renderPdf(p.render));
});

describe("core schemas and the conversion to the full shape", () => {
  it.each(SYNTHETIC_PAPERS.map((p) => [p.id, p] as const))("%s: the core answer is valid and passes the machine checks like the full one", async (_id, paper: SyntheticPaper) => {
    const core = fullToCore(paper.answer);
    expect(CORE_SCHEMAS.paper.safeParse(core.paper).success).toBe(true);
    for (const s of core.studies) expect(CORE_SCHEMAS.study.safeParse(s).error?.issues ?? []).toEqual([]);
    const { full } = coreToFull(core.paper, core.studies);
    const layer = await readTextLayer(pdfs.get(paper.id)!);
    const a = analysePaper(layer, full);
    expect(a.missing).toEqual([]);
    const wrong = a.fields.filter((f) => f.badge === "hidden" || (f.badge === "needs_attention" && !paper.expected.attention.includes(f.naturalKey))).map((f) => f.naturalKey);
    expect(wrong).toEqual([]);
    // Fewer fields than the full answer (no items, no control variables), never more.
    expect(a.fields.length).toBeLessThanOrEqual(analysePaper(layer, paper.answer).fields.length);
  });

  it("derives exact p, significance and sign instead of asking for them", () => {
    expect(pFacts("= .03")).toEqual({ exact: 0.03, significant: true });
    expect(pFacts("< .001")).toEqual({ exact: null, significant: true });
    expect(pFacts("= .21")).toEqual({ exact: 0.21, significant: false });
    expect(pFacts("> .05")).toEqual({ exact: null, significant: false });
    expect(pFacts("n.s.")).toEqual({ exact: null, significant: false });
    expect(pFacts("< .10")).toEqual({ exact: null, significant: null }); // does not say whether below .05
    expect(pFacts(null)).toEqual({ exact: null, significant: null });
    const core = fullToCore(SYNTHETIC_PAPERS[0]!.answer);
    const path0 = core.studies[0]!.paths[0]!;
    const { full } = coreToFull(core.paper, [{ ...core.studies[0]!, paths: [{ ...path0, estimate: -0.2, t_or_z: undefined, test_stat: { type: "t", value: 2.5, df: [100] } }] }]);
    const converted = full.studies[0]!.paths[0]!;
    expect(converted.observed_sign).toBe("negative");
    expect(converted.t_or_z).toBe(2.5); // a printed t becomes t_or_z, so the p is recomputed
    expect(full.studies[0]!.measurements.every((m) => m.items.length === 0 && m.HTMT_max === null)).toBe(true);
  });

  it("accepts a path without p_reported_as (the paper printed no p) and reads it as null", () => {
    const core = fullToCore(SYNTHETIC_PAPERS[0]!.answer);
    const path0 = { ...core.studies[0]!.paths[0]! } as Record<string, unknown>;
    delete path0.p_reported_as;
    const study = { ...core.studies[0]!, paths: [path0] };
    expect(CORE_SCHEMAS.study.safeParse(study).error?.issues ?? []).toEqual([]);
    const { full } = coreToFull(core.paper, [study as CoreStudy]);
    expect(full.studies[0]!.paths[0]!.p_reported_as).toBeNull();
    expect(full.studies[0]!.paths[0]!.significant).toBeNull();
  });

  it("keeps the parts that have no place in the full shape beside it", () => {
    const core = fullToCore(SYNTHETIC_PAPERS[1]!.answer);
    const study = core.studies[0]!;
    const withTest = { ...study, sample: { ...study.sample, platform: "Instagram" }, paths: [{ ...study.paths[0]!, test_stat: { type: "F" as const, value: 18.2, df: [1, 416] }, effect_size: { type: "partial_eta_squared" as const, value: 0.04 } }] };
    const { extras } = coreToFull(core.paper, [withTest]);
    expect(extras.platforms).toEqual({ [study.study_label]: "Instagram" });
    expect(extras.tests).toEqual([{ studyLabel: study.study_label, index: 0, hypothesisCode: withTest.paths[0]!.hypothesis_code, testStat: { type: "F", value: 18.2, df: [1, 416] }, effectSize: { type: "partial_eta_squared", value: 0.04 } }]);
    expect(extras.oneLineSummary?.text).toBe("A summary in the agent's own words.");
  });

  it("rejects what the core rules forbid: more than the list limits, a theory only mentioned", () => {
    const core = fullToCore(SYNTHETIC_PAPERS[0]!.answer);
    const ev = core.paper.paper_type_evidence;
    expect(CORE_SCHEMAS.paper.safeParse({ ...core.paper, theoretical_contributions: [ev, ev, ev, ev] }).success).toBe(false);
    expect(CORE_SCHEMAS.paper.safeParse({ ...core.paper, key_findings: Array.from({ length: 6 }, () => ({ text: "x", evidence: ev })) }).success).toBe(false);
    expect(CORE_SCHEMAS.paper.safeParse({ ...core.paper, theories: [{ theory_name_original: "T", application_role: "mentioned", evidence: ev }] }).success).toBe(false);
  });
});

describe("the core packet", () => {
  it("has one text file with visual rows only for table pages, two minified schemas and the core profile", () => {
    const pages = [
      { text: "Introduction. Brands and trust.", rows: "Introduction. Brands and trust." },
      { text: "Table 2\nResults of the structural model", rows: "H1 .42 .05 8.40\nH2 .31 .06 5.10" },
      { text: "Means", rows: "a 4.12 1.20 .81\nb 3.90 1.10 .77\nc 5.01 0.90 .88\nd 4.40 1.30 .79" },
      { text: "As shown in Table 2, trust rises.", rows: "As shown in Table 2, trust rises." },
    ];
    expect(pages.map(isTablePage)).toEqual([false, true, true, false]);
    const text = paperText(pages);
    expect(text).toContain("=== PDF PAGE 1 ===");
    expect(text.match(/VISUAL ROWS/g)).toHaveLength(2);
    const files = buildCorePacket({ code: "C", fileHash: "a".repeat(64), title: "T", pdf: new Uint8Array([1]), pageTexts: pages });
    expect(files.map((f) => f.path)).toEqual(["AGENTS.md", "INSTRUCTIONS.md", "packet.json", "paper.pdf", "paper.txt", "schemas/paper.schema.json", "schemas/study.schema.json"]);
    const schema = files.find((f) => f.path === "schemas/study.schema.json")!.content as string;
    expect(schema.trim().split("\n")).toHaveLength(1); // minified
    const meta = JSON.parse(files.find((f) => f.path === "packet.json")!.content as string);
    expect(meta.profile).toBe("core");
    const instructions = files.find((f) => f.path === "INSTRUCTIONS.md")!.content as string;
    expect(instructions).toMatch(/Do not read the whole PDF/);
    expect(instructions).toMatch(/NOT control variables/);
    expect(instructions).toMatch(/at most 3 theoretical contributions/);
    // The rules added after the first pilot run (docs/extraction-v2.md 9.3): parts of a hypothesis, text-only results, quotes, evidence of constructs, verdicts.
    expect(instructions).toMatch(/H1a, H1b/);
    expect(instructions).toMatch(/go through the results section\s+paragraph by paragraph/);
    expect(instructions).toMatch(/Do not derive a verdict from p/);
    expect(instructions).toMatch(/core-2\.1-pilot/);
  });
});

describe("check and score a core packet", () => {
  let root: string;
  beforeEach(async () => {
    root = await mkdtemp(path.join(tmpdir(), "rd-core-"));
  });
  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });

  async function corePacket(paper: SyntheticPaper) {
    const pdf = pdfs.get(paper.id)!;
    const layer = await readTextLayer(pdf);
    const dir = await writePacket(root, "C", buildCorePacket({ code: "C", fileHash: layer.fileHash, title: "T", pdf, pageTexts: layer.pages.map((p) => ({ text: p.text, rows: p.rowText })) }));
    const core = fullToCore(paper.answer);
    await writeFile(path.join(dir, "out", CORE_FILES.paper), JSON.stringify(core.paper));
    for (const [i, s] of core.studies.entries()) await writeFile(path.join(dir, "out", coreStudyFileName(i + 1)), JSON.stringify(s));
    return dir;
  }

  it("accepts a valid packet and names a wrong study label or a missing file", async () => {
    const paper = SYNTHETIC_PAPERS[2]!; // two studies
    const dir = await corePacket(paper);
    expect((await checkPacket(dir)).ok).toBe(true);
    const study2 = path.join(dir, "out", coreStudyFileName(2));
    const s2 = JSON.parse(await readFile(study2, "utf8"));
    await writeFile(study2, JSON.stringify({ ...s2, study_label: "Study 9" }));
    const wrongLabel = await checkPacket(dir);
    expect(wrongLabel.errors.map((e) => e.message).join(" ")).toMatch(/study_label is "Study 9"/);
    await rm(study2);
    expect((await checkPacket(dir)).errors.map((e) => e.message)).toContain("file is missing");
  });

  it("scores the answers without a database and writes score.json", async () => {
    const paper = SYNTHETIC_PAPERS[1]!; // an experiment
    const dir = await corePacket(paper);
    await writeFile(path.join(dir, "usage.json"), JSON.stringify({ model: "test", total_tokens: 12345 }));
    const score = await scorePacket(dir, root);
    expect(score.profile).toBe("core");
    expect(score.missing).toEqual([]);
    expect(score.badges.hidden ?? 0).toBe(0);
    expect(score.tests.experimentHypothesised).toBeGreaterThan(0);
    expect(score.reworded).toEqual({ total: 1, quoteFound: 1 });
    expect(score.usage?.total_tokens).toBe(12345);
    expect(JSON.parse(await readFile(path.join(dir, "score.json"), "utf8")).code).toBe("C");
  });
});
