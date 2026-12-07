/**
 * The evidence map (step P5.4): which pairs of canonical concepts the repository has tests for, how many, and how they came out.
 * Rows are the concepts used as an independent variable, columns the ones used as a dependent variable; a cell is a pair with at least one
 * direct test. Only tests whose two ends map to a canonical concept can be placed (about half of all, see docs/concept-mapping-p3.md).
 * Pure, no I/O.
 */
import { conceptViSubtitle, type ConceptConditionRow, type ConceptDetail } from "./concepts";
import {
  buildCorrelationForest,
  buildExperimentalEffects,
  fisherZInterval,
  type CohensDResult,
  type CorrelationForest,
  type CorrelationForestInput,
} from "./forest";
import {
  estimateGroup,
  isVerified,
  normalise,
  paperLabel,
  signGroup,
  statusGroup,
  type Concept,
  type EstimateGroup,
  type PathRow,
} from "./relations";

export interface MapCell {
  iv: string;
  dv: string;
  /** Every direct test of the pair, counted or not. */
  tests: number;
  papers: number;
  /** Of the counted ones (✓ or ★) that put a hypothesis to the test: how they came out. */
  supported: number;
  notSupported: number;
  mixed: number;
  /** Counted tests that did not state a hypothesis, and tests not yet checked (⚠ or ◇). */
  noHypothesis: number;
  unchecked: number;
}

export interface EvidenceMap {
  rows: Concept[];
  cols: Concept[];
  cells: Map<string, MapCell>;
  /** Tests placed on the map, and tests left off because an end has no canonical concept. */
  placed: number;
  notPlaced: number;
  /** Cells with at least one test, out of rows × columns. */
  filled: number;
}

export const cellKey = (iv: string, dv: string) => `${iv}\u0000${dv}`;

type MapRow = Pick<PathRow, "paper_id" | "iv_construct_id" | "dv_construct_id" | "effect_type" | "status" | "badge">;

export function buildEvidenceMap(paths: MapRow[], concepts: Concept[]): EvidenceMap {
  const byId = new Map(concepts.map((c) => [c.id, c]));
  const cells = new Map<string, MapCell & { paperSet: Set<string> }>();
  let placed = 0;
  let notPlaced = 0;
  for (const p of paths) {
    if (p.effect_type !== "direct") continue;
    if (!p.iv_construct_id || !p.dv_construct_id || !byId.has(p.iv_construct_id) || !byId.has(p.dv_construct_id)) {
      notPlaced++;
      continue;
    }
    placed++;
    const key = cellKey(p.iv_construct_id, p.dv_construct_id);
    const cell = cells.get(key) ?? { iv: p.iv_construct_id, dv: p.dv_construct_id, tests: 0, papers: 0, supported: 0, notSupported: 0, mixed: 0, noHypothesis: 0, unchecked: 0, paperSet: new Set<string>() };
    cell.tests++;
    cell.paperSet.add(p.paper_id);
    if (!isVerified(p as PathRow)) cell.unchecked++;
    else {
      const g = statusGroup(p as PathRow);
      if (g === "supported") cell.supported++;
      else if (g === "not_supported") cell.notSupported++;
      else if (g === "mixed") cell.mixed++;
      else cell.noHypothesis++;
    }
    cells.set(key, cell);
  }
  const final = new Map<string, MapCell>();
  for (const [k, c] of cells) {
    const { paperSet, ...rest } = c;
    final.set(k, { ...rest, papers: paperSet.size });
  }
  const count = (side: "iv" | "dv") => {
    const n = new Map<string, number>();
    for (const c of final.values()) n.set(c[side], (n.get(c[side]) ?? 0) + c.tests);
    return [...n.entries()].sort((a, b) => b[1] - a[1] || byId.get(a[0])!.canonical_name.localeCompare(byId.get(b[0])!.canonical_name)).map(([id]) => byId.get(id)!);
  };
  const rows = count("iv");
  const cols = count("dv");
  return { rows, cols, cells: final, placed, notPlaced, filled: final.size };
}

/** Share of hypothesis tests that came out supported among the ones that came out supported or not (mixed counts half); null when none. */
export function supportShare(c: MapCell): number | null {
  const decided = c.supported + c.notSupported + c.mixed;
  return decided === 0 ? null : (c.supported + c.mixed / 2) / decided;
}

// ── Evidence Map & Nomological Gap Studio (Giai đoạn 3f, bước E.1) ──────────

export type MapEvidenceLayer = "direct" | "mediated" | "moderated" | "all" | "correlation";

export interface MapFilterOptions {
  ivDomains?: string[];
  dvDomains?: string[];
  layer?: MapEvidenceLayer;
  rollupChildren?: boolean;
  includeEmptyConcepts?: boolean;
  includeWarn?: boolean;
  search?: string;
}

