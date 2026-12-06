/**
 * Summary matrix & Gap Studio logic (step 3b.2 + M.1, Mục 8.4):
 * Pure logic, no I/O: groups and formats per-paper and per-study matrix rows,
 * sorts/groups papers, scopes matrix by Variable A <-> Variable B queries,
 * and builds 2D Cross-Tab Gap matrices.
 */
import type { DiscoveryItem } from "./discovery";
import { decadeOf } from "./library";
import {
  apaNumber,
  findRows,
  formatCi,
  formatEstimate,
  formatP,
  hasQuestion,
  isVerified,
  paperLabel,
  type Concept,
  type PathRow,
  type RelationQuery,
} from "./relations";
import { academicSentence } from "./sentence";
import { canonicalizeTheory } from "./theory-taxonomy";

export interface TheoryRow {
  paper_id: string;
  theory_name_original: string;
  application_role: string;
  canonical_name?: string | null;
  theories?: { canonical_name: string } | null;
}

export interface SampleRow {
  paper_id: string;
  study_id: string;
  n: number | null;
  country_iso: string[];
  sample_type: string | null;
  market_type?: string | null;
  industry_code?: string | null;
  studies: {
    study_label: string;
    position: number;
    research_design: string | null;
    time_design?: string | null;
    analysis_method?: string[];
    software?: string | null;
    cmb_statistical?: string[];
    cmb_weak_only?: boolean | null;
  } | null;
}

export type MatrixPath = PathRow & { ci_low?: number | null; ci_high?: number | null; r2_dv?: number | null };

export interface MatrixMeasurementInput {
  paper_id: string;
  construct_label_original: string;
  canonical_name?: string | null;
  scale_source: string | null;
  n_items: number | null;
  alpha: number | null;
  cr: number | null;
  ave: number | null;
}

export interface MatrixSummaryInput {
  paper_id: string;
  research_question: string | null;
  question_page_index: number | null;
  question_match: string | null;
  findings: { text: string; quote: string; pdf_page_index: number; match: string }[] | null;
}

export interface MatrixStatementFieldInput {
  paper_id: string;
  natural_key: string;
  value: unknown;
}

export interface MatrixExtraData {
  measurements?: MatrixMeasurementInput[];
  summaries?: MatrixSummaryInput[];
  statementFields?: MatrixStatementFieldInput[];
}

export interface TheoryChip {
  name: string;
  role: string;
}

export interface StudyInfo {
  studyId: string;
  label: string;
  position: number;
  design: string | null;
  n: number | null;
  countries: string[];
  sampleType: string | null;
  timeDesign?: string | null;
  analysisMethods?: string[];
  software?: string | null;
  cmbStatistical?: string[];
  cmbWeakOnly?: boolean | null;
  marketType?: string | null;
  industryCode?: string | null;
}

export interface Outcome {
  supported: number;
  notSupported: number;
  mixed: number;
  /** Hypothesis tests that are not ✓ / ★: shown, not counted. */
  unchecked: number;
}

export interface PathLine {
  id: string;
  naturalKey: string;
  hypothesis: string | null;
  relation: string;
  effect: PathRow["effect_type"];
  statistic: string;
  r2: string;
  status: PathRow["status"];
  verified: boolean;
  printedPage: string | null;
  sentence?: string | null;
}

export interface MatrixStudy extends StudyInfo {
  lines: PathLine[];
}

export interface MatrixConstructs {
  ivs: string[];
  mediators: string[];
  moderators: string[];
  dvs: string[];
}

export interface MatrixScaleItem {
  construct: string;
  source: string | null;
  nItems: number | null;
  alpha: number | null;
  cr: number | null;
  ave: number | null;
}

export interface MatrixStatements {
  theoretical: string[];
  practical: string[];
  limitations: string[];
  future: string[];
}

