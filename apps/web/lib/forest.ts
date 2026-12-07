/**
 * Forest plot of the tests of one question (step P5.4), shown only when there is something honest to draw: at least FOREST_MIN_STUDIES
 * different studies that report the same kind of estimate with an interval (a confidence interval, or a standard error, from which
 * estimate ± 1.96 SE is drawn). With fewer, a plot of two or three points looks like a conclusion the data cannot support. No pooled
 * estimate is computed: this is a picture of what the studies report, not a meta-analysis. Pure, no I/O.
 */
import { estimateGroup, paperLabel, type EstimateGroup, type PathRow } from "./relations";

export const FOREST_MIN_STUDIES = 4;

export interface ForestPoint {
  id: string;
  label: string;
  estimate: number;
  low: number;
  high: number;
  /** The interval was computed from the standard error rather than printed. */
  fromSe: boolean;
}

export interface Forest {
  kind: EstimateGroup;
  points: ForestPoint[];
  /** Different studies among the points (a study may give several tests of the question, each drawn as its own line). */
  studies: number;
}

/**
 * Kinds that can share one linear axis around zero. "other" mixes b, d, odds ratios and η² (an odds ratio centres on 1 and needs
 * a log scale, η² has no sign), so it is never drawn.
 */
const DRAWABLE: EstimateGroup[] = ["std_beta", "path_coefficient", "r"];

function interval(r: PathRow): { low: number; high: number; fromSe: boolean } | null {
  if (r.estimate === null) return null;
  if (r.ci_low != null && r.ci_high != null && r.ci_low <= r.ci_high) return { low: r.ci_low, high: r.ci_high, fromSe: false };
  if (r.se != null && r.se > 0) return { low: r.estimate - 1.96 * r.se, high: r.estimate + 1.96 * r.se, fromSe: true };
  return null;
}

/** The forest to draw for these tests, or null when no kind of estimate has enough studies with an interval. */
export function buildForest(rows: PathRow[]): Forest | null {
  // Every test with an interval, by kind. All tests of a study are kept: picking one would be arbitrary (the first in the list).
  const byKind = new Map<EstimateGroup, PathRow[]>();
  for (const r of rows) {
    const kind = estimateGroup(r);
    if (!DRAWABLE.includes(kind) || !interval(r)) continue;
    byKind.set(kind, [...(byKind.get(kind) ?? []), r]);
  }
  const studiesOf = (list: PathRow[]) => new Set(list.map((r) => r.study_id)).size;
  const best = [...byKind.entries()].sort((a, b) => studiesOf(b[1]) - studiesOf(a[1]))[0];
  if (!best || studiesOf(best[1]) < FOREST_MIN_STUDIES) return null;
  const perStudy = new Map<string, number>();
  for (const r of best[1]) perStudy.set(r.study_id, (perStudy.get(r.study_id) ?? 0) + 1);
  const points = best[1].map((r) => {
    const base = `${paperLabel(r.papers)}, ${r.studies?.study_label ?? "?"}`;
    // A study with several tests of the question: name the variables so the lines can be told apart.
    const label = (perStudy.get(r.study_id) ?? 0) > 1 ? `${base}: ${r.iv_label_original} → ${r.dv_label_original}` : base;
    return { id: r.id, label, estimate: r.estimate!, ...interval(r)! };
  });
  return { kind: best[0], points: points.sort((a, b) => a.estimate - b.estimate), studies: studiesOf(best[1]) };
}

/** The x range of the plot: symmetric around zero for correlations and coefficients, padded a little, never narrower than ±0.5. */
export function forestRange(points: ForestPoint[]): { min: number; max: number } {
  const extent = Math.max(0.5, ...points.flatMap((p) => [Math.abs(p.low), Math.abs(p.high)]));
  const pad = Math.ceil(extent * 10 * 1.05) / 10;
  return { min: -pad, max: pad };
}

// ── Correlation Forest (Fisher's z) & Experimental Cohen's d (Mục 8.7, bước E.1) ──

export interface FisherZResult {
  z: number;
  seZ: number;
  viZ: number;
  low: number;
  high: number;
}

/**
 * Computes Fisher's z, its sampling variance vi_z = 1 / (n - 3), and the 95% confidence interval
 * back-transformed to r via tanh. Returns null when n <= 3 or |r| >= 1.
 */
export function fisherZInterval(r: number, n: number): FisherZResult | null {
  if (!Number.isFinite(r) || !Number.isInteger(n) || n <= 3 || Math.abs(r) >= 1) return null;
  const z = Math.atanh(r);
  const seZ = 1 / Math.sqrt(n - 3);
  const viZ = 1 / (n - 3);
  const low = Math.tanh(z - 1.96 * seZ);
  const high = Math.tanh(z + 1.96 * seZ);
  return { z, seZ, viZ, low, high };
}

export interface CorrelationForestInput {
  id: string;
  paperId: string;
  studyId: string;
  label: string;
  citekey: string | null;
  studyLabel: string;
  r: number;
  n: number | null;
  correlationType: string;
  sourceTable: string;
  printedPage: string | null;
  pdfPageIndex: number | null;
}

export interface CorrelationForestPoint {
  id: string;
  paperId: string;
  studyId: string;
  label: string;
  citekey: string | null;
  studyLabel: string;
  r: number;
  n: number;
  z: number;
  viZ: number;
  low: number;
  high: number;
  correlationType: string;
  sourceTable: string;
  printedPage: string | null;
  pdfPageIndex: number | null;
}

