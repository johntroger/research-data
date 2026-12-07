/**
 * Unified Scopus/WoS-style discovery & 6-layer deep filtering (step 3c.1): pure logic, no I/O.
 * Supports include + exclude facets across paper metadata, SMM domains, theories (+ role),
 * research designs, analysis methods, time design, CMB rigor, sample size N, gap types,
 * and hypothesis outcomes, while staying compatible with legacy /library query params.
 */
import { decadeOf, TRUST_LIMITS, warnShare, type LibraryItem } from "./library";
import { theoryFamilyOf } from "./theory-taxonomy";

export type DiscoveryView = "papers" | "paths" | "scales" | "matrix";

export interface TheoryRef {
  name: string;
  role: string;
  family?: string;
}

export interface DiscoveryItem extends LibraryItem {
  journalQuartile?: string | null;
  absRating?: string | null;
  abdcRating?: string | null;
  theories: TheoryRef[];
  analysisMethods: string[];
  timeDesigns: string[];
  cmbStatus: "strict" | "harman_only" | "none";
  minN: number | null;
  maxN: number | null;
  marketTypes: string[];
  gapType: string | null;
  domains: string[];
  constructs: string[];
  outcomes: string[];
}

export interface ScaleRow {
  id: string;
  paperId: string;
  studyId: string;
  naturalKey: string;
  constructOriginal: string;
  canonicalConstructId?: string | null;
  canonicalName: string | null;
  domain: string | null;
  definition: string | null;
  scaleSource: string | null;
  adapted: boolean | null;
  nItems: number | null;
  items?: string[];
  scaleType: string | null;
  order: string | null;
  alpha: number | null;
  cr: number | null;
  ave: number | null;
  htmtMax: number | null;
  badge: string;
  printedPage: string | null;
  pdfPageIndex: number | null;
}

export interface DiscoveryQuery {
  view: DiscoveryView;
  ids: string[];
  q: string;
  years: string[];
  exYears: string[];
  types: string[];
  exTypes: string[];
  domains: string[];
  exDomains: string[];
  theoryFamilies: string[];
  exTheoryFamilies: string[];
  theories: string[];
  exTheories: string[];
  theoryRole: string;
  designs: string[];
  exDesigns: string[];
  methods: string[];
  exMethods: string[];
  timeDesigns: string[];
  cmb: "" | "strict" | "any";
  samples: string[];
  exSamples: string[];
  countries: string[];
  exCountries: string[];
  minN: number | null;
  maxN: number | null;
  gaps: string[];
  outcomes: string[];
  trust: "" | "high" | "mid";
  matrix: boolean;
}

export const DISCOVERY_FACETS = [
  "domains",
  "theoryFamilies",
  "theories",
  "designs",
  "methods",
  "timeDesigns",
  "samples",
  "countries",
  "years",
  "types",
  "gaps",
  "outcomes",
] as const;

export type DiscoveryFacetName = (typeof DISCOVERY_FACETS)[number];

const list = (v: string | string[] | undefined): string[] =>
  (v === undefined ? [] : Array.isArray(v) ? v : v.split(","))
    .map((s) => s.trim())
    .filter(Boolean);

const numOrNull = (s: string): number | null => {
  if (!s.trim()) return null;
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : null;
};

export function parseDiscoveryQuery(params: Record<string, string | string[] | undefined>, defaultView: DiscoveryView = "papers"): DiscoveryQuery {
  const one = (k: string) => (Array.isArray(params[k]) ? params[k]![0]! : (params[k] as string | undefined)) ?? "";
  const rawView = one("view");
  const hasAb = Boolean(one("a").trim() || one("b").trim());
  const view: DiscoveryView =
    rawView === "papers" || rawView === "paths" || rawView === "scales" || rawView === "matrix"
      ? rawView
      : hasAb
        ? "paths"
        : defaultView;
  const trust = one("trust");
  const cmb = one("cmb");
  return {
    view,
    ids: list(params.ids),
    q: one("q").trim(),
    years: list(params.year),
    exYears: list(params.ex_year),
    types: list(params.type),
    exTypes: list(params.ex_type),
    domains: list(params.domain),
    exDomains: list(params.ex_domain),
    theoryFamilies: list(params.tfamily),
    exTheoryFamilies: list(params.ex_tfamily),
    theories: list(params.theory),
    exTheories: list(params.ex_theory),
    theoryRole: one("theory_role").trim(),
    designs: list(params.design),
    exDesigns: list(params.ex_design),
    methods: list(params.method),
    exMethods: list(params.ex_method),
    timeDesigns: list(params.time),
    cmb: cmb === "strict" || cmb === "any" ? cmb : "",
    samples: list(params.sample),
    exSamples: list(params.ex_sample),
    countries: list(params.country),
    exCountries: list(params.ex_country),
    minN: numOrNull(one("min_n")),
    maxN: numOrNull(one("max_n")),
    gaps: list(params.gap),
    outcomes: list(params.outcome),
    trust: trust === "high" || trust === "mid" ? trust : "",
    matrix: one("matrix") === "1",
  };
}

