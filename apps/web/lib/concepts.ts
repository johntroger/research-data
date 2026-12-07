/**
 * Construct & Measurement Studio data logic (step P3.4 + Giai đoạn 3e C.1):
 * canonical concept summaries, Vietnamese short term subtitles, unmapped variable
 * grouping, Jingle–Jangle boundary warnings, and full Construct Dossier assembly.
 * Pure, no I/O.
 */
import type { ScaleRow } from "./discovery";
import { hasQuestion, isVerified, matchedConcepts, normalise, signGroup, startsWord, statusGroup, type Concept, type PathRow, type RelationQuery } from "./relations";

/**
 * Aliases intentionally retired after P3.5 blind check ("không chắc thì tách");
 * verified to stay in sync with `@research-data/schema` by `concepts.test.ts`.
 */
export const CONCEPT_RETIRED_ALIASES: { construct_id: string; alias: string; reason: string }[] = [
  { construct_id: "customer_gratitude", alias: "Gratitude", reason: "Bài tâm lý học dùng nhãn này cho lòng biết ơn nói chung, không phải của khách hàng với doanh nghiệp (kiểm mù P3.5, 25/10/2026)" },
  { construct_id: "perceived_value", alias: "Value", reason: "Có bài dùng cho chỉ số giá trị tiêu dùng nhiều chiều, rộng hơn định nghĩa (kiểm mù P3.5)" },
  { construct_id: "perceived_brand_transparency", alias: "Perceived Transparency", reason: "Có bài dùng cho thang ad hoc về một chương trình cụ thể, hẹp hơn (kiểm mù P3.5)" },
  { construct_id: "brand_trust", alias: "Consumer Trust", reason: "Có bài dùng cho niềm tin vào website của nhà bán lẻ, không thuần là thương hiệu (kiểm mù P3.5)" },
];

/** Short Vietnamese academic subtitles shown beside canonical English names in VI mode. */
export const CONCEPT_VI_SUBTITLES: Record<string, string> = {
  social_media_marketing_activities: "Hoạt động tiếp thị trên mạng xã hội",
  smma_entertainment: "Tính giải trí (SMMA)",
  smma_interaction: "Tính tương tác (SMMA)",
  smma_trendiness: "Tính xu hướng (SMMA)",
  smma_customization: "Tính cá nhân hóa (SMMA)",
  ewom: "Truyền miệng điện tử",
  influencer_credibility: "Độ tin cậy của người ảnh hưởng",
  influencer_expertise: "Chuyên môn của người ảnh hưởng",
  influencer_trustworthiness: "Sự chân thật của người ảnh hưởng",
  influencer_attractiveness: "Sức hút của người ảnh hưởng",
  parasocial_interaction: "Tương tác cận xã hội",
  customer_engagement: "Sự gắn kết của khách hàng",
  user_generated_content: "Nội dung do người dùng tạo",
  brand_equity: "Tài sản thương hiệu",
  brand_awareness: "Nhận biết thương hiệu",
  brand_image: "Hình ảnh thương hiệu",
  brand_trust: "Niềm tin thương hiệu",
  brand_love: "Tình yêu thương hiệu",
  brand_authenticity: "Tính chân thực thương hiệu",
  brand_attachment: "Sự gắn bó thương hiệu",
  perceived_csr: "Trách nhiệm xã hội cảm nhận của doanh nghiệp",
  greenwashing_perception: "Nhận thức về tẩy xanh",
  ethical_consumption: "Tiêu dùng có đạo đức",
  privacy_concern: "Mối lo ngại về quyền riêng tư",
  sponsorship_disclosure: "Công bố tài trợ / quảng cáo",
  consumer_skepticism: "Sự hoài nghi của người tiêu dùng",
  purchase_intention: "Ý định mua hàng",
  satisfaction: "Sự hài lòng",
  loyalty: "Lòng trung thành",
  wom_intention: "Ý định truyền miệng",
  willingness_to_pay_premium: "Sẵn sàng trả giá cao hơn",
  perceived_brand_ethicality: "Đạo đức thương hiệu cảm nhận",
  authentic_brand_ethicality: "Đạo đức thương hiệu chân thực",
  perceived_brand_transparency: "Tính minh bạch thương hiệu cảm nhận",
  customer_gratitude: "Lòng biết ơn của khách hàng",
  perceived_quality: "Chất lượng cảm nhận",
  commitment: "Sự cam kết",
  brand_integrity: "Sự chính trực của thương hiệu",
  perceived_ethicality: "Tính đạo đức cảm nhận",
  perceived_value: "Giá trị cảm nhận",
  brand_affect: "Cảm xúc tích cực với thương hiệu",
};