export interface CorrelationForest {
  points: CorrelationForestPoint[];
  studies: number;
  /** True only when at least FOREST_MIN_STUDIES distinct studies contribute valid r + n. */
  drawable: boolean;
}

/** Builds a correlation-only forest dataset (Mục 8.7) using Fisher's z CIs; never pools across studies. */
export function buildCorrelationForest(rows: CorrelationForestInput[]): CorrelationForest {
  const points: CorrelationForestPoint[] = [];
  for (const row of rows) {
    if (row.n === null) continue;
    const fz = fisherZInterval(row.r, row.n);
    if (!fz) continue;
    points.push({
      id: row.id,
      paperId: row.paperId,
      studyId: row.studyId,
      label: row.label,
      citekey: row.citekey,
      studyLabel: row.studyLabel,
      r: row.r,
      n: row.n,
      z: fz.z,
      viZ: fz.viZ,
      low: fz.low,
      high: fz.high,
      correlationType: row.correlationType,
      sourceTable: row.sourceTable,
      printedPage: row.printedPage,
      pdfPageIndex: row.pdfPageIndex,
    });
  }
  points.sort((a, b) => a.r - b.r || a.label.localeCompare(b.label));
  const studies = new Set(points.map((p) => p.studyId)).size;
  return { points, studies, drawable: studies >= FOREST_MIN_STUDIES };
}

export interface ConditionGroupInput {
  id: string;
  paperId: string;
  studyId: string;
  conditionLabel: string;
  dvLabel: string;
  mean: number | null;
  sd: number | null;
  n: number | null;
  printedPage: string | null;
  pdfPageIndex: number | null;
}

export interface CohensDResult {
  paperId: string;
  studyId: string;
  dvLabel: string;
  groupA: string;
  groupB: string;
  nA: number;
  nB: number;
  meanA: number;
  meanB: number;
  d: number;
  se: number;
  ciLow: number;
  ciHigh: number;
  printedPage: string | null;
  pdfPageIndex: number | null;
}

/**
 * Computes descriptive Cohen's d and its approximate 95% CI from two experimental condition cells
 * (groupA minus groupB, pooled SD). Returns null when sample sizes or SDs are missing/invalid.
 */
export function computeCohensD(groupA: ConditionGroupInput, groupB: ConditionGroupInput): CohensDResult | null {
  if (
    groupA.mean === null ||
    groupB.mean === null ||
    groupA.sd === null ||
    groupB.sd === null ||
    groupA.n === null ||
    groupB.n === null ||
    groupA.n < 2 ||
    groupB.n < 2 ||
    groupA.sd < 0 ||
    groupB.sd < 0
  ) {
    return null;
  }
  const df = groupA.n + groupB.n - 2;
  if (df <= 0) return null;
  const sp = Math.sqrt(((groupA.n - 1) * groupA.sd * groupA.sd + (groupB.n - 1) * groupB.sd * groupB.sd) / df);
  if (!Number.isFinite(sp) || sp <= 0) return null;
  const d = (groupA.mean - groupB.mean) / sp;
  const se = Math.sqrt((groupA.n + groupB.n) / (groupA.n * groupB.n) + (d * d) / (2 * (groupA.n + groupB.n)));
  return {
    paperId: groupA.paperId,
    studyId: groupA.studyId,
    dvLabel: groupA.dvLabel,
    groupA: groupA.conditionLabel,
    groupB: groupB.conditionLabel,
    nA: groupA.n,
    nB: groupB.n,
    meanA: groupA.mean,
    meanB: groupB.mean,
    d,
    se,
    ciLow: d - 1.96 * se,
    ciHigh: d + 1.96 * se,
    printedPage: groupA.printedPage ?? groupB.printedPage,
    pdfPageIndex: groupA.pdfPageIndex ?? groupB.pdfPageIndex,
  };
}

/**
 * Builds descriptive pairwise Cohen's d contrasts within each study and DV (highest-mean condition
 * minus control/lowest-mean condition) for experimental cells that report M, SD, and n.
 */
export function buildExperimentalEffects(cells: ConditionGroupInput[]): CohensDResult[] {
  const byStudyDv = new Map<string, ConditionGroupInput[]>();
  for (const c of cells) {
    if (c.mean === null || c.sd === null || c.n === null || c.n < 2) continue;
    const key = `${c.paperId}\u0000${c.studyId}\u0000${c.dvLabel.trim().toLowerCase()}`;
    byStudyDv.set(key, [...(byStudyDv.get(key) ?? []), c]);
  }
  const results: CohensDResult[] = [];
  for (const group of byStudyDv.values()) {
    if (group.length < 2) continue;
    const sorted = [...group].sort((a, b) => (b.mean ?? 0) - (a.mean ?? 0));
    const control = group.find((c) => /control|baseline|absent|no\b/i.test(c.conditionLabel));
    const low = control ?? sorted[sorted.length - 1]!;
    const high = sorted.find((c) => c.id !== low.id) ?? sorted[0]!;
    if (high.id === low.id) continue;
    const res = computeCohensD(high, low);
    if (res) results.push(res);
  }
  return results.sort((a, b) => Math.abs(b.d) - Math.abs(a.d));
}
