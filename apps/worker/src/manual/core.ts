/**
 * Core extraction v2 (docs/extraction-v2.md, PILOT): turns a core answer (paper.json + study_<i>.json) into the full shape the machine checks
 * read (FullData), so verification, cross-checks and completeness run unchanged. Only values that a machine can derive are filled in:
 *   - exact p from p as printed ("= .03" → 0.03), significance from it (or from the authors' conclusion), observed sign from the estimate;
 *   - a printed t / z test statistic becomes t_or_z (so the p is recomputed);
 *   - "only a weak CMB test" from the list of statistical tests;
 * everything the core profile does not ask for is empty (null / []), never guessed. The parts that have no place in FullData yet
 * (one-line summary, research question, key findings, platform, F / χ² tests, effect sizes) are returned beside it.
 */
import { CORE_SCHEMAS, type CorePaper, type CorePath, type CoreSchemaName, type CoreStudy, type Evidence, type PaperDiscussion, type PaperStructure, type PathResult, type StudyDetail } from "@research-data/schema";
import type { z } from "zod";
import { type ShortenedQuote, shortenQuotes } from "../extract/quotes.js";
import { parsePValue } from "../verify/number.js";
import type { FullData } from "../verify/verify-full.js";

export interface CoreExtras {
  oneLineSummary: CorePaper["one_line_summary"];
  researchQuestion: CorePaper["research_question"];
  keyFindings: CorePaper["key_findings"];
  /** Platform of each study, by study label. */
  platforms: Record<string, string | null>;
  /** Tests printed as F, t, z or χ² (with effect sizes), by study label and path index. */
  tests: { studyLabel: string; index: number; hypothesisCode: string | null; testStat: CorePath["test_stat"] | null; effectSize: CorePath["effect_size"] | null }[];
}

export type ParsedCore<N extends CoreSchemaName> = { ok: true; data: z.infer<(typeof CORE_SCHEMAS)[N]>; shortened: ShortenedQuote[] } | { ok: false; error: string };