export function discoveryQueryString(q: DiscoveryQuery, omitView?: boolean): string {
  const p = new URLSearchParams();
  if (!omitView && q.view !== "papers") p.set("view", q.view);
  if (q.ids.length) p.set("ids", q.ids.join(","));
  if (q.q) p.set("q", q.q);
  if (q.years.length) p.set("year", q.years.join(","));
  if (q.exYears.length) p.set("ex_year", q.exYears.join(","));
  if (q.types.length) p.set("type", q.types.join(","));
  if (q.exTypes.length) p.set("ex_type", q.exTypes.join(","));
  if (q.domains.length) p.set("domain", q.domains.join(","));
  if (q.exDomains.length) p.set("ex_domain", q.exDomains.join(","));
  if (q.theoryFamilies.length) p.set("tfamily", q.theoryFamilies.join(","));
  if (q.exTheoryFamilies.length) p.set("ex_tfamily", q.exTheoryFamilies.join(","));
  if (q.theories.length) p.set("theory", q.theories.join(","));
  if (q.exTheories.length) p.set("ex_theory", q.exTheories.join(","));
  if (q.theoryRole) p.set("theory_role", q.theoryRole);
  if (q.designs.length) p.set("design", q.designs.join(","));
  if (q.exDesigns.length) p.set("ex_design", q.exDesigns.join(","));
  if (q.methods.length) p.set("method", q.methods.join(","));
  if (q.exMethods.length) p.set("ex_method", q.exMethods.join(","));
  if (q.timeDesigns.length) p.set("time", q.timeDesigns.join(","));
  if (q.cmb) p.set("cmb", q.cmb);
  if (q.samples.length) p.set("sample", q.samples.join(","));
  if (q.exSamples.length) p.set("ex_sample", q.exSamples.join(","));
  if (q.countries.length) p.set("country", q.countries.join(","));
  if (q.exCountries.length) p.set("ex_country", q.exCountries.join(","));
  if (q.minN !== null) p.set("min_n", String(q.minN));
  if (q.maxN !== null) p.set("max_n", String(q.maxN));
  if (q.gaps.length) p.set("gap", q.gaps.join(","));
  if (q.outcomes.length) p.set("outcome", q.outcomes.join(","));
  if (q.trust) p.set("trust", q.trust);
  if (q.matrix) p.set("matrix", "1");
  return p.toString();
}

const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const authorNames = (item: LibraryItem) => item.authors.map((a) => `${a.given ?? ""} ${a.family ?? ""}`).join(" ");

function matchesText(item: DiscoveryItem, q: string): boolean {
  if (!q) return true;
  const hay = fold(
    [
      item.title,
      authorNames(item),
      item.journal,
      item.doi,
      item.year,
      ...item.theories.map((t) => t.name),
      ...item.constructs,
    ]
      .filter(Boolean)
      .join(" "),
  );
  return fold(q)
    .split(/\s+/)
    .every((w) => hay.includes(w));
}

const anyOf = (wanted: string[], have: string[]) => wanted.length === 0 || wanted.some((w) => have.includes(w));
const noneOf = (excluded: string[], have: string[]) => excluded.length === 0 || !excluded.some((e) => have.includes(e));

function activeTheoriesOf(item: DiscoveryItem, includeMentioned = false): TheoryRef[] {
  return includeMentioned ? item.theories : item.theories.filter((t) => t.role !== "mentioned");
}

export function discoveryValuesOf(item: DiscoveryItem, facet: DiscoveryFacetName, includeMentioned = false): string[] {
  switch (facet) {
    case "years":
      return [decadeOf(item.year)];
    case "types":
      return item.paperType ? [item.paperType] : ["unknown"];
    case "domains":
      return item.domains.length ? item.domains : ["unknown"];
    case "theoryFamilies": {
      const active = activeTheoriesOf(item, includeMentioned);
      return active.length ? [...new Set(active.map((t) => t.family ?? theoryFamilyOf(t.name)))] : ["unknown"];
    }
    case "theories": {
      const active = activeTheoriesOf(item, includeMentioned);
      return active.length ? [...new Set(active.map((t) => t.name))] : ["unknown"];
    }
    case "designs":
      return item.designs.length ? item.designs : ["unknown"];
    case "methods":
      return item.analysisMethods.length ? item.analysisMethods : ["unknown"];
    case "timeDesigns":
      return item.timeDesigns.length ? item.timeDesigns : ["unknown"];
    case "samples":
      return item.sampleTypes.length ? item.sampleTypes : ["unknown"];
    case "countries":
      return item.countries.length ? item.countries : ["unknown"];
    case "gaps":
      return item.gapType ? [item.gapType] : ["unknown"];
    case "outcomes":
      return item.outcomes.length ? item.outcomes : ["unknown"];
  }
}