export interface StudioCorrelationInput {
  id: string;
  paper_id: string;
  study_id: string;
  source_table: string;
  correlation_type: string;
  n: number | null;
  variables: { name: string; construct_id?: string | null }[];
  cells: { i: number; j: number; r: number }[];
  printed_page: string | null;
  pdf_page_index: number | null;
  paperLabel?: string;
  citekey?: string | null;
  studyLabel?: string;
}

export interface PaperGapRecord {
  paperId: string;
  citation: string;
  year: number | null;
  gapType: string | null;
  problematizationHint: string | null;
  futureDirections: string[];
  limitations: string[];
  constructIds: string[];
}

export interface StudioCell {
  iv: string;
  dv: string;
  isSelfPair: boolean;
  tests: number;
  directTests: number;
  mediatedTests: number;
  moderatedTests: number;
  correlationCount: number;
  papers: number;
  supported: number;
  notSupported: number;
  mixed: number;
  noHypothesis: number;
  unchecked: number;
  positive: number;
  negative: number;
  nonSignificant: number;
  supportShare: number | null;
  dominantSign: "positive" | "negative" | "mixed" | "none" | null;
  hasMediation: boolean;
  hasModeration: boolean;
  hasCorrelation: boolean;
}

export interface StudioConceptAxis {
  id: string;
  canonical_name: string;
  viSubtitle: string | null;
  domain: string;
  parent_construct_id: string | null;
  totalTests: number;
  totalCorrelations: number;
}

export type MapGapKind = "co_measured_no_path" | "contested_results" | "missing_mechanism";

export interface MapGapItem {
  kind: MapGapKind;
  ivId: string;
  ivName: string;
  dvId: string;
  dvName: string;
  papers: number;
  directTests: number;
  correlationCount: number;
  supported: number;
  notSupported: number;
  positive: number;
  negative: number;
  rationale: string;
}

export interface StudioSummary {
  filled: number;
  possiblePairs: number;
  placed: number;
  notPlaced: number;
  totalDirect: number;
  totalMediated: number;
  totalModerated: number;
  totalCorrelations: number;
  contestedCount: number;
}

export interface EvidenceStudio {
  rows: StudioConceptAxis[];
  cols: StudioConceptAxis[];
  cells: Map<string, StudioCell>;
  summary: StudioSummary;
  gaps: MapGapItem[];
  problematizationNotes: PaperGapRecord[];
}

/** Resolves a construct ID to its higher-order parent when `rollupChildren` is enabled. */
export function resolveConstructId(
  id: string | null | undefined,
  byId: Map<string, ConceptDetail>,
  rollupChildren: boolean,
): string | null {
  if (!id) return null;
  const c = byId.get(id);
  if (!c) return null;
  if (rollupChildren && c.parent_construct_id && byId.has(c.parent_construct_id)) {
    return c.parent_construct_id;
  }
  return c.id;
}

function resolveVarConstructId(
  v: { name: string; construct_id?: string | null },
  byId: Map<string, ConceptDetail>,
  aliasIndex: Map<string, string>,
  rollupChildren: boolean,
): string | null {
  if (v.construct_id) return resolveConstructId(v.construct_id, byId, rollupChildren);
  const mapped = aliasIndex.get(normalise(v.name));
  return mapped ? resolveConstructId(mapped, byId, rollupChildren) : null;
}

function buildAliasIndex(concepts: ConceptDetail[]): Map<string, string> {
  const index = new Map<string, string>();
  for (const c of concepts) {
    index.set(normalise(c.canonical_name), c.id);
    for (const a of c.aliases) {
      const norm = normalise(a);
      if (norm && !index.has(norm)) index.set(norm, c.id);
    }
  }
  return index;
}

function matchesSearch(c: ConceptDetail, needle: string): boolean {
  if (!needle) return true;
  const vi = conceptViSubtitle(c.id) ?? "";
  const hay = normalise([c.canonical_name, vi, ...c.aliases].join(" "));
  return hay.includes(needle);
}

/**
 * Builds the extended Evidence Map Studio state (E.1) supporting domain filtering,
 * evidence layers (direct / mediated / moderated / all / correlation), higher-order rollup,
 * empty canonical concept visibility, and automatic 3-category gap detection.
 */