export interface MatrixRow {
  paperId: string;
  theories: TheoryChip[];
  coreTheories: TheoryChip[];
  mentionedTheoriesCount: number;
  studies: MatrixStudy[];
  outcome: Outcome;
  totalN: number;
  constructs: MatrixConstructs;
  scales: MatrixScaleItem[];
  researchQuestion: string | null;
  keyFindings: string[];
  statements: MatrixStatements;
}

const ROLE_RANK: Record<string, number> = { tested: 0, extended: 1, hypothesis_derivation: 2, framing: 3, mentioned: 4 };

const pretty = (name: string) => (name === name.toLowerCase() ? name.charAt(0).toUpperCase() + name.slice(1) : name);

/** Up to `limit` distinct theories, the ones the paper actually leans on first; names only mentioned come last. */
export function theoryChips(theories: TheoryRow[], limit = 3): TheoryChip[] {
  const seen = new Set<string>();
  return [...theories]
    .sort((a, b) => (ROLE_RANK[a.application_role] ?? 9) - (ROLE_RANK[b.application_role] ?? 9))
    .filter((t) => {
      const key = t.theory_name_original.trim().toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, limit)
    .map((t) => ({ name: pretty(t.theory_name_original.trim()), role: t.application_role }));
}

/** Canonicalized theories excluding `mentioned` by default, ordered by depth of use. */
export function canonicalTheoryChips(theories: TheoryRow[], includeMentioned = false): TheoryChip[] {
  const seen = new Set<string>();
  return [...theories]
    .filter((t) => includeMentioned || t.application_role !== "mentioned")
    .sort((a, b) => (ROLE_RANK[a.application_role] ?? 9) - (ROLE_RANK[b.application_role] ?? 9))
    .map((t) => ({
      name: canonicalizeTheory(t.theory_name_original, t.canonical_name ?? t.theories?.canonical_name ?? null),
      role: t.application_role,
    }))
    .filter((t) => {
      const key = t.name.trim().toLowerCase();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

const isHypothesisTest = (p: PathRow) => p.effect_type !== "control" && p.status !== "not_hypothesized";

export function outcomeOf(paths: PathRow[]): Outcome {
  const o: Outcome = { supported: 0, notSupported: 0, mixed: 0, unchecked: 0 };
  for (const p of paths.filter(isHypothesisTest)) {
    if (!isVerified(p)) o.unchecked++;
    else if (p.status === "supported") o.supported++;
    else if (p.status === "not_supported") o.notSupported++;
    else o.mixed++;
  }
  return o;
}

const ci = (p: MatrixPath) => formatCi(p);

/** `moderatorWord` is the word for "moderator" in the language of the page (the line is built on the server for a client component). */
export function pathLine(p: MatrixPath, moderatorWord = "điều tiết"): PathLine {
  const relation = `${p.iv_label_original}${p.mediator_labels.length ? ` → ${p.mediator_labels.join(", ")}` : ""}${p.moderator_labels.length ? ` (${moderatorWord}: ${p.moderator_labels.join(", ")})` : ""} → ${p.dv_label_original}`;
  return {
    id: p.id,
    naturalKey: p.natural_key,
    hypothesis: p.hypothesis_code,
    relation,
    effect: p.effect_type,
    statistic: [formatEstimate(p), ci(p), formatP(p)].filter(Boolean).join(", "),
    r2: p.r2_dv != null ? `R² = ${apaNumber(p.r2_dv)}` : "",
    status: p.status,
    verified: isVerified(p),
    printedPage: p.evidence?.printed_page ?? null,
    sentence: p.papers ? academicSentence(p) : null,
  };
}

function uniqText(items: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of items) {
    const clean = raw.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
  }
  return out;
}

function constructsOf(paths: MatrixPath[]): MatrixConstructs {
  const nonCtrl = paths.filter((p) => p.effect_type !== "control");
  return {
    ivs: uniqText(nonCtrl.map((p) => p.iv_label_original)),
    mediators: uniqText(nonCtrl.flatMap((p) => p.mediator_labels)),
    moderators: uniqText(nonCtrl.flatMap((p) => p.moderator_labels)),
    dvs: uniqText(nonCtrl.map((p) => p.dv_label_original)),
  };
}

function scalesOf(rows: MatrixMeasurementInput[]): MatrixScaleItem[] {
  const seen = new Set<string>();
  const out: MatrixScaleItem[] = [];
  for (const r of rows) {
    const name = (r.canonical_name ?? r.construct_label_original).trim();
    if (!name) continue;
    const key = `${name.toLowerCase()}|${(r.scale_source ?? "").trim().toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      construct: name,
      source: r.scale_source?.trim() || null,
      nItems: r.n_items,
      alpha: r.alpha,
      cr: r.cr,
      ave: r.ave,
    });
  }
  return out;
}

const FOUND_MATCH = new Set(["exact", "fuzzy", "neighbour_page"]);

function cleanStatementText(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const trimmed = v.normalize("NFKC").replace(/\s+/g, " ").trim();
  return trimmed || null;
}

function statementsOf(fields: MatrixStatementFieldInput[]): MatrixStatements {
  const pick = (prefix: string) =>
    fields
      .filter((f) => f.natural_key.startsWith(`${prefix}:`))
      .sort((a, b) => Number(a.natural_key.split(":")[1] ?? 0) - Number(b.natural_key.split(":")[1] ?? 0))
      .map((f) => cleanStatementText(f.value))
      .filter((x): x is string => x !== null);
  return {
    theoretical: pick("theoretical_contribution"),
    practical: pick("practical_implication"),
    limitations: pick("limitation"),
    future: pick("future_direction"),
  };
}

export function buildMatrix(
  paperIds: string[],
  theories: TheoryRow[],
  samples: SampleRow[],
  paths: MatrixPath[],
  moderatorWord?: string,
  extra: MatrixExtraData = {},
): Map<string, MatrixRow> {
  const group = <T extends { paper_id: string }>(rows: T[]) => {
    const m = new Map<string, T[]>();
    for (const r of rows) (m.get(r.paper_id) ?? m.set(r.paper_id, []).get(r.paper_id)!).push(r);
    return m;
  };
  const th = group(theories);
  const sa = group(samples);
  const pa = group(paths);
  const me = group(extra.measurements ?? []);
  const sf = group(extra.statementFields ?? []);
  const su = new Map((extra.summaries ?? []).map((s) => [s.paper_id, s]));

  const out = new Map<string, MatrixRow>();
  for (const id of paperIds) {
    const myTheories = th.get(id) ?? [];
    const myPaths = pa.get(id) ?? [];
    const studies = new Map<string, MatrixStudy>();
    for (const s of sa.get(id) ?? []) {
      studies.set(s.study_id, {
        studyId: s.study_id,
        label: s.studies?.study_label ?? "Study",
        position: s.studies?.position ?? 0,
        design: s.studies?.research_design ?? null,
        n: s.n,
        countries: s.country_iso,
        sampleType: s.sample_type,
        timeDesign: s.studies?.time_design ?? null,
        analysisMethods: s.studies?.analysis_method ?? [],
        software: s.studies?.software ?? null,
        cmbStatistical: s.studies?.cmb_statistical ?? [],
        cmbWeakOnly: s.studies?.cmb_weak_only ?? null,
        marketType: s.market_type ?? null,
        industryCode: s.industry_code ?? null,
        lines: [],
      });
    }
    for (const p of myPaths.filter((x) => x.effect_type !== "control")) {
      const s = studies.get(p.study_id) ?? {
        studyId: p.study_id,
        label: p.studies?.study_label ?? "Study",
        position: 99,
        design: p.studies?.research_design ?? null,
        n: null,
        countries: [],
        sampleType: null,
        timeDesign: null,
        analysisMethods: [],
        software: null,
        cmbStatistical: [],
        cmbWeakOnly: null,
        marketType: null,
        industryCode: null,
        lines: [],
      };
      studies.set(p.study_id, s);
      s.lines.push(pathLine(p, moderatorWord));
    }
    const orderedStudies = [...studies.values()].sort((a, b) => a.position - b.position || a.label.localeCompare(b.label));
    const totalN = orderedStudies.reduce((sum, st) => sum + (st.n && st.n > 0 ? st.n : 0), 0);
    const summary = su.get(id);
    const researchQuestion =
      summary?.research_question && summary.question_match && FOUND_MATCH.has(summary.question_match) && summary.question_page_index !== null
        ? summary.research_question.trim()
        : null;
    const keyFindings = (summary?.findings ?? [])
      .filter((f) => FOUND_MATCH.has(f.match) && f.text.trim())
      .map((f) => f.text.trim());

    out.set(id, {
      paperId: id,
      theories: theoryChips(myTheories),
      coreTheories: canonicalTheoryChips(myTheories, false),
      mentionedTheoriesCount: myTheories.filter((t) => t.application_role === "mentioned").length,
      studies: orderedStudies,
      outcome: outcomeOf(myPaths),
      totalN,
      constructs: constructsOf(myPaths),
      scales: scalesOf(me.get(id) ?? []),
      researchQuestion,
      keyFindings,
      statements: statementsOf(sf.get(id) ?? []),
    });
  }
  return out;
}

/** "n = 412 · US, VN" for one study. */
export const sampleSummary = (s: StudyInfo, countryName: (c: string) => string): string =>
  [s.n != null ? `n = ${s.n}` : null, s.countries.map(countryName).join(", ") || null].filter(Boolean).join(" · ");

export interface MatrixStudyRow {
  key: string;
  paper: DiscoveryItem;
  row: MatrixRow;
  study: MatrixStudy | null;
  outcome: Outcome;
}

/** Flatten per-paper rows into per-study rows (papers without studies stay as one conceptual/review row). */
export function flattenMatrixStudies(papers: DiscoveryItem[], matrixRows: Map<string, MatrixRow>, pathsByPaper?: Map<string, MatrixPath[]>): MatrixStudyRow[] {
  const out: MatrixStudyRow[] = [];
  for (const paper of papers) {
    const row = matrixRows.get(paper.id);
    if (!row) continue;
    if (row.studies.length === 0) {
      out.push({ key: paper.id, paper, row, study: null, outcome: row.outcome });
      continue;
    }
    const paperPaths = pathsByPaper?.get(paper.id) ?? [];
    for (const study of row.studies) {
      const studyPaths = paperPaths.filter((p) => p.study_id === study.studyId);
      const outcome =
        studyPaths.length > 0
          ? outcomeOf(studyPaths)
          : {
              supported: study.lines.filter((l) => l.verified && l.effect !== "control" && l.status === "supported").length,
              notSupported: study.lines.filter((l) => l.verified && l.effect !== "control" && l.status === "not_supported").length,
              mixed: study.lines.filter((l) => l.verified && l.effect !== "control" && (l.status === "mixed" || l.status === "partially_supported")).length,
              unchecked: study.lines.filter((l) => !l.verified && l.effect !== "control" && l.status !== "not_hypothesized").length,
            };
      out.push({ key: `${paper.id}:${study.studyId}`, paper, row, study, outcome });
    }
  }
  return out;
}

/** Filter matrix papers by a Variable A <-> Variable B query and return matched test lines per paper. */
export function filterMatrixByRelation(
  papers: DiscoveryItem[],
  allPaths: PathRow[],
  concepts: Concept[],
  relQuery: RelationQuery,
): { papers: DiscoveryItem[]; matchedPathsByPaper: Map<string, PathRow[]> } {
  const matchedPathsByPaper = new Map<string, PathRow[]>();
  if (!hasQuestion(relQuery)) return { papers, matchedPathsByPaper };

  const paperIds = new Set(papers.map((p) => p.id));
  const scopedPaths = allPaths.filter((p) => paperIds.has(p.paper_id));
  const matched = findRows(scopedPaths, concepts, relQuery);
  for (const r of matched) {
    const list = matchedPathsByPaper.get(r.paper_id) ?? [];
    list.push(r);
    matchedPathsByPaper.set(r.paper_id, list);
  }
  return {
    papers: papers.filter((p) => matchedPathsByPaper.has(p.id)),
    matchedPathsByPaper,
  };
}

export type MatrixSortKey = "default" | "year" | "author" | "n" | "supported" | "trust";

export function sortMatrixPapers(
  papers: DiscoveryItem[],
  matrixRows: Map<string, MatrixRow>,
  sortBy: MatrixSortKey,
  dir: "asc" | "desc" = "desc",
): DiscoveryItem[] {
  if (sortBy === "default") return papers;
  const sign = dir === "asc" ? 1 : -1;
  const trustScore = (p: DiscoveryItem) => {
    const total = p.verified + p.attention + p.interpreted;
    return total === 0 ? 0 : p.verified / total;
  };
  const authorKey = (p: DiscoveryItem) =>
    paperLabel({ title: p.title, authors: p.authors, year: p.year, journal: p.journal, citekey: null, apa_citation: null });

  return [...papers].sort((a, b) => {
    let cmp = 0;
    if (sortBy === "year") cmp = (a.year ?? 0) - (b.year ?? 0);
    else if (sortBy === "author") cmp = authorKey(a).localeCompare(authorKey(b));
    else if (sortBy === "n") cmp = (matrixRows.get(a.id)?.totalN ?? 0) - (matrixRows.get(b.id)?.totalN ?? 0);
    else if (sortBy === "supported") cmp = (matrixRows.get(a.id)?.outcome.supported ?? 0) - (matrixRows.get(b.id)?.outcome.supported ?? 0);
    else if (sortBy === "trust") cmp = trustScore(a) - trustScore(b);
    return cmp * sign || authorKey(a).localeCompare(authorKey(b));
  });
}

export type MatrixGroupKey = "none" | "theory" | "design" | "country" | "decade" | "gap";

export function groupMatrixPapers(
  papers: DiscoveryItem[],
  matrixRows: Map<string, MatrixRow>,
  groupBy: MatrixGroupKey,
  labels: {
    unknown: string;
    formatDesign: (d: string) => string;
    formatCountry: (c: string) => string;
    formatGap: (g: string) => string;
  },
): { key: string; label: string; papers: DiscoveryItem[] }[] {
  if (groupBy === "none") return [{ key: "all", label: "", papers }];

  const buckets = new Map<string, { label: string; papers: DiscoveryItem[] }>();
  const add = (key: string, label: string, paper: DiscoveryItem) => {
    const b = buckets.get(key) ?? { label, papers: [] };
    b.papers.push(paper);
    buckets.set(key, b);
  };

  for (const p of papers) {
    const row = matrixRows.get(p.id);
    if (groupBy === "theory") {
      const primary = row?.coreTheories[0]?.name;
      add(primary ?? "unknown", primary ?? labels.unknown, p);
    } else if (groupBy === "design") {
      const primary = p.designs[0];
      add(primary ?? "unknown", primary ? labels.formatDesign(primary) : labels.unknown, p);
    } else if (groupBy === "country") {
      const primary = p.countries[0];
      add(primary ?? "unknown", primary ? labels.formatCountry(primary) : labels.unknown, p);
    } else if (groupBy === "decade") {
      const d = decadeOf(p.year);
      add(d, d === "unknown" ? labels.unknown : d, p);
    } else if (groupBy === "gap") {
      add(p.gapType ?? "unknown", p.gapType ? labels.formatGap(p.gapType) : labels.unknown, p);
    }
  }

  return [...buckets.entries()]
    .sort(([ka, a], [kb, b]) => {
      if ((ka === "unknown") !== (kb === "unknown")) return ka === "unknown" ? 1 : -1;
      if (groupBy === "decade") return kb.localeCompare(ka);
      return b.papers.length - a.papers.length || a.label.localeCompare(b.label);
    })
    .map(([key, v]) => ({ key, label: v.label, papers: v.papers }));
}

export type CrossTabAxis = "theory" | "domain" | "design" | "method" | "country" | "decade" | "gap";

export interface CrossTabCell {
  count: number;
  paperIds: string[];
  supported: number;
  notSupported: number;
  mixed: number;
}

export interface CrossTabResult {
  rows: { key: string; total: number }[];
  cols: { key: string; total: number }[];
  cells: Map<string, CrossTabCell>;
}

export const crossTabKey = (r: string, c: string) => `${r}\u0000${c}`;

function axisValues(paper: DiscoveryItem, row: MatrixRow | undefined, axis: CrossTabAxis, unknownLabel: string): string[] {
  switch (axis) {
    case "theory": {
      const names = row?.coreTheories.map((t) => t.name) ?? [];
      return names.length ? names : [unknownLabel];
    }
    case "domain":
      return paper.domains.length ? paper.domains : [unknownLabel];
    case "design":
      return paper.designs.length ? paper.designs : [unknownLabel];
    case "method":
      return paper.analysisMethods.length ? paper.analysisMethods : [unknownLabel];
    case "country":
      return paper.countries.length ? paper.countries : [unknownLabel];
    case "decade": {
      const d = decadeOf(paper.year);
      return [d === "unknown" ? unknownLabel : d];
    }
    case "gap":
      return [paper.gapType ?? unknownLabel];
  }
}

export function buildCrossTab(
  papers: DiscoveryItem[],
  matrixRows: Map<string, MatrixRow>,
  rowAxis: CrossTabAxis,
  colAxis: CrossTabAxis,
  unknownLabel = "unknown",
): CrossTabResult {
  const rowTotals = new Map<string, number>();
  const colTotals = new Map<string, number>();
  const cells = new Map<string, CrossTabCell>();

  for (const paper of papers) {
    const mRow = matrixRows.get(paper.id);
    const rVals = [...new Set(axisValues(paper, mRow, rowAxis, unknownLabel))];
    const cVals = [...new Set(axisValues(paper, mRow, colAxis, unknownLabel))];

    for (const r of rVals) rowTotals.set(r, (rowTotals.get(r) ?? 0) + 1);
    for (const c of cVals) colTotals.set(c, (colTotals.get(c) ?? 0) + 1);

    const o = mRow?.outcome ?? { supported: 0, notSupported: 0, mixed: 0, unchecked: 0 };
    for (const r of rVals) {
      for (const c of cVals) {
        const k = crossTabKey(r, c);
        const cell = cells.get(k) ?? { count: 0, paperIds: [], supported: 0, notSupported: 0, mixed: 0 };
        cell.count += 1;
        cell.paperIds.push(paper.id);
        cell.supported += o.supported;
        cell.notSupported += o.notSupported;
        cell.mixed += o.mixed;
        cells.set(k, cell);
      }
    }
  }

  const sortAxis = (entries: [string, number][], axis: CrossTabAxis) =>
    entries
      .sort(([ka, va], [kb, vb]) => {
        if ((ka === unknownLabel) !== (kb === unknownLabel)) return ka === unknownLabel ? 1 : -1;
        if (axis === "decade") return kb.localeCompare(ka);
        return vb - va || ka.localeCompare(kb);
      })
      .map(([key, total]) => ({ key, total }));

  return {
    rows: sortAxis([...rowTotals.entries()], rowAxis),
    cols: sortAxis([...colTotals.entries()], colAxis),
    cells,
  };
}
