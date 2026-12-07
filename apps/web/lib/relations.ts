/**
 * Relationship Search (step 3a.1, Mục 8.2b): "what is known about the relationship between variable A and variable B?".
 * Pure logic, no I/O: the page loads the visible path rows and the canonical concepts, and this module parses the
 * query, finds the matching tests, groups them by paper and counts them. Everything counted is "in the repository".
 *
 * A and B are matched against the variable names the authors used (every word typed must start a word of the name) and,
 * with "equivalent names" on, against the canonical concept and its aliases, so "risk" finds Perceived Risk and Risk
 * Perception. About half of the paths are mapped to a canonical concept (docs/concept-mapping-p3.md), hence the names come first.
 */

export type Role = "direct" | "mediated" | "moderated" | "all";
export type Direction = "ab" | "ba" | "both";

export const STATUSES = ["supported", "not_supported", "mixed", "not_hypothesized"] as const;
export const SIGNS = ["positive", "negative", "none"] as const;
export type StatusGroup = (typeof STATUSES)[number];
export type SignGroup = (typeof SIGNS)[number];
/** Kinds of effect size that cannot be compared with each other (the project never converts β to r). */
export const ESTIMATES = ["std_beta", "path_coefficient", "r", "other", "none"] as const;
export type EstimateGroup = (typeof ESTIMATES)[number];
/** How the papers of a result are ordered. "effect" sorts by the largest |estimate| a paper reports, whatever its kind: read the kinds first. */
export const SORTS = ["year", "n", "effect", "name"] as const;
export type SortKey = (typeof SORTS)[number];
export interface RelationQuery {
  a: string;
  b: string;
  dir: Direction;
  role: Role;
  /** Also match the canonical concept and its aliases. */
  equiv: boolean;
  /** Count tests that are not ✓ / ★ in the summary too. */
  includeWarn: boolean;
  status: StatusGroup[];
  sign: SignGroup[];
  /** Only these kinds of effect size (empty: all). */
  est: EstimateGroup[];
  /** Paper year range (inclusive); null: no limit. */
  from: number | null;
  to: number | null;
  /** Study design, type of sample and country (ISO code) of the study; empty: all. */
  design: string[];
  sample: string[];
  country: string[];
  sort: SortKey;
}

export interface PaperInfo {
  title: string | null;
  authors: { given?: string | null; family?: string | null }[];
  year: number | null;
  journal: string | null;
  citekey: string | null;
  apa_citation: string | null;
  doi?: string | null;
}

/** PostgREST returns a one-to-one embed (one sample per study) as an object, a one-to-many one as a list. */
type SampleN = { n: number | null; sample_type?: string | null; country_iso?: string[] | null };

export interface PathRow {
  id: string;
  paper_id: string;
  study_id: string;
  natural_key: string;
  hypothesis_code: string | null;
  iv_label_original: string;
  dv_label_original: string;
  iv_construct_id: string | null;
  dv_construct_id: string | null;
  mediator_labels: string[];
  moderator_labels: string[];
  mediator_ids?: string[];
  moderator_ids?: string[];
  /** Other predictors in the same model, as the paper lists them (differs between two statements of one relationship). */
  model_covariates?: string[];
  effect_type: "direct" | "indirect" | "interaction" | "total" | "control";
  estimate_type: string | null;
  estimate: number | null;
  p_value: number | null;
  p_reported_as: string | null;
  status: "supported" | "not_supported" | "partially_supported" | "mixed" | "not_hypothesized";
  observed_sign: "positive" | "negative" | null;
  significant: boolean | null;
  badge: string;
  /** Standard error and confidence interval, when the paper prints them (about one test in eight). */
  se?: number | null;
  ci_low?: number | null;
  ci_high?: number | null;
  studies: { study_label: string; research_design: string | null; samples?: SampleN | SampleN[] | null } | null;
  papers: PaperInfo | null;
  evidence: { printed_page: string | null; pdf_page_index: number; /** "Table 6" when the evidence is a table row. */ table_or_figure?: string | null } | null;
}

export interface Concept {
  id: string;
  canonical_name: string;
  aliases: string[];
}

export const DEFAULT_QUERY: RelationQuery = { a: "", b: "", dir: "ab", role: "direct", equiv: true, includeWarn: false, status: [], sign: [], est: [], from: null, to: null, design: [], sample: [], country: [], sort: "year" };