export function buildEvidenceStudio(input: {
  concepts: ConceptDetail[];
  paths: PathRow[];
  correlations?: StudioCorrelationInput[];
  paperGaps?: PaperGapRecord[];
  filters?: MapFilterOptions;
}): EvidenceStudio {
  const filters = input.filters ?? {};
  const layer: MapEvidenceLayer = filters.layer ?? "direct";
  const rollup = Boolean(filters.rollupChildren);
  const includeEmpty = Boolean(filters.includeEmptyConcepts);
  const includeWarn = Boolean(filters.includeWarn);
  const ivDomainSet = filters.ivDomains?.length ? new Set(filters.ivDomains) : null;
  const dvDomainSet = filters.dvDomains?.length ? new Set(filters.dvDomains) : null;
  const searchNeedle = normalise(filters.search ?? "");

  const byId = new Map(input.concepts.map((c) => [c.id, c]));
  const aliasIndex = buildAliasIndex(input.concepts);

  type Bucket = {
    iv: string;
    dv: string;
    directTests: number;
    mediatedTests: number;
    moderatedTests: number;
    correlationCount: number;
    paperSet: Set<string>;
    supported: number;
    notSupported: number;
    mixed: number;
    noHypothesis: number;
    unchecked: number;
    positive: number;
    negative: number;
    nonSignificant: number;
  };

  const buckets = new Map<string, Bucket>();
  const getBucket = (iv: string, dv: string): Bucket => {
    const k = cellKey(iv, dv);
    let b = buckets.get(k);
    if (!b) {
      b = {
        iv,
        dv,
        directTests: 0,
        mediatedTests: 0,
        moderatedTests: 0,
        correlationCount: 0,
        paperSet: new Set(),
        supported: 0,
        notSupported: 0,
        mixed: 0,
        noHypothesis: 0,
        unchecked: 0,
        positive: 0,
        negative: 0,
        nonSignificant: 0,
      };
      buckets.set(k, b);
    }
    return b;
  };

  let placed = 0;
  let notPlaced = 0;
  let totalDirect = 0;
  let totalMediated = 0;
  let totalModerated = 0;
  let totalCorrelations = 0;

  for (const p of input.paths) {
    if (p.effect_type === "control" || p.effect_type === "total") continue;
    const ivId = resolveConstructId(p.iv_construct_id, byId, rollup);
    const dvId = resolveConstructId(p.dv_construct_id, byId, rollup);
    if (!ivId || !dvId) {
      notPlaced++;
      continue;
    }

    const isDirect = p.effect_type === "direct";
    const isMediated = p.effect_type === "indirect" || (p.mediator_ids ?? []).length > 0;
    const isModerated = p.effect_type === "interaction" || (p.moderator_ids ?? []).length > 0;

    if (isDirect) totalDirect++;
    if (isMediated) totalMediated++;
    if (isModerated) totalModerated++;

    const includeInLayer =
      layer === "all" ||
      (layer === "direct" && isDirect) ||
      (layer === "mediated" && isMediated) ||
      (layer === "moderated" && isModerated);

    const b = getBucket(ivId, dvId);
    if (isDirect) b.directTests++;
    if (isMediated) b.mediatedTests++;
    if (isModerated) b.moderatedTests++;

    if (!includeInLayer) continue;

    placed++;
    b.paperSet.add(p.paper_id);
    const verified = isVerified(p);
    if (!verified) b.unchecked++;

    if (includeWarn || verified) {
      const st = statusGroup(p);
      if (st === "supported") b.supported++;
      else if (st === "not_supported") b.notSupported++;
      else if (st === "mixed") b.mixed++;
      else b.noHypothesis++;

      const sg = signGroup(p);
      if (sg === "positive") b.positive++;
      else if (sg === "negative") b.negative++;
      else if (sg === "none") b.nonSignificant++;
    }
  }

  for (const mx of input.correlations ?? []) {
    const resolvedVars = mx.variables.map((v) => resolveVarConstructId(v, byId, aliasIndex, rollup));
    for (const cell of mx.cells) {
      const a = resolvedVars[cell.i];
      const b = resolvedVars[cell.j];
      if (!a || !b || a === b) continue;
      totalCorrelations++;
      // Correlations are symmetric; record on both (a, b) and (b, a) for easy pair lookup & heatmap symmetry.
      for (const [ivId, dvId] of [
        [a, b],
        [b, a],
      ] as const) {
        const bucket = getBucket(ivId, dvId);
        bucket.correlationCount++;
        if (layer === "correlation" || layer === "all") {
          bucket.paperSet.add(mx.paper_id);
        }
      }
    }
  }

  const allCells = new Map<string, StudioCell>();
  for (const [k, b] of buckets) {
    const tests =
      layer === "direct"
        ? b.directTests
        : layer === "mediated"
          ? b.mediatedTests
          : layer === "moderated"
            ? b.moderatedTests
            : layer === "correlation"
              ? b.correlationCount
              : b.directTests + b.mediatedTests + b.moderatedTests;

    const decided = b.supported + b.notSupported + b.mixed;
    const share = decided === 0 ? null : (b.supported + b.mixed / 2) / decided;
    let dominantSign: StudioCell["dominantSign"] = null;
    if (b.positive > 0 && b.negative > 0) dominantSign = "mixed";
    else if (b.positive > 0) dominantSign = "positive";
    else if (b.negative > 0) dominantSign = "negative";
    else if (b.nonSignificant > 0) dominantSign = "none";

    allCells.set(k, {
      iv: b.iv,
      dv: b.dv,
      isSelfPair: b.iv === b.dv,
      tests,
      directTests: b.directTests,
      mediatedTests: b.mediatedTests,
      moderatedTests: b.moderatedTests,
      correlationCount: b.correlationCount,
      papers: b.paperSet.size,
      supported: b.supported,
      notSupported: b.notSupported,
      mixed: b.mixed,
      noHypothesis: b.noHypothesis,
      unchecked: b.unchecked,
      positive: b.positive,
      negative: b.negative,
      nonSignificant: b.nonSignificant,
      supportShare: share,
      dominantSign,
      hasMediation: b.mediatedTests > 0,
      hasModeration: b.moderatedTests > 0,
      hasCorrelation: b.correlationCount > 0,
    });
  }

  const rowCounts = new Map<string, { tests: number; corrs: number }>();
  const colCounts = new Map<string, { tests: number; corrs: number }>();
  for (const c of allCells.values()) {
    if (c.tests === 0) continue;
    const rc = rowCounts.get(c.iv) ?? { tests: 0, corrs: 0 };
    rc.tests += c.tests;
    rc.corrs += c.correlationCount;
    rowCounts.set(c.iv, rc);

    const cc = colCounts.get(c.dv) ?? { tests: 0, corrs: 0 };
    cc.tests += c.tests;
    cc.corrs += c.correlationCount;
    colCounts.set(c.dv, cc);
  }

  const candidateConcepts = input.concepts.filter((c) => {
    if (rollup && c.parent_construct_id && byId.has(c.parent_construct_id)) return false;
    return true;
  });

  const buildAxis = (
    counts: Map<string, { tests: number; corrs: number }>,
    domainSet: Set<string> | null,
  ): StudioConceptAxis[] => {
    return candidateConcepts
      .filter((c) => {
        if (domainSet && !domainSet.has(c.domain ?? "unknown")) return false;
        if (searchNeedle && !matchesSearch(c, searchNeedle)) return false;
        const cnt = counts.get(c.id);
        return includeEmpty || (cnt && cnt.tests > 0);
      })
      .map((c) => {
        const cnt = counts.get(c.id) ?? { tests: 0, corrs: 0 };
        return {
          id: c.id,
          canonical_name: c.canonical_name,
          viSubtitle: conceptViSubtitle(c.id),
          domain: c.domain ?? "unknown",
          parent_construct_id: c.parent_construct_id ?? null,
          totalTests: cnt.tests,
          totalCorrelations: cnt.corrs,
        };
      })
      .sort((a, b) => b.totalTests - a.totalTests || a.canonical_name.localeCompare(b.canonical_name));
  };

  const rows = buildAxis(rowCounts, ivDomainSet);
  const cols = buildAxis(colCounts, dvDomainSet);
  const rowIds = new Set(rows.map((r) => r.id));
  const colIds = new Set(cols.map((c) => c.id));

  const visibleCells = new Map<string, StudioCell>();
  let filled = 0;
  let contestedCount = 0;
  let selfPairs = 0;

  for (const r of rows) {
    for (const col of cols) {
      if (r.id === col.id) selfPairs++;
      const k = cellKey(r.id, col.id);
      const cell = allCells.get(k);
      if (cell && cell.tests > 0) {
        visibleCells.set(k, cell);
        filled++;
        if ((cell.supported > 0 && cell.notSupported > 0) || (cell.positive > 0 && cell.negative > 0)) {
          contestedCount++;
        }
      }
    }
  }

  const possiblePairs = Math.max(0, rows.length * cols.length - selfPairs);
  const gaps = detectMapGaps(allCells, byId, rowIds, colIds);
  const visibleIds = new Set([...rowIds, ...colIds]);
  const problematizationNotes = (input.paperGaps ?? []).filter(
    (pg) =>
      (pg.problematizationHint || pg.futureDirections.length > 0 || pg.gapType) &&
      (pg.constructIds.length === 0 || pg.constructIds.some((id) => visibleIds.has(id))),
  );

  return {
    rows,
    cols,
    cells: visibleCells,
    summary: {
      filled,
      possiblePairs,
      placed,
      notPlaced,
      totalDirect,
      totalMediated,
      totalModerated,
      totalCorrelations,
      contestedCount,
    },
    gaps,
    problematizationNotes,
  };
}