export function conceptViSubtitle(id: string): string | null {
  return CONCEPT_VI_SUBTITLES[id] ?? null;
}

export interface ConceptDetail extends Concept {
  definition: string;
  source: string;
  domain?: string;
  parent_construct_id?: string | null;
}

export interface ConceptRoles {
  iv: number;
  dv: number;
  med: number;
  mod: number;
}

export interface ConceptScaleStats {
  count: number;
  papers: number;
  alphaMin: number | null;
  alphaMax: number | null;
  scaleTypes: string[];
}

export interface RetiredAliasNote {
  alias: string;
  reason: string;
}

export interface ConceptSummary extends ConceptDetail {
  domain: string;
  parent_construct_id: string | null;
  viSubtitle: string | null;
  tests: number;
  verifiedTests: number;
  papers: number;
  roles: ConceptRoles;
  scales: ConceptScaleStats;
  retiredAliases: RetiredAliasNote[];
  /** The variable names the authors used for it in the tests, most used first. */
  usedNames: { label: string; n: number }[];
}

export type ConceptPathInput = Pick<
  PathRow,
  "paper_id" | "iv_construct_id" | "dv_construct_id" | "iv_label_original" | "dv_label_original"
> & {
  effect_type?: PathRow["effect_type"];
  badge?: string;
  mediator_ids?: string[];
  moderator_ids?: string[];
  mediator_labels?: string[];
  moderator_labels?: string[];
};

export type ConceptScaleInput = Pick<ScaleRow, "paperId" | "constructOriginal" | "alpha" | "scaleType" | "nItems"> & {
  canonicalConstructId?: string | null;
  canonicalName?: string | null;
};

const emptyRoles = (): ConceptRoles => ({ iv: 0, dv: 0, med: 0, mod: 0 });

const retiredByConstruct = (): Map<string, RetiredAliasNote[]> => {
  const map = new Map<string, RetiredAliasNote[]>();
  for (const r of CONCEPT_RETIRED_ALIASES) {
    map.set(r.construct_id, [...(map.get(r.construct_id) ?? []), { alias: r.alias, reason: r.reason }]);
  }
  return map;
};

const rowIsVerified = (r: { badge?: string }): boolean => r.badge === "auto_verified" || r.badge === "human_reviewed";

/**
 * Summarises every canonical concept across non-control path tests (IV, DV, mediator, moderator)
 * and measurement scales, preserving exact agreement with Relationship Search counts.
 */