/** One core answer file: JSON parse, shorten over-long quotes, Zod check (the same steps as the full extraction's parseAnswer). */
export function parseCoreAnswer<N extends CoreSchemaName>(name: N, text: string): ParsedCore<N> {
  let json: unknown;
  try {
    json = JSON.parse(text.replaceAll("\\u0000", "\\u2212").replaceAll("\u0000", "\u2212"));
  } catch {
    return { ok: false, error: "the file is not valid JSON (one JSON object, no text or code fences around it)" };
  }
  const shortened = shortenQuotes(json);
  const parsed = CORE_SCHEMAS[name].safeParse(json);
  if (!parsed.success) return { ok: false, error: `does not match the schema: ${parsed.error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`).join("; ")}` };
  return { ok: true, data: parsed.data as z.infer<(typeof CORE_SCHEMAS)[N]>, shortened };
}

/** p as printed → exact p (only for "= x"), and whether it is below .05 (null when the printed p does not say). */
export function pFacts(printed: string | null): { exact: number | null; significant: boolean | null } {
  if (!printed) return { exact: null, significant: null };
  if (/^\s*n\.?\s?s\.?\s*$/i.test(printed)) return { exact: null, significant: false };
  const p = parsePValue(printed);
  if (!p) return { exact: null, significant: null };
  const exact = p.operator === "=" ? p.value : null;
  if (p.operator === "<" || p.operator === "≤") return { exact, significant: p.value <= 0.05 ? true : null };
  if (p.operator === ">" || p.operator === "≥") return { exact, significant: p.value >= 0.05 ? false : null };
  return { exact, significant: p.value < 0.05 };
}

function toPath(p: CorePath): PathResult {
  const printedP = p.p_reported_as ?? null;
  const { exact, significant } = pFacts(printedP);
  const tz = p.t_or_z ?? (p.test_stat && (p.test_stat.type === "t" || p.test_stat.type === "z") ? p.test_stat.value : null);
  return {
    hypothesis_code: p.hypothesis_code,
    iv_label_original: p.iv_label_original,
    dv_label_original: p.dv_label_original,
    mediator_labels: p.mediator_labels ?? [],
    moderator_labels: p.moderator_labels ?? [],
    effect_type: p.effect_type,
    estimate_type: p.estimate_type,
    estimate: p.estimate,
    se: p.se ?? null,
    ci_low: p.ci_low ?? null,
    ci_high: p.ci_high ?? null,
    ci_method: p.ci_method ?? null,
    p_value: exact,
    p_reported_as: printedP,
    t_or_z: tz,
    r2_dv: p.r2_dv ?? null,
    f2: null,
    status: p.status,
    hypothesized_direction: null,
    observed_sign: p.estimate === null || p.estimate === 0 ? null : p.estimate > 0 ? "positive" : "negative",
    significant,
    model_covariates: [],
    indirect_effect: p.indirect_effect ?? null,
    boot_ci: p.boot_ci ?? null,
    mediation_type: null,
    interaction_type: null,
    simple_slopes: [],
    index_moderated_mediation: null,
    evidence: p.evidence,
  };
}

function toStudy(s: CoreStudy): StudyDetail {
  return {
    study_label: s.study_label,
    design: {
      ...s.design,
      manipulation_check: null,
      attention_check: null,
      exclusion_rate: null,
      preregistered: null,
      open_data: null,
    },
    sample: {
      n: s.sample.n,
      n_evidence: s.sample.n_evidence,
      unit_of_analysis: s.sample.unit_of_analysis,
      sample_type: s.sample.sample_type,
      country_iso: s.sample.country_iso,
      industry_code: s.sample.industry_code,
      market_type: s.sample.market_type,
      data_collection_period: null,
      evidence: s.sample.evidence,
    },
    bias_control: {
      cmb_procedural: s.cmb.cmb_procedural,
      cmb_statistical: s.cmb.cmb_statistical,
      // Derived: Harman's single-factor test alone is the weak case the codebook names.
      cmb_weak_only: s.cmb.cmb_statistical.length > 0 && s.cmb.cmb_statistical.every((t) => t === "harman"),
      endogeneity_method: [],
      evidence: s.cmb.evidence,
    },
    measurements: s.measurements.map((m) => ({ ...m, items: [], HTMT_max: null })),
    paths: s.paths.map(toPath),
    correlation_matrices: s.correlation_matrices,
    condition_cells: s.condition_cells,
  };
}

export function coreToFull(paper: CorePaper, studies: CoreStudy[]): { full: FullData; extras: CoreExtras } {
  const structure: PaperStructure = {
    paper_type: paper.paper_type,
    paper_type_evidence: paper.paper_type_evidence,
    studies: paper.studies,
    hypothesis_codes: paper.hypothesis_codes,
    tables: paper.tables,
    theories: paper.theories as PaperStructure["theories"],
  };
  const discussion: PaperDiscussion = {
    contribution_type: paper.contribution_type,
    theoretical_contributions: paper.theoretical_contributions,
    practical_implications: paper.practical_implications,
    limitations: paper.limitations,
    future_directions: paper.future_directions,
    gap_type: paper.gap_type,
    gap_evidence: paper.gap_evidence as Evidence | null,
    problematization_hint: null,
  };
  const extras: CoreExtras = {
    oneLineSummary: paper.one_line_summary,
    researchQuestion: paper.research_question,
    keyFindings: paper.key_findings,
    platforms: Object.fromEntries(studies.map((s) => [s.study_label, s.sample.platform])),
    tests: studies.flatMap((s) =>
      s.paths
        .map((p, index) => ({ studyLabel: s.study_label, index, hypothesisCode: p.hypothesis_code, testStat: p.test_stat ?? null, effectSize: p.effect_size ?? null }))
        .filter((t) => t.testStat || t.effectSize),
    ),
  };
  return { full: { structure, discussion, studies: studies.map(toStudy) }, extras };
}