/**
 * Automatically identifies 3 high-value gap classes across the visible concept axes:
 * 1) Co-measured / correlated in matrices without any tested directional path,
 * 2) Contested pairs (both supported & not-supported, or opposing signs),
 * 3) Direct-only pairs with >= 2 tests but zero mediated/moderated tests.
 */
export function detectMapGaps(
  allCells: Map<string, StudioCell>,
  byId: Map<string, ConceptDetail>,
  rowIds?: Set<string>,
  colIds?: Set<string>,
): MapGapItem[] {
  const gaps: MapGapItem[] = [];
  const seenSymmetric = new Set<string>();

  for (const c of allCells.values()) {
    if (c.isSelfPair) continue;
    if (rowIds && !rowIds.has(c.iv) && !colIds?.has(c.iv)) continue;
    const ivName = byId.get(c.iv)?.canonical_name ?? c.iv;
    const dvName = byId.get(c.dv)?.canonical_name ?? c.dv;

    if (c.correlationCount > 0 && c.directTests === 0) {
      const reverse = allCells.get(cellKey(c.dv, c.iv));
      if (!reverse || reverse.directTests === 0) {
        const pairKey = [c.iv, c.dv].sort().join("\u0000");
        if (!seenSymmetric.has(pairKey)) {
          seenSymmetric.add(pairKey);
          gaps.push({
            kind: "co_measured_no_path",
            ivId: c.iv,
            ivName,
            dvId: c.dv,
            dvName,
            papers: c.papers,
            directTests: 0,
            correlationCount: c.correlationCount,
            supported: 0,
            notSupported: 0,
            positive: 0,
            negative: 0,
            rationale: `${c.correlationCount} correlation(s) reported without any tested path between ${ivName} and ${dvName}.`,
          });
        }
      }
    }

    if ((c.supported > 0 && c.notSupported > 0) || (c.positive > 0 && c.negative > 0)) {
      gaps.push({
        kind: "contested_results",
        ivId: c.iv,
        ivName,
        dvId: c.dv,
        dvName,
        papers: c.papers,
        directTests: c.directTests,
        correlationCount: c.correlationCount,
        supported: c.supported,
        notSupported: c.notSupported,
        positive: c.positive,
        negative: c.negative,
        rationale: `Mixed findings (${c.supported} ✓ vs ${c.notSupported} ✗): candidate for boundary-condition / moderator testing.`,
      });
    }

    if (c.directTests >= 2 && c.mediatedTests === 0 && c.moderatedTests === 0) {
      gaps.push({
        kind: "missing_mechanism",
        ivId: c.iv,
        ivName,
        dvId: c.dv,
        dvName,
        papers: c.papers,
        directTests: c.directTests,
        correlationCount: c.correlationCount,
        supported: c.supported,
        notSupported: c.notSupported,
        positive: c.positive,
        negative: c.negative,
        rationale: `${c.directTests} direct tests exist without any extracted mediator or moderator.`,
      });
    }
  }

  return gaps.sort((a, b) => b.papers - a.papers || b.directTests + b.correlationCount - (a.directTests + a.correlationCount));
}