export function summariseConcepts(
  concepts: ConceptDetail[],
  rows: ConceptPathInput[],
  scales: ConceptScaleInput[] = [],
): ConceptSummary[] {
  const byConcept = new Map<
    string,
    {
      tests: number;
      verifiedTests: number;
      papers: Set<string>;
      names: Map<string, number>;
      roles: ConceptRoles;
    }
  >();

  const ensure = (id: string) => {
    let entry = byConcept.get(id);
    if (!entry) {
      entry = { tests: 0, verifiedTests: 0, papers: new Set<string>(), names: new Map<string, number>(), roles: emptyRoles() };
      byConcept.set(id, entry);
    }
    return entry;
  };

  for (const r of rows) {
    if (r.effect_type === "control") continue;
    const verified = rowIsVerified(r);
    const seenInRow = new Set<string>();

    const record = (id: string | null | undefined, role: keyof ConceptRoles, label?: string) => {
      if (!id) return;
      const entry = ensure(id);
      entry.roles[role]++;
      entry.papers.add(r.paper_id);
      if (!seenInRow.has(id)) {
        seenInRow.add(id);
        entry.tests++;
        if (verified) entry.verifiedTests++;
      }
      if (label) {
        const key = label.trim().toLowerCase();
        if (key) entry.names.set(key, (entry.names.get(key) ?? 0) + 1);
      }
    };

    record(r.iv_construct_id, "iv", r.iv_label_original);
    record(r.dv_construct_id, "dv", r.dv_label_original);
    for (const id of r.mediator_ids ?? []) record(id, "med");
    for (const id of r.moderator_ids ?? []) record(id, "mod");
  }

  const byId = new Map(concepts.map((c) => [c.id, c]));
  const idByName = new Map(concepts.map((c) => [normalise(c.canonical_name), c.id]));
  const scalesByConcept = new Map<string, { count: number; papers: Set<string>; alphas: number[]; types: Set<string> }>();

  for (const sc of scales) {
    const cid = sc.canonicalConstructId ?? (sc.canonicalName ? idByName.get(normalise(sc.canonicalName)) : undefined);
    if (!cid || !byId.has(cid)) continue;
    const entry = scalesByConcept.get(cid) ?? { count: 0, papers: new Set<string>(), alphas: [], types: new Set<string>() };
    entry.count++;
    entry.papers.add(sc.paperId);
    if (typeof sc.alpha === "number" && Number.isFinite(sc.alpha)) entry.alphas.push(sc.alpha);
    if (sc.scaleType) entry.types.add(sc.scaleType);
    scalesByConcept.set(cid, entry);
  }

  const retired = retiredByConstruct();

  return concepts
    .map((c) => {
      const e = byConcept.get(c.id);
      const s = scalesByConcept.get(c.id);
      const scalePapers = s ? s.papers : new Set<string>();
      const allPapers = new Set([...(e?.papers ?? []), ...scalePapers]);
      return {
        ...c,
        domain: c.domain ?? "unknown",
        parent_construct_id: c.parent_construct_id ?? null,
        viSubtitle: conceptViSubtitle(c.id),
        tests: e?.tests ?? 0,
        verifiedTests: e?.verifiedTests ?? 0,
        papers: e?.papers.size ?? 0,
        roles: e?.roles ?? emptyRoles(),
        scales: {
          count: s?.count ?? 0,
          papers: allPapers.size > 0 && s ? s.papers.size : 0,
          alphaMin: s && s.alphas.length ? Math.min(...s.alphas) : null,
          alphaMax: s && s.alphas.length ? Math.max(...s.alphas) : null,
          scaleTypes: s ? [...s.types].sort() : [],
        },
        retiredAliases: retired.get(c.id) ?? [],
        usedNames: [...(e?.names ?? [])]
          .map(([label, n]) => ({ label, n }))
          .sort((a, b) => b.n - a.n || a.label.localeCompare(b.label)),
      };
    })
    .sort((a, b) => b.tests - a.tests || b.scales.count - a.scales.count || a.canonical_name.localeCompare(b.canonical_name));
}

export interface UnmappedVariableSummary {
  key: string;
  displayLabel: string;
  variants: string[];
  tests: number;
  verifiedTests: number;
  scaleCount: number;
  papers: number;
  roles: ConceptRoles;
  relatedConcepts: { id: string; canonical_name: string }[];
}

const STOP_TOKENS = new Set(["brand", "consumer", "customer", "perceived", "online", "social", "media", "marketing", "level", "score", "index", "total"]);

function meaningfulTokens(norm: string): string[] {
  return norm.split(" ").filter((t) => t.length >= 4 && !STOP_TOKENS.has(t));
}