type Params = Record<string, string | string[] | undefined>;
const many = (v: string | string[] | undefined): string[] => (Array.isArray(v) ? v : v ? [v] : []);
const pick = <T extends string>(v: string | string[] | undefined, allowed: readonly T[], fallback: T): T => {
  const first = many(v)[0];
  return (allowed as readonly string[]).includes(first ?? "") ? (first as T) : fallback;
};

const slug = (v: string) => /^[a-z_]{1,40}$/.test(v);
const year = (v: string | string[] | undefined): number | null => {
  const n = Number(many(v)[0]);
  return Number.isInteger(n) && n >= 1900 && n <= 2100 ? n : null;
};

/** The query from the URL (anything unknown is ignored). A checkbox "equiv" is sent with a hidden 0 so that "off" can be told from "not given". */
export function parseQuery(p: Params): RelationQuery {
  const equiv = many(p.equiv);
  return {
    a: many(p.a)[0]?.trim() ?? "",
    b: many(p.b)[0]?.trim() ?? "",
    dir: pick(p.dir, ["ab", "ba", "both"], "ab"),
    role: pick(p.role, ["direct", "mediated", "moderated", "all"], "direct"),
    equiv: equiv.length === 0 ? true : equiv.includes("1"),
    includeWarn: many(p.warn).includes("1"),
    status: many(p.status).filter((s): s is StatusGroup => (STATUSES as readonly string[]).includes(s)),
    sign: many(p.sign).filter((s): s is SignGroup => (SIGNS as readonly string[]).includes(s)),
    est: many(p.est).filter((s): s is EstimateGroup => (ESTIMATES as readonly string[]).includes(s)),
    from: year(p.from),
    to: year(p.to),
    design: many(p.design).filter(slug),
    sample: many(p.sample).filter(slug),
    sort: pick(p.sort, SORTS, "year"),
    country: many(p.country).map((c) => c.toUpperCase()).filter((c) => /^[A-Z]{2,3}$/.test(c)),
  };
}

/** The query as a URL query string (shareable); only what differs from the default plus what is typed. */
export function queryToSearch(q: RelationQuery): string {
  const s = new URLSearchParams();
  if (q.a) s.set("a", q.a);
  if (q.b) s.set("b", q.b);
  if (q.dir !== DEFAULT_QUERY.dir) s.set("dir", q.dir);
  if (q.role !== DEFAULT_QUERY.role) s.set("role", q.role);
  if (!q.equiv) s.set("equiv", "0");
  if (q.includeWarn) s.set("warn", "1");
  for (const v of q.status) s.append("status", v);
  for (const v of q.sign) s.append("sign", v);
  for (const v of q.est) s.append("est", v);
  if (q.from !== null) s.set("from", String(q.from));
  if (q.to !== null) s.set("to", String(q.to));
  for (const v of q.design) s.append("design", v);
  for (const v of q.sample) s.append("sample", v);
  for (const v of q.country) s.append("country", v);
  if (q.sort !== DEFAULT_QUERY.sort) s.set("sort", q.sort);
  return s.toString();
}

export const hasQuestion = (q: RelationQuery) => q.a !== "" || q.b !== "";

/** Only one box is filled: show every relationship of that concept, whatever its direction or role. */
export const isSingleConcept = (q: RelationQuery): boolean => (q.a !== "") !== (q.b !== "");

/** The one concept typed in a single-concept search. */
export const singleTerm = (q: RelationQuery): string => (q.a !== "" ? q.a : q.b);