// ── Pair Evidence Inspector (Mục 8.7) ────────────────────────────────────────

export interface PairEstimateGroup {
  kind: EstimateGroup;
  rows: PathRow[];
}

export interface ContextBreakdownRow {
  label: string;
  tests: number;
  papers: number;
  supported: number;
  notSupported: number;
}

export interface PairInspection {
  iv: ConceptDetail;
  dv: ConceptDetail;
  directPaths: PathRow[];
  mediatedPaths: PathRow[];
  moderatedPaths: PathRow[];
  byEstimateType: PairEstimateGroup[];
  correlationForest: CorrelationForest;
  experimentalEffects: CohensDResult[];
  contextBreakdown: {
    byDesign: ContextBreakdownRow[];
    byCountry: ContextBreakdownRow[];
    bySampleType: ContextBreakdownRow[];
  };
  summaryStats: {
    papers: number;
    studies: number;
    totalTests: number;
    verifiedTests: number;
    warnTests: number;
    warnShare: number;
    supported: number;
    notSupported: number;
    mixed: number;
    noHypothesis: number;
    positive: number;
    negative: number;
    nonSignificant: number;
  };
}

/**
 * Assembles the full Pair Evidence Inspector (Mục 8.7) for a clicked heatmap cell or network edge:
 * separates r correlation forest (Fisher's z) from beta/b/OR tables with model_covariates,
 * computes descriptive Cohen's d from experimental condition cells, and groups descriptive context.
 */