function findRelatedConcepts(normLabel: string, concepts: ConceptDetail[]): { id: string; canonical_name: string }[] {
  const labelTokens = meaningfulTokens(normLabel);
  if (labelTokens.length === 0) return [];
  const matches: { id: string; canonical_name: string; score: number }[] = [];
  for (const c of concepts) {
    const names = [c.canonical_name, ...c.aliases].map(normalise);
    let score = 0;
    for (const n of names) {
      if (n.includes(normLabel) || normLabel.includes(n)) score = Math.max(score, 3);
      const cTokens = meaningfulTokens(n);
      const overlap = labelTokens.filter((t) => cTokens.includes(t)).length;
      if (overlap > 0) score = Math.max(score, overlap);
    }
    if (score > 0) matches.push({ id: c.id, canonical_name: c.canonical_name, score });
  }
  return matches
    .sort((a, b) => b.score - a.score || a.canonical_name.localeCompare(b.canonical_name))
    .slice(0, 3)
    .map(({ id, canonical_name }) => ({ id, canonical_name }));
}

/**
 * Groups all author variable labels in paths and measurements that are NOT mapped to a canonical construct,
 * revealing the "unmapped iceberg" (specialised sub-constructs, domain variants, etc.).
 */
export function summariseUnmappedVariables(
  concepts: ConceptDetail[],
  rows: ConceptPathInput[],
  scales: ConceptScaleInput[] = [],
): UnmappedVariableSummary[] {
  const byKey = new Map<
    string,
    {
      variants: Map<string, number>;
      tests: number;
      verifiedTests: number;
      scaleCount: number;
      papers: Set<string>;
      roles: ConceptRoles;
    }
  >();

  const ensure = (raw: string) => {
    const key = normalise(raw);
    if (!key) return null;
    let entry = byKey.get(key);
    if (!entry) {
      entry = { variants: new Map(), tests: 0, verifiedTests: 0, scaleCount: 0, papers: new Set(), roles: emptyRoles() };
      byKey.set(key, entry);
    }
    const trimmed = raw.trim();
    if (trimmed) entry.variants.set(trimmed, (entry.variants.get(trimmed) ?? 0) + 1);
    return entry;
  };

  for (const r of rows) {
    if (r.effect_type === "control") continue;
    const verified = rowIsVerified(r);
    const seenInRow = new Set<string>();

    const note = (raw: string, role: keyof ConceptRoles) => {
      const entry = ensure(raw);
      if (!entry) return;
      const key = normalise(raw);
      entry.roles[role]++;
      entry.papers.add(r.paper_id);
      if (!seenInRow.has(key)) {
        seenInRow.add(key);
        entry.tests++;
        if (verified) entry.verifiedTests++;
      }
    };

    if (!r.iv_construct_id) note(r.iv_label_original, "iv");
    if (!r.dv_construct_id) note(r.dv_label_original, "dv");
    if ((r.mediator_ids ?? []).length === 0) {
      for (const m of r.mediator_labels ?? []) note(m, "med");
    }
    if ((r.moderator_ids ?? []).length === 0) {
      for (const m of r.moderator_labels ?? []) note(m, "mod");
    }
  }

  for (const sc of scales) {
    if (sc.canonicalConstructId || sc.canonicalName) continue;
    const entry = ensure(sc.constructOriginal);
    if (!entry) continue;
    entry.scaleCount++;
    entry.papers.add(sc.paperId);
  }

  return [...byKey.entries()]
    .map(([key, e]) => {
      const variants = [...e.variants.entries()]
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .map(([v]) => v);
      return {
        key,
        displayLabel: variants[0] ?? key,
        variants,
        tests: e.tests,
        verifiedTests: e.verifiedTests,
        scaleCount: e.scaleCount,
        papers: e.papers.size,
        roles: e.roles,
        relatedConcepts: findRelatedConcepts(key, concepts),
      };
    })
    .sort((a, b) => b.papers - a.papers || b.tests + b.scaleCount - (a.tests + a.scaleCount) || a.displayLabel.localeCompare(b.displayLabel));
}

export interface RelationBranch {
  targetId: string | null;
  targetLabel: string;
  isCanonical: boolean;
  tests: number;
  verifiedTests: number;
  papers: number;
  supported: number;
  notSupported: number;
  mixed: number;
  noHypothesis: number;
  positive: number;
  negative: number;
  nonSignificant: number;
  rows: PathRow[];
}