const EXCLUDE_KEY: Partial<Record<DiscoveryFacetName, keyof DiscoveryQuery>> = {
  years: "exYears",
  types: "exTypes",
  domains: "exDomains",
  theoryFamilies: "exTheoryFamilies",
  theories: "exTheories",
  designs: "exDesigns",
  methods: "exMethods",
  samples: "exSamples",
  countries: "exCountries",
};

function passesDiscovery(item: DiscoveryItem, q: DiscoveryQuery, skip?: DiscoveryFacetName): boolean {
  if (q.ids.length > 0 && !q.ids.includes(item.id)) return false;
  if (!matchesText(item, q.q)) return false;
  const includeMentioned = q.theoryRole === "mentioned";

  for (const facet of DISCOVERY_FACETS) {
    const vals = discoveryValuesOf(item, facet, includeMentioned);
    if (facet !== skip && !anyOf(q[facet] as string[], vals)) return false;
    const exKey = EXCLUDE_KEY[facet];
    if (exKey && !noneOf(q[exKey] as string[], vals)) return false;
  }

  if (q.theoryRole) {
    const matchingTheories = q.theories.length
      ? item.theories.filter((t) => q.theories.includes(t.name))
      : item.theories;
    if (!matchingTheories.some((t) => t.role === q.theoryRole)) return false;
  }

  if (q.cmb === "strict" && item.cmbStatus !== "strict") return false;
  if (q.cmb === "any" && item.cmbStatus === "none") return false;

  if (q.minN !== null && (item.maxN === null || item.maxN < q.minN)) return false;
  if (q.maxN !== null && (item.minN === null || item.minN > q.maxN)) return false;

  if (q.trust && warnShare(item) > TRUST_LIMITS[q.trust]) return false;
  if (q.matrix && !item.hasMatrix) return false;
  return true;
}

export function filterDiscovery(items: DiscoveryItem[], q: DiscoveryQuery): DiscoveryItem[] {
  return items.filter((item) => passesDiscovery(item, q));
}

export interface DiscoveryFacetOption {
  value: string;
  count: number;
  selected: boolean;
  excluded: boolean;
}

export function discoveryFacetOptions(items: DiscoveryItem[], q: DiscoveryQuery, facet: DiscoveryFacetName): DiscoveryFacetOption[] {
  const base = items.filter((item) => passesDiscovery(item, q, facet));
  const counts = new Map<string, number>();
  const includeMentioned = q.theoryRole === "mentioned";
  for (const item of base) {
    for (const v of new Set(discoveryValuesOf(item, facet, includeMentioned))) {
      counts.set(v, (counts.get(v) ?? 0) + 1);
    }
  }
  const picked = q[facet] as string[];
  const exKey = EXCLUDE_KEY[facet];
  const excluded = exKey ? (q[exKey] as string[]) : [];
  for (const v of [...picked, ...excluded]) {
    if (!counts.has(v)) counts.set(v, 0);
  }
  return [...counts.entries()]
    .map(([value, count]) => ({
      value,
      count,
      selected: picked.includes(value),
      excluded: excluded.includes(value),
    }))
    .sort((a, b) => {
      if ((a.value === "unknown") !== (b.value === "unknown")) return a.value === "unknown" ? 1 : -1;
      if (b.count !== a.count) return b.count - a.count;
      return a.value.localeCompare(b.value);
    });
}

export interface RelationUrlState {
  a: string;
  b: string;
  dir: string;
  role: string;
  status: string[];
  est: string[];
  sign: string[];
  equiv: boolean;
  sort: string;
  includeWarn: boolean;
}

export function buildDiscoveryUrl(basePath: string, q: DiscoveryQuery, rel?: RelationUrlState): string {
  const sp = new URLSearchParams(discoveryQueryString(q));
  if (rel) {
    if (rel.a) sp.set("a", rel.a);
    if (rel.b) sp.set("b", rel.b);
    if (rel.a || rel.b) {
      if (rel.dir !== "ab") sp.set("dir", rel.dir);
      if (rel.role !== "direct") sp.set("role", rel.role);
      for (const s of rel.status) sp.append("status", s);
      for (const e of rel.est) sp.append("est", e);
      for (const s of rel.sign) sp.append("sign", s);
      if (!rel.equiv) sp.set("equiv", "0");
      if (rel.sort !== "year") sp.set("sort", rel.sort);
      if (rel.includeWarn) sp.set("warn", "1");
    }
  }
  const qs = sp.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

export function hasActiveDiscoveryFilters(q: DiscoveryQuery): boolean {
  return Boolean(
    q.ids.length > 0 ||
      q.q ||
      q.theoryRole ||
      q.cmb ||
      q.minN !== null ||
      q.maxN !== null ||
      q.trust ||
      q.matrix ||
      DISCOVERY_FACETS.some((f) => (q[f] as string[]).length > 0) ||
      Object.values(EXCLUDE_KEY).some((k) => k && (q[k] as string[]).length > 0),
  );
}