export function buildPairInspection(input: {
  ivId: string;
  dvId: string;
  concepts: ConceptDetail[];
  paths: PathRow[];
  correlations?: StudioCorrelationInput[];
  conditionCells?: (ConceptConditionRow & { dvConstructId: string | null })[];
  rollupChildren?: boolean;
  includeWarn?: boolean;
}): PairInspection | null {
  const byId = new Map(input.concepts.map((c) => [c.id, c]));
  const iv = byId.get(input.ivId);
  const dv = byId.get(input.dvId);
  if (!iv || !dv) return null;

  const rollup = Boolean(input.rollupChildren);
  const includeWarn = Boolean(input.includeWarn);
  const aliasIndex = buildAliasIndex(input.concepts);

  const matchingPaths = input.paths.filter((p) => {
    if (p.effect_type === "control" || p.effect_type === "total") return false;
    const pIv = resolveConstructId(p.iv_construct_id, byId, rollup);
    const pDv = resolveConstructId(p.dv_construct_id, byId, rollup);
    return pIv === iv.id && pDv === dv.id;
  });

  const directPaths = matchingPaths.filter((p) => p.effect_type === "direct");
  const mediatedPaths = matchingPaths.filter((p) => p.effect_type === "indirect" || (p.mediator_ids ?? []).length > 0);
  const moderatedPaths = matchingPaths.filter((p) => p.effect_type === "interaction" || (p.moderator_ids ?? []).length > 0);

  const byKindMap = new Map<EstimateGroup, PathRow[]>();
  for (const p of directPaths) {
    const kind = estimateGroup(p);
    byKindMap.set(kind, [...(byKindMap.get(kind) ?? []), p]);
  }
  const byEstimateType: PairEstimateGroup[] = [...byKindMap.entries()]
    .map(([kind, rows]) => ({ kind, rows }))
    .sort((a, b) => b.rows.length - a.rows.length);

  // Correlation forest (strictly from correlation_matrices, never mixed with beta)
  const corrInputs: CorrelationForestInput[] = [];
  for (const mx of input.correlations ?? []) {
    const resolved = mx.variables.map((v) => resolveVarConstructId(v, byId, aliasIndex, rollup));
    for (const cell of mx.cells) {
      const a = resolved[cell.i];
      const b = resolved[cell.j];
      if (!a || !b) continue;
      if ((a === iv.id && b === dv.id) || (a === dv.id && b === iv.id)) {
        const who = mx.paperLabel ?? mx.citekey ?? mx.paper_id;
        const label = mx.studyLabel ? `${who}, ${mx.studyLabel}` : who;
        corrInputs.push({
          id: `${mx.id}:${cell.i}:${cell.j}`,
          paperId: mx.paper_id,
          studyId: mx.study_id,
          label,
          citekey: mx.citekey ?? null,
          studyLabel: mx.studyLabel ?? "Study 1",
          r: cell.r,
          n: mx.n,
          correlationType: mx.correlation_type,
          sourceTable: mx.source_table,
          printedPage: mx.printed_page,
          pdfPageIndex: mx.pdf_page_index,
        });
      }
    }
  }
  const correlationForest = buildCorrelationForest(corrInputs);

  // Experimental condition cells matching DV (or rollup children of DV)
  const matchingCondCells = (input.conditionCells ?? [])
    .filter((c) => resolveConstructId(c.dvConstructId, byId, rollup) === dv.id)
    .map((c) => ({
      id: c.id,
      paperId: c.paperId,
      studyId: c.studyId,
      conditionLabel: c.conditionLabel,
      dvLabel: c.dvLabelOriginal,
      mean: c.mean,
      sd: c.sd,
      n: c.n,
      printedPage: c.printedPage,
      pdfPageIndex: c.pdfPageIndex,
    }));
  const experimentalEffects = buildExperimentalEffects(matchingCondCells);

  // Summary statistics
  const paperSet = new Set(matchingPaths.map((p) => p.paper_id));
  const studySet = new Set(matchingPaths.map((p) => p.study_id));
  let verifiedTests = 0;
  let warnTests = 0;
  let supported = 0;
  let notSupported = 0;
  let mixed = 0;
  let noHypothesis = 0;
  let positive = 0;
  let negative = 0;
  let nonSignificant = 0;

  for (const p of matchingPaths) {
    const v = isVerified(p);
    if (v) verifiedTests++;
    else warnTests++;
    if (includeWarn || v) {
      const st = statusGroup(p);
      if (st === "supported") supported++;
      else if (st === "not_supported") notSupported++;
      else if (st === "mixed") mixed++;
      else noHypothesis++;

      const sg = signGroup(p);
      if (sg === "positive") positive++;
      else if (sg === "negative") negative++;
      else if (sg === "none") nonSignificant++;
    }
  }

  const groupContext = (extract: (p: PathRow) => string[]): ContextBreakdownRow[] => {
    const acc = new Map<string, { tests: number; papers: Set<string>; supported: number; notSupported: number }>();
    for (const p of directPaths) {
      const keys = extract(p);
      for (const k of keys) {
        if (!k) continue;
        const entry = acc.get(k) ?? { tests: 0, papers: new Set<string>(), supported: 0, notSupported: 0 };
        entry.tests++;
        entry.papers.add(p.paper_id);
        const st = statusGroup(p);
        if (st === "supported") entry.supported++;
        else if (st === "not_supported") entry.notSupported++;
        acc.set(k, entry);
      }
    }
    return [...acc.entries()]
      .map(([label, e]) => ({ label, tests: e.tests, papers: e.papers.size, supported: e.supported, notSupported: e.notSupported }))
      .sort((a, b) => b.papers - a.papers || b.tests - a.tests);
  };

  const getSamples = (p: PathRow) => {
    const raw = p.studies?.samples;
    return Array.isArray(raw) ? raw : raw ? [raw] : [];
  };

  return {
    iv,
    dv,
    directPaths,
    mediatedPaths,
    moderatedPaths,
    byEstimateType,
    correlationForest,
    experimentalEffects,
    contextBreakdown: {
      byDesign: groupContext((p) => (p.studies?.research_design ? [p.studies.research_design] : [])),
      byCountry: groupContext((p) => getSamples(p).flatMap((s) => s.country_iso ?? [])),
      bySampleType: groupContext((p) => getSamples(p).map((s) => s.sample_type ?? "").filter(Boolean)),
    },
    summaryStats: {
      papers: paperSet.size,
      studies: studySet.size,
      totalTests: matchingPaths.length,
      verifiedTests,
      warnTests,
      warnShare: matchingPaths.length > 0 ? warnTests / matchingPaths.length : 0,
      supported,
      notSupported,
      mixed,
      noHypothesis,
      positive,
      negative,
      nonSignificant,
    },
  };
}