export interface ConceptTheoryUsage {
  name: string;
  papers: number;
  roles: Record<string, number>;
}

export interface ConceptCorrelationRow {
  matrixId: string;
  paperId: string;
  studyId: string;
  sourceTable: string;
  n: number | null;
  variableName: string;
  mean: number | null;
  sd: number | null;
  alpha: number | null;
  cr: number | null;
  ave: number | null;
  printedPage: string | null;
  pdfPageIndex: number | null;
  correlations: { withVariable: string; withConstructId: string | null; r: number }[];
}

export interface ConceptConditionRow {
  id: string;
  paperId: string;
  studyId: string;
  naturalKey: string;
  conditionLabel: string;
  dvLabelOriginal: string;
  mean: number | null;
  sd: number | null;
  se: number | null;
  n: number | null;
  testStatType: string | null;
  testStatValue: number | null;
  pValue: number | null;
  pReportedAs: string | null;
  effectSizeReported: number | null;
  effectSizeType: string | null;
  badge: string;
  printedPage: string | null;
  pdfPageIndex: number | null;
}

export interface ConceptDossier {
  concept: ConceptDetail;
  viSubtitle: string | null;
  parent: ConceptDetail | null;
  children: ConceptDetail[];
  includeChildren: boolean;
  retiredAliases: RetiredAliasNote[];
  siblingUnmapped: UnmappedVariableSummary[];
  measurementWarnings: string[];
  antecedents: RelationBranch[];
  mediatorsAndModerators: PathRow[];
  consequents: RelationBranch[];
  theories: ConceptTheoryUsage[];
  scales: ScaleRow[];
  correlations: ConceptCorrelationRow[];
  conditionCells: ConceptConditionRow[];
}

export interface DossierCorrelationInput {
  id: string;
  paper_id: string;
  study_id: string;
  source_table: string;
  n: number | null;
  variables: { name: string; construct_id?: string | null }[];
  descriptives: { variable_index: number; mean: number | null; sd: number | null; alpha: number | null; cr: number | null; ave: number | null }[];
  cells: { i: number; j: number; r: number }[];
  printed_page: string | null;
  pdf_page_index: number | null;
}

export interface DossierTheoryInput {
  paper_id: string;
  theory_name: string;
  application_role: string;
}

function buildBranches(
  rows: PathRow[],
  side: "iv" | "dv",
  conceptsById: Map<string, ConceptDetail>,
  includeWarn: boolean,
): RelationBranch[] {
  const groups = new Map<
    string,
    {
      targetId: string | null;
      targetLabel: string;
      isCanonical: boolean;
      rows: PathRow[];
      papers: Set<string>;
      verifiedTests: number;
      supported: number;
      notSupported: number;
      mixed: number;
      noHypothesis: number;
      positive: number;
      negative: number;
      nonSignificant: number;
    }
  >();

  for (const r of rows) {
    const cid = side === "iv" ? r.iv_construct_id : r.dv_construct_id;
    const rawLabel = side === "iv" ? r.iv_label_original : r.dv_label_original;
    const canonical = cid ? conceptsById.get(cid) : undefined;
    const key = canonical ? `c:${canonical.id}` : `u:${normalise(rawLabel)}`;
    const entry = groups.get(key) ?? {
      targetId: canonical?.id ?? null,
      targetLabel: canonical?.canonical_name ?? rawLabel.trim(),
      isCanonical: Boolean(canonical),
      rows: [],
      papers: new Set<string>(),
      verifiedTests: 0,
      supported: 0,
      notSupported: 0,
      mixed: 0,
      noHypothesis: 0,
      positive: 0,
      negative: 0,
      nonSignificant: 0,
    };
    entry.rows.push(r);
    entry.papers.add(r.paper_id);
    const verified = isVerified(r);
    if (verified) entry.verifiedTests++;
    if (includeWarn || verified) {
      const st = statusGroup(r);
      if (st === "supported") entry.supported++;
      else if (st === "not_supported") entry.notSupported++;
      else if (st === "mixed") entry.mixed++;
      else entry.noHypothesis++;

      const sg = signGroup(r);
      if (sg === "positive") entry.positive++;
      else if (sg === "negative") entry.negative++;
      else if (sg === "none") entry.nonSignificant++;
    }
    groups.set(key, entry);
  }

  return [...groups.values()]
    .map(({ papers, ...rest }) => ({
      ...rest,
      tests: rest.rows.length,
      papers: papers.size,
    }))
    .sort((a, b) => b.papers - a.papers || b.tests - a.tests || a.targetLabel.localeCompare(b.targetLabel));
}