/** Lower case, no accents, words separated by single spaces. */
export function normalise(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/**
 * Does the normalised `name` hold `part` at the start of a word? "trust" is in "brand trust" and "trustworthiness", but not in
 * "distrust"; "satisf" is in "customer satisfaction" but not in "dissatisfaction". A plain substring test counted the opposite
 * concept (distrust, dissatisfaction, unethical…) as the one typed.
 */
export function startsWord(name: string, part: string): boolean {
  return ` ${name}`.includes(` ${part}`);
}

interface Side {
  tokens: string[];
  phrases: string[];
  conceptIds: Set<string>;
}

/** What a typed term stands for; null for an empty term, which matches any variable. */
function expand(term: string, concepts: Concept[], equiv: boolean): Side | null {
  const n = normalise(term);
  if (!n) return null;
  const tokens = n.split(" ");
  const side: Side = { tokens, phrases: [], conceptIds: new Set() };
  if (equiv) {
    for (const c of concepts) {
      const names = [c.canonical_name, ...c.aliases].map(normalise).filter(Boolean);
      if (names.some((name) => tokens.every((t) => startsWord(name, t)))) {
        side.conceptIds.add(c.id);
        side.phrases.push(...names);
      }
    }
  }
  return side;
}

/** The canonical concepts the typed terms stand for (with "equivalent names" on), so the page can say which names were merged. */
export function matchedConcepts(q: RelationQuery, concepts: Concept[]): { term: string; concepts: Concept[] }[] {
  if (!q.equiv) return [];
  return [q.a, q.b]
    .filter((t) => t !== "")
    .flatMap((term) => {
      const side = expand(term, concepts, true);
      const found = concepts.filter((c) => side?.conceptIds.has(c.id));
      return found.length ? [{ term, concepts: found }] : [];
    });
}

function matches(side: Side | null, label: string, conceptId: string | null): boolean {
  if (side === null) return true;
  if (conceptId !== null && side.conceptIds.has(conceptId)) return true;
  const n = normalise(label);
  return side.tokens.every((t) => startsWord(n, t)) || side.phrases.some((p) => startsWord(n, p));
}

/** The parts a concept plays in a test, as keys (iv, dv, med, mod); the page names them in its language. */
function conceptRoles(row: PathRow, side: Side | null): string[] {
  const roles: string[] = [];
  if (matches(side, row.iv_label_original, row.iv_construct_id)) roles.push("iv");
  if (matches(side, row.dv_label_original, row.dv_construct_id)) roles.push("dv");
  if (row.mediator_labels.some((l) => matches(side, l, null))) roles.push("med");
  if (row.moderator_labels.some((l) => matches(side, l, null))) roles.push("mod");
  return roles;
}

/** What the single concept of the query is in this test, for the list ("là biến độc lập, trung gian"). */
export function rolesInTest(row: PathRow, concepts: Concept[], q: RelationQuery): string[] {
  return isSingleConcept(q) ? conceptRoles(row, expand(singleTerm(q), concepts, q.equiv)) : [];
}

const roleOf = (row: PathRow, role: Role): boolean => {
  if (role === "direct") return row.effect_type === "direct";
  if (role === "mediated") return row.effect_type === "indirect";
  if (role === "moderated") return row.effect_type === "interaction" || row.moderator_labels.length > 0;
  return row.effect_type !== "control";
};

export function estimateGroup(row: Pick<PathRow, "estimate" | "estimate_type">): EstimateGroup {
  if (row.estimate === null || row.estimate_type === "none") return "none";
  const t = row.estimate_type;
  return t === "std_beta" || t === "path_coefficient" || t === "r" ? t : "other";
}

export const statusGroup = (row: PathRow): StatusGroup => (row.status === "partially_supported" ? "mixed" : row.status);

export function signGroup(row: PathRow): SignGroup | "unknown" {
  if (row.significant === false) return "none";
  if (row.significant === true && row.observed_sign === "positive") return "positive";
  if (row.significant === true && row.observed_sign === "negative") return "negative";
  return "unknown";
}

/** ✓ (automatic check) or ★ (edited by hand): the tests the summary counts by default. */
export const isVerified = (row: PathRow): boolean => row.badge === "auto_verified" || row.badge === "human_reviewed";

export interface Summary {
  /** Every matching test and the papers they come from, counted or not (the honest size of the evidence). */
  matchedTests: number;
  matchedPapers: number;
  /** Papers in the corpus that have any relationship data. */
  corpusPapers: number;
  papers: number;
  studies: number;
  tests: number;
  /** Matching tests the summary leaves out because they are not ✓ / ★. */
  notCounted: number;
  notCountedByDesign: Record<string, number>;
  /** Share of the matching tests left out. */
  shareNotCounted: number;
  outcome: Record<StatusGroup, number>;
  direction: Record<SignGroup | "unknown", number>;
  /** Counted tests by kind of effect size. */
  estimates: Record<EstimateGroup, number>;
}

export interface PaperGroup {
  paperId: string;
  paper: PaperInfo | null;
  rows: PathRow[];
  /** Studies of the paper disagree: some tests supported, others not. */
  differs: boolean;
}

export interface RelationResult {
  query: RelationQuery;
  /** Every matching test (counted or not). */
  rows: PathRow[];
  groups: PaperGroup[];
  summary: Summary;
}

/** The tests that answer the query: after the role, the direction and the extra filters. */
/** The filters that do not depend on which concepts were typed: result of the hypothesis, direction of the effect, kind of estimate. */
function passesFilters(r: PathRow, q: RelationQuery): boolean {
  if (q.status.length && !q.status.includes(statusGroup(r))) return false;
  if (q.sign.length) {
    const sg = signGroup(r);
    if (sg === "unknown" || !q.sign.includes(sg)) return false;
  }
  if (q.est.length && !q.est.includes(estimateGroup(r))) return false;
  const y = r.papers?.year ?? null;
  if ((q.from !== null || q.to !== null) && (y === null || (q.from !== null && y < q.from) || (q.to !== null && y > q.to))) return false;
  if (q.design.length && !q.design.includes(r.studies?.research_design ?? "")) return false;
  const sample = sampleOf(r);
  if (q.sample.length && !q.sample.includes(sample?.sample_type ?? "")) return false;
  if (q.country.length && !(sample?.country_iso ?? []).some((c) => q.country.includes(c))) return false;
  return true;
}

export function findRows(rows: PathRow[], concepts: Concept[], q: RelationQuery): PathRow[] {
  if (isSingleConcept(q)) {
    const side = expand(singleTerm(q), concepts, q.equiv);
    return rows.filter((r) => {
      return roleOf(r, "all") && conceptRoles(r, side).length > 0 && passesFilters(r, q);
    });
  }
  const a = expand(q.a, concepts, q.equiv);
  const b = expand(q.b, concepts, q.equiv);
  return rows.filter((r) => {
    if (!roleOf(r, q.role)) return false;
    const forward = matches(a, r.iv_label_original, r.iv_construct_id) && matches(b, r.dv_label_original, r.dv_construct_id);
    const backward = matches(b, r.iv_label_original, r.iv_construct_id) && matches(a, r.dv_label_original, r.dv_construct_id);
    if (!(q.dir === "ab" ? forward : q.dir === "ba" ? backward : forward || backward)) return false;
    return passesFilters(r, q);
  });
}

const authorName = (a: { family?: string | null; given?: string | null }) => a.family ?? a.given ?? "";

/** "Singh (2012)", "Singh & Iglesias (2012)", "Singh et al. (2012)"; the title when there are no authors. */
export function paperLabel(paper: PaperInfo | null): string {
  // A test always comes with its paper (RLS lets visitors see both); "?" only guards against a broken join, in any language.
  if (!paper) return "?";
  const names = paper.authors.map(authorName).filter(Boolean);
  const who = names.length === 0 ? null : names.length === 1 ? names[0]! : names.length === 2 ? `${names[0]} & ${names[1]}` : `${names[0]} et al.`;
  if (!who) return paper.title ?? "?";
  return paper.year ? `${who} (${paper.year})` : who;
}

export function searchRelations(allRows: PathRow[], concepts: Concept[], q: RelationQuery): RelationResult {
  const rows = findRows(allRows, concepts, q);
  const counted = q.includeWarn ? rows : rows.filter(isVerified);
  const notCountedRows = rows.filter((r) => !counted.includes(r));
  const byDesign: Record<string, number> = {};
  for (const r of notCountedRows) {
    const design = r.studies?.research_design ?? "unknown"; // the page names it in its language (design.unknown)
    byDesign[design] = (byDesign[design] ?? 0) + 1;
  }
  const outcome: Summary["outcome"] = { supported: 0, not_supported: 0, mixed: 0, not_hypothesized: 0 };
  const direction: Summary["direction"] = { positive: 0, negative: 0, none: 0, unknown: 0 };
  const estimates: Summary["estimates"] = { std_beta: 0, path_coefficient: 0, r: 0, other: 0, none: 0 };
  for (const r of counted) {
    estimates[estimateGroup(r)]++;
    outcome[statusGroup(r)]++;
    direction[signGroup(r)]++;
  }

  const byPaper = new Map<string, PathRow[]>();
  for (const r of rows) byPaper.set(r.paper_id, [...(byPaper.get(r.paper_id) ?? []), r]);
  const groups: PaperGroup[] = [...byPaper.entries()].map(([paperId, list]) => {
    const sorted = [...list].sort((x, y) => (x.studies?.study_label ?? "").localeCompare(y.studies?.study_label ?? "") || (x.hypothesis_code ?? "").localeCompare(y.hypothesis_code ?? ""));
    const states = new Set(sorted.map((r) => statusGroup(r)).filter((s) => s === "supported" || s === "not_supported"));
    return { paperId, paper: list[0]!.papers, rows: sorted, differs: states.size > 1 };
  });
  const byName = (x: PaperGroup, y: PaperGroup) => paperLabel(x.paper).localeCompare(paperLabel(y.paper));
  const biggest = (g: PaperGroup, value: (r: PathRow) => number | null) => Math.max(-1, ...g.rows.map((r) => value(r) ?? -1));
  const order: Record<SortKey, (x: PaperGroup, y: PaperGroup) => number> = {
    year: (x, y) => (y.paper?.year ?? 0) - (x.paper?.year ?? 0) || byName(x, y),
    n: (x, y) => biggest(y, sampleSize) - biggest(x, sampleSize) || byName(x, y),
    effect: (x, y) => biggest(y, (r) => (r.estimate === null ? null : Math.abs(r.estimate))) - biggest(x, (r) => (r.estimate === null ? null : Math.abs(r.estimate))) || byName(x, y),
    name: byName,
  };
  groups.sort(order[q.sort]);

  return {
    query: q,
    rows,
    groups,
    summary: {
      matchedTests: rows.length,
      matchedPapers: byPaper.size,
      corpusPapers: new Set(allRows.map((r) => r.paper_id)).size,
      papers: new Set(counted.map((r) => r.paper_id)).size,
      studies: new Set(counted.map((r) => r.study_id)).size,
      tests: counted.length,
      notCounted: notCountedRows.length,
      notCountedByDesign: byDesign,
      shareNotCounted: rows.length === 0 ? 0 : notCountedRows.length / rows.length,
      outcome,
      direction,
      estimates,
    },
  };
}

/**
 * A number as APA 7 writes it (Mục 8.1): a real minus sign, at least two decimals (the stored number lost the zeros the paper
 * printed, ".30" became 0.3; more decimals are kept, never rounded away) and no leading zero only when the statistic cannot exceed 1
 * (`bounded`: p, r, standardised β, η², R²). An unstandardised b, d, an odds ratio or an SE of b keep it: "b = 0.31", "OR = 1.40".
 */
export function apaNumber(n: number, bounded = true): string {
  const abs = Math.abs(n);
  const text = /e/i.test(String(abs)) ? abs.toFixed(6).replace(/0+$/, "") : String(abs);
  const [whole = "0", frac = ""] = text.split(".");
  const body = `${whole}.${frac.padEnd(2, "0")}`;
  return `${n < 0 ? "−" : ""}${bounded && whole === "0" ? body.slice(1) : body}`;
}

/** Kinds of estimate that cannot exceed 1 in absolute value, so APA 7 drops their leading zero. */
const BOUNDED_ESTIMATES = new Set(["std_beta", "path_coefficient", "r", "eta_squared"]);

/** Whether the estimate of this row (and its SE and CI, on the same scale) is written without a leading zero. */
export const isBoundedEstimate = (row: Pick<PathRow, "estimate_type">): boolean => BOUNDED_ESTIMATES.has(row.estimate_type ?? "");

const SYMBOL: Record<string, string> = { std_beta: "β", path_coefficient: "β", unstd_b: "b", r: "r", d: "d", odds_ratio: "OR", eta_squared: "η²" };

export function formatEstimate(row: Pick<PathRow, "estimate" | "estimate_type">): string {
  if (row.estimate === null) return "";
  return `${SYMBOL[row.estimate_type ?? ""] ?? "est."} = ${apaNumber(row.estimate, isBoundedEstimate(row))}`;
}

/**
 * p as the authors printed it ("< 0.01" → "p < .01"; a bare "0. 221" from a loose text layer → "p = .221"), or the
 * exact value when only that is known. Anything else ("n.s.", stars) is shown as printed.
 */
export function formatP(row: Pick<PathRow, "p_reported_as" | "p_value">): string {
  const printed = row.p_reported_as?.trim();
  if (printed) {
    const m = /^([<>=≤≥])?\s*(\d*)\.\s*(\d+)$/.exec(printed);
    if (!m) return printed;
    const value = Number(`${m[2] || "0"}.${m[3]}`);
    // A printed 0.000 means "smaller than .001", never exactly zero (APA 7). The digits are kept as printed (".010" stays ".010").
    return value === 0 ? "p < .001" : `p ${m[1] ?? "="} ${m[2] && m[2] !== "0" ? m[2] : ""}.${m[3]}`;
  }
  if (row.p_value === null) return "";
  return row.p_value === 0 ? "p < .001" : `p = ${apaNumber(row.p_value)}`;
}

/**
 * Tests of one paper that state the same relationship more than once (the same variables, study, hypothesis and effect, reported in
 * another table or model: the natural key then ends in "#2", "#3"). The first stays as the main line; the others are kept apart so a list
 * of near-identical lines does not bury the rest. Which of them is "the" result is for the reader to judge from the paper: the data
 * does not say which model each one comes from.
 */
/** What the other statement has that the main one lacks ("+ Age") and what it lacks ("− Gender"); empty when the models list the same variables. */
export function covariateDiff(main: Pick<PathRow, "model_covariates">, other: Pick<PathRow, "model_covariates">): { added: string[]; missing: string[] } {
  const norm = (xs: string[] | undefined) => new Map((xs ?? []).map((x) => [x.trim().toLowerCase(), x.trim()]));
  const a = norm(main.model_covariates);
  const b = norm(other.model_covariates);
  return { added: [...b].filter(([k]) => !a.has(k)).map(([, v]) => v), missing: [...a].filter(([k]) => !b.has(k)).map(([, v]) => v) };
}

export function groupRepeats(rows: PathRow[]): { main: PathRow; repeats: PathRow[] }[] {
  const key = (r: PathRow) =>
    [r.study_id, r.hypothesis_code ?? "", r.iv_label_original, r.dv_label_original, r.effect_type, r.mediator_labels.join("|"), r.moderator_labels.join("|")].join("\u0000");
  const groups = new Map<string, PathRow[]>();
  for (const r of rows) groups.set(key(r), [...(groups.get(key(r)) ?? []), r]);
  return [...groups.values()].map(([main, ...repeats]) => ({ main: main!, repeats }));
}

/** The sample of the study the test comes from (a one-to-one embed arrives as an object). */
export function sampleOf(row: Pick<PathRow, "studies">): SampleN | null {
  const samples = row.studies?.samples;
  const list = Array.isArray(samples) ? samples : samples ? [samples] : [];
  return list.find((x) => x.n !== null) ?? list[0] ?? null;
}

/** The sample size of the study the test comes from, or null when the paper did not give one. */
export function sampleSize(row: Pick<PathRow, "studies">): number | null {
  return sampleOf(row)?.n ?? null;
}

/** SE and CI are on the scale of the estimate, so they follow its leading-zero rule; they are not rounded (".045" stays ".045"). */
export const formatSe = (row: Pick<PathRow, "se" | "estimate_type">): string => (row.se == null ? "" : `SE = ${apaNumber(row.se, isBoundedEstimate(row))}`);
export const formatCi = (row: Pick<PathRow, "ci_low" | "ci_high" | "estimate_type">): string =>
  row.ci_low == null || row.ci_high == null ? "" : `CI [${apaNumber(row.ci_low, isBoundedEstimate(row))}, ${apaNumber(row.ci_high, isBoundedEstimate(row))}]`;

/** "β = −.31, SE = .05, CI [−.42, −.20], p < .001, N = 312": everything the paper gave, in APA order. */
export function formatStats(row: PathRow): string {
  const n = sampleSize(row);
  return [formatEstimate(row), formatSe(row), formatCi(row), formatP(row), n === null ? "" : `N = ${n.toLocaleString("en-US")}`].filter(Boolean).join(", ");
}

/** Names for the autocomplete: canonical concepts first, then the variable names the authors used most often. */
export function suggestions(rows: PathRow[], concepts: Concept[], limit = 300): string[] {
  const seen = new Map<string, { label: string; n: number }>();
  const add = (label: string, n: number) => {
    const key = normalise(label);
    if (!key) return;
    const e = seen.get(key);
    if (e) e.n += n;
    else seen.set(key, { label, n });
  };
  for (const c of concepts) add(c.canonical_name, 1000);
  for (const c of concepts) for (const a of c.aliases) add(a, 500);
  for (const r of rows) {
    add(r.iv_label_original, 1);
    add(r.dv_label_original, 1);
  }
  return [...seen.values()].sort((x, y) => y.n - x.n || x.label.localeCompare(y.label)).slice(0, limit).map((e) => e.label);
}

/** Questions to try; they return results on the current repository. */
export const SAMPLE_QUERIES: { a: string; b: string }[] = [
  { a: "ethicality", b: "trust" },
  { a: "CSR", b: "value" },
  { a: "satisfaction", b: "loyalty" },
];