// ── Layered Nomological Network Graph (Giai đoạn 3f, bước E.3) ───────────────

export type NomologicalTier = "antecedent" | "mediator" | "consequent";

export interface NomologicalNode {
  id: string;
  label: string;
  viSubtitle: string | null;
  domain: string;
  tier: NomologicalTier;
  x: number;
  y: number;
  radius: number;
  inTests: number;
  outTests: number;
  isFocus: boolean;
}

export interface NomologicalEdge {
  id: string;
  sourceId: string;
  targetId: string;
  sourceName: string;
  targetName: string;
  tests: number;
  papers: number;
  supportShare: number | null;
  dominantSign: StudioCell["dominantSign"];
  hasMediation: boolean;
  hasModeration: boolean;
  hasCorrelation: boolean;
}

export interface NomologicalGraph {
  nodes: NomologicalNode[];
  edges: NomologicalEdge[];
  width: number;
  height: number;
}

/**
 * Builds a layered academic nomological network (Antecedents -> Mediators -> Consequents)
 * from the visible studio cells, optionally scoped to a 1- or 2-hop ego-network around `focusId`.
 */
export function buildNomologicalGraph(
  studio: EvidenceStudio,
  opts?: { focusId?: string | null; minTests?: number; maxHops?: 1 | 2 },
): NomologicalGraph {
  const minTests = Math.max(1, opts?.minTests ?? 1);
  const focusId = opts?.focusId ?? null;
  const maxHops = opts?.maxHops ?? 1;

  const axisById = new Map<string, StudioConceptAxis>();
  for (const r of studio.rows) axisById.set(r.id, r);
  for (const c of studio.cols) if (!axisById.has(c.id)) axisById.set(c.id, c);

  let candidateCells = [...studio.cells.values()].filter((c) => !c.isSelfPair && c.tests >= minTests);

  if (focusId && axisById.has(focusId)) {
    const keep = new Set<string>([focusId]);
    for (let hop = 0; hop < maxHops; hop++) {
      const frontier = new Set(keep);
      for (const c of candidateCells) {
        if (frontier.has(c.iv) || frontier.has(c.dv)) {
          keep.add(c.iv);
          keep.add(c.dv);
        }
      }
    }
    candidateCells = candidateCells.filter((c) => keep.has(c.iv) && keep.has(c.dv));
  }

  const inCounts = new Map<string, number>();
  const outCounts = new Map<string, number>();
  const activeIds = new Set<string>();

  for (const c of candidateCells) {
    activeIds.add(c.iv);
    activeIds.add(c.dv);
    outCounts.set(c.iv, (outCounts.get(c.iv) ?? 0) + c.tests);
    inCounts.set(c.dv, (inCounts.get(c.dv) ?? 0) + c.tests);
  }

  const byTier: Record<NomologicalTier, string[]> = {
    antecedent: [],
    mediator: [],
    consequent: [],
  };

  for (const id of activeIds) {
    const inp = inCounts.get(id) ?? 0;
    const out = outCounts.get(id) ?? 0;
    const total = inp + out;
    let tier: NomologicalTier = "mediator";
    if (inp === 0 || (total > 0 && out / total >= 0.7)) tier = "antecedent";
    else if (out === 0 || (total > 0 && inp / total >= 0.7)) tier = "consequent";
    byTier[tier].push(id);
  }

  for (const tier of ["antecedent", "mediator", "consequent"] as const) {
    byTier[tier].sort((a, b) => {
      const ta = (inCounts.get(a) ?? 0) + (outCounts.get(a) ?? 0);
      const tb = (inCounts.get(b) ?? 0) + (outCounts.get(b) ?? 0);
      return tb - ta || (axisById.get(a)?.canonical_name ?? a).localeCompare(axisById.get(b)?.canonical_name ?? b);
    });
  }

  const width = 960;
  const maxPerCol = Math.max(1, byTier.antecedent.length, byTier.mediator.length, byTier.consequent.length);
  const rowSpacing = 66;
  const topPad = 56;
  const height = Math.max(340, topPad * 2 + (maxPerCol - 1) * rowSpacing);
  const tierX: Record<NomologicalTier, number> = {
    antecedent: 165,
    mediator: 480,
    consequent: 795,
  };

  const nodes: NomologicalNode[] = [];
  for (const tier of ["antecedent", "mediator", "consequent"] as const) {
    const list = byTier[tier];
    const span = (list.length - 1) * rowSpacing;
    const startY = (height - span) / 2;
    list.forEach((id, idx) => {
      const axis = axisById.get(id);
      const inp = inCounts.get(id) ?? 0;
      const out = outCounts.get(id) ?? 0;
      const total = inp + out;
      nodes.push({
        id,
        label: axis?.canonical_name ?? id,
        viSubtitle: axis?.viSubtitle ?? null,
        domain: axis?.domain ?? "unknown",
        tier,
        x: tierX[tier],
        y: startY + idx * rowSpacing,
        radius: Math.max(11, Math.min(22, 9 + Math.round(Math.sqrt(total) * 2.2))),
        inTests: inp,
        outTests: out,
        isFocus: focusId === id,
      });
    });
  }

  const edges: NomologicalEdge[] = candidateCells.map((c) => ({
    id: `${c.iv}->${c.dv}`,
    sourceId: c.iv,
    targetId: c.dv,
    sourceName: axisById.get(c.iv)?.canonical_name ?? c.iv,
    targetName: axisById.get(c.dv)?.canonical_name ?? c.dv,
    tests: c.tests,
    papers: c.papers,
    supportShare: c.supportShare,
    dominantSign: c.dominantSign,
    hasMediation: c.hasMediation,
    hasModeration: c.hasModeration,
    hasCorrelation: c.hasCorrelation,
  }));

  return { nodes, edges, width, height };
}