/**
 * Assembles the full Construct Dossier (Mục 8.5) for `/concepts/[id]`, including nomological branches,
 * scale bank with items[], Jingle–Jangle warnings, theories, correlations, and experimental cells.
 */
export function buildConceptDossier(input: {
  conceptId: string;
  concepts: ConceptDetail[];
  paths: PathRow[];
  scales: (ScaleRow & { canonicalConstructId?: string | null })[];
  theories?: DossierTheoryInput[];
  correlations?: DossierCorrelationInput[];
  conditionCells?: (ConceptConditionRow & { dvConstructId?: string | null })[];
  includeChildren?: boolean;
  includeWarn?: boolean;
}): ConceptDossier | null {
  const byId = new Map(input.concepts.map((c) => [c.id, c]));
  const concept = byId.get(input.conceptId);
  if (!concept) return null;

  const children = input.concepts.filter((c) => c.parent_construct_id === concept.id);
  const parent = concept.parent_construct_id ? (byId.get(concept.parent_construct_id) ?? null) : null;
  const includeChildren = Boolean(input.includeChildren && children.length > 0);
  const includeWarn = Boolean(input.includeWarn);

  const targetIds = new Set<string>([concept.id, ...(includeChildren ? children.map((c) => c.id) : [])]);
  const targetNames = new Set<string>(
    [...targetIds].flatMap((id) => {
      const c = byId.get(id);
      return c ? [c.canonical_name, ...c.aliases].map(normalise) : [];
    }),
  );

  const nonControlPaths = input.paths.filter((r) => r.effect_type !== "control");
  const asDv = nonControlPaths.filter((r) => r.dv_construct_id !== null && targetIds.has(r.dv_construct_id));
  const asIv = nonControlPaths.filter((r) => r.iv_construct_id !== null && targetIds.has(r.iv_construct_id));
  const medOrMod = nonControlPaths.filter((r) => {
    const medMatch = (r.mediator_ids ?? []).some((id) => targetIds.has(id)) || r.mediator_labels.some((l) => targetNames.has(normalise(l)));
    const modMatch = (r.moderator_ids ?? []).some((id) => targetIds.has(id)) || r.moderator_labels.some((l) => targetNames.has(normalise(l)));
    return medMatch || modMatch;
  });

  const scales = input.scales.filter(
    (sc) => (sc.canonicalConstructId && targetIds.has(sc.canonicalConstructId)) || (sc.canonicalName && targetNames.has(normalise(sc.canonicalName))),
  );

  const measurementWarnings: string[] = [];
  const scaleTypes = new Set(scales.map((s) => s.scaleType).filter((x): x is string => Boolean(x)));
  if (scaleTypes.size > 1) measurementWarnings.push("mixed_scale_type");
  const itemCounts = scales.map((s) => s.nItems).filter((n): n is number => typeof n === "number" && n > 0);
  if (itemCounts.length >= 2 && Math.max(...itemCounts) - Math.min(...itemCounts) >= 3) {
    measurementWarnings.push("item_count_spread");
  }

  const unmapped = summariseUnmappedVariables(input.concepts, input.paths, input.scales);
  const siblingUnmapped = unmapped.filter((u) => u.relatedConcepts.some((rc) => targetIds.has(rc.id)));

  const relevantPapers = new Set<string>([
    ...asDv.map((r) => r.paper_id),
    ...asIv.map((r) => r.paper_id),
    ...medOrMod.map((r) => r.paper_id),
    ...scales.map((s) => s.paperId),
  ]);

  const theoryMap = new Map<string, { papers: Set<string>; roles: Record<string, number> }>();
  for (const th of input.theories ?? []) {
    if (!relevantPapers.has(th.paper_id) || th.application_role === "mentioned") continue;
    const entry = theoryMap.get(th.theory_name) ?? { papers: new Set<string>(), roles: {} };
    entry.papers.add(th.paper_id);
    entry.roles[th.application_role] = (entry.roles[th.application_role] ?? 0) + 1;
    theoryMap.set(th.theory_name, entry);
  }
  const theories: ConceptTheoryUsage[] = [...theoryMap.entries()]
    .map(([name, e]) => ({ name, papers: e.papers.size, roles: e.roles }))
    .sort((a, b) => b.papers - a.papers || a.name.localeCompare(b.name));

  const correlations: ConceptCorrelationRow[] = [];
  for (const mx of input.correlations ?? []) {
    mx.variables.forEach((v, idx) => {
      const matched = (v.construct_id && targetIds.has(v.construct_id)) || targetNames.has(normalise(v.name));
      if (!matched) return;
      const desc = mx.descriptives.find((d) => d.variable_index === idx);
      const pairs: { withVariable: string; withConstructId: string | null; r: number }[] = [];
      for (const cell of mx.cells) {
        if (cell.i === idx && mx.variables[cell.j]) {
          pairs.push({
            withVariable: mx.variables[cell.j]!.name,
            withConstructId: mx.variables[cell.j]!.construct_id ?? null,
            r: cell.r,
          });
        } else if (cell.j === idx && mx.variables[cell.i]) {
          pairs.push({
            withVariable: mx.variables[cell.i]!.name,
            withConstructId: mx.variables[cell.i]!.construct_id ?? null,
            r: cell.r,
          });
        }
      }
      correlations.push({
        matrixId: mx.id,
        paperId: mx.paper_id,
        studyId: mx.study_id,
        sourceTable: mx.source_table,
        n: mx.n,
        variableName: v.name,
        mean: desc?.mean ?? null,
        sd: desc?.sd ?? null,
        alpha: desc?.alpha ?? null,
        cr: desc?.cr ?? null,
        ave: desc?.ave ?? null,
        printedPage: mx.printed_page,
        pdfPageIndex: mx.pdf_page_index,
        correlations: pairs.sort((a, b) => Math.abs(b.r) - Math.abs(a.r)),
      });
    });
  }

  const conditionCells = (input.conditionCells ?? []).filter((c) => c.dvConstructId && targetIds.has(c.dvConstructId));
  const retired = retiredByConstruct().get(concept.id) ?? [];

  return {
    concept,
    viSubtitle: conceptViSubtitle(concept.id),
    parent,
    children,
    includeChildren,
    retiredAliases: retired,
    siblingUnmapped,
    measurementWarnings,
    antecedents: buildBranches(asDv, "iv", byId, includeWarn),
    mediatorsAndModerators: medOrMod,
    consequents: buildBranches(asIv, "dv", byId, includeWarn),
    theories,
    scales,
    correlations,
    conditionCells,
  };
}

/**
 * Filters measurement scales by the active Relationship Search terms (`?a=` / `?b=`),
 * matching canonical construct IDs (when `equiv` is on) and normalized author labels.
 */
export function filterScalesByRelation(scales: ScaleRow[], concepts: Concept[], q: RelationQuery): ScaleRow[] {
  if (!hasQuestion(q)) return scales;
  const terms = [q.a, q.b].map((t) => t.trim()).filter(Boolean);
  const matchedIds = new Set(matchedConcepts(q, concepts).flatMap((m) => m.concepts.map((c) => c.id)));
  const termTokens = terms.map((t) => normalise(t).split(" ").filter(Boolean));
  return scales.filter((sc) => {
    if (sc.canonicalConstructId && matchedIds.has(sc.canonicalConstructId)) return true;
    const hay = normalise([sc.constructOriginal, sc.canonicalName ?? ""].join(" "));
    return termTokens.some((tokens) => tokens.length > 0 && tokens.every((tok) => startsWord(hay, tok)));
  });
}