// ── CSV Export for metafor / metaSEM (R) & JASP (Giai đoạn 3f, bước E.4) ────

export const METAFOR_CSV_COLUMNS = [
  "iv_id",
  "iv_name",
  "dv_id",
  "dv_name",
  "paper_id",
  "citation",
  "study_id",
  "study_label",
  "n",
  "r",
  "fisher_z",
  "vi_z",
  "ci_low_95",
  "ci_high_95",
  "correlation_type",
  "source_table",
  "printed_page",
  "release_id",
  "disclaimer",
] as const;

const CSV_DISCLAIMER = "AI-extracted data for reference only; verify against the original paper before meta-analysis.";

/**
 * Builds tabular correlation rows ready for R (`metafor` / `metaSEM`) and JASP,
 * optionally filtered to a single canonical concept pair (`ivId`, `dvId`).
 */
export function buildMetaforCsvRows(input: {
  concepts: ConceptDetail[];
  correlations: StudioCorrelationInput[];
  releaseId: string;
  ivId?: string | null;
  dvId?: string | null;
  rollupChildren?: boolean;
}): (string | number | null)[][] {
  const byId = new Map(input.concepts.map((c) => [c.id, c]));
  const aliasIndex = buildAliasIndex(input.concepts);
  const rollup = Boolean(input.rollupChildren);
  const filterIv = input.ivId ? resolveConstructId(input.ivId, byId, rollup) : null;
  const filterDv = input.dvId ? resolveConstructId(input.dvId, byId, rollup) : null;

  const rows: (string | number | null)[][] = [];
  for (const mx of input.correlations) {
    const resolved = mx.variables.map((v) => resolveVarConstructId(v, byId, aliasIndex, rollup));
    for (const cell of mx.cells) {
      const a = resolved[cell.i];
      const b = resolved[cell.j];
      if (!a || !b || a === b) continue;
      if (filterIv && filterDv) {
        if (!((a === filterIv && b === filterDv) || (a === filterDv && b === filterIv))) continue;
      }
      const iv = filterIv && filterDv ? filterIv : a < b ? a : b;
      const dv = filterIv && filterDv ? filterDv : a < b ? b : a;
      const ivName = byId.get(iv)?.canonical_name ?? iv;
      const dvName = byId.get(dv)?.canonical_name ?? dv;
      const fz = mx.n !== null ? fisherZInterval(cell.r, mx.n) : null;
      rows.push([
        iv,
        ivName,
        dv,
        dvName,
        mx.paper_id,
        mx.paperLabel ?? mx.paper_id,
        mx.study_id,
        mx.studyLabel ?? "Study 1",
        mx.n,
        cell.r,
        fz ? Number(fz.z.toFixed(6)) : null,
        fz ? Number(fz.viZ.toFixed(6)) : null,
        fz ? Number(fz.low.toFixed(6)) : null,
        fz ? Number(fz.high.toFixed(6)) : null,
        mx.correlation_type,
        mx.source_table,
        mx.printed_page,
        input.releaseId,
        CSV_DISCLAIMER,
      ]);
    }
  }
  return rows;
}

export { paperLabel };
