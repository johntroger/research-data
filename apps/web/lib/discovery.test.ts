import { describe, expect, it } from "vitest";
import {
  discoveryFacetOptions,
  discoveryQueryString,
  filterDiscovery,
  hasActiveDiscoveryFilters,
  parseDiscoveryQuery,
  type DiscoveryItem,
} from "./discovery";

const makeItem = (o: Partial<DiscoveryItem>): DiscoveryItem => ({
  id: "p1",
  title: "Influencer disclosure on Instagram",
  authors: [{ given: "Lan", family: "Trần" }],
  year: 2024,
  journal: "Journal of Marketing",
  doi: null,
  volume: null,
  issue: null,
  pages: null,
  pageCount: 16,
  paperType: "empirical_quant",
  designs: ["survey"],
  sampleTypes: ["social_media_users"],
  countries: ["VN"],
  hasMatrix: true,
  verified: 95,
  attention: 3,
  interpreted: 2,
  theories: [{ name: "Persuasion Knowledge Model", role: "hypothesis_derivation" }],
  analysisMethods: ["pls_sem"],
  timeDesigns: ["time_lagged"],
  cmbStatus: "strict",
  minN: 420,
  maxN: 420,
  marketTypes: ["b2c"],
  gapType: "empirical",
  domains: ["social_media", "ethics"],
  constructs: ["Sponsorship Disclosure", "Brand Trust"],
  outcomes: ["supported", "not_supported"],
  ...o,
});

const items: DiscoveryItem[] = [
  makeItem({ id: "a" }),
  makeItem({
    id: "b",
    title: "Greenwashing and brand loyalty",
    year: 2019,
    designs: ["online_experiment"],
    sampleTypes: ["students"],
    countries: ["US"],
    theories: [{ name: "Signaling Theory", role: "mentioned" }],
    analysisMethods: ["anova_ancova"],
    timeDesigns: ["cross_sectional"],
    cmbStatus: "harman_only",
    minN: 180,
    maxN: 180,
    gapType: "theoretical",
    domains: ["ethics", "branding"],
    constructs: ["Greenwashing", "Brand Loyalty"],
    outcomes: ["supported"],
    hasMatrix: false,
  }),
  makeItem({
    id: "c",
    title: "Social media engagement review",
    year: 2021,
    paperType: "systematic_review",
    designs: [],
    sampleTypes: [],
    countries: [],
    theories: [],
    analysisMethods: [],
    timeDesigns: [],
    cmbStatus: "none",
    minN: null,
    maxN: null,
    gapType: null,
    domains: ["social_media"],
    constructs: ["Customer Engagement"],
    outcomes: [],
    hasMatrix: false,
  }),
];

const q = (p: Record<string, string>) => parseDiscoveryQuery(p);
const ids = (p: Record<string, string>) => filterDiscovery(items, q(p)).map((i) => i.id);

describe("parseDiscoveryQuery & discoveryQueryString", () => {
  it("defaults to papers view when no A/B query is given, and paths when A or B is set", () => {
    expect(q({}).view).toBe("papers");
    expect(q({ a: "trust" }).view).toBe("paths");
    expect(q({ a: "trust", view: "scales" }).view).toBe("scales");
  });

  it("round-trips deep filters cleanly", () => {
    const query = q({
      view: "scales",
      q: "disclosure",
      domain: "social_media,ethics",
      ex_sample: "students",
      theory: "Persuasion Knowledge Model",
      theory_role: "hypothesis_derivation",
      method: "pls_sem",
      time: "time_lagged",
      cmb: "strict",
      min_n: "300",
      gap: "empirical",
      outcome: "not_supported",
    });
    const qs = discoveryQueryString(query);
    expect(parseDiscoveryQuery(Object.fromEntries(new URLSearchParams(qs)))).toEqual(query);
    expect(hasActiveDiscoveryFilters(query)).toBe(true);
    expect(hasActiveDiscoveryFilters(q({}))).toBe(false);
  });
});

describe("filterDiscovery (6-layer deep filtering)", () => {
  it("matches text across title, authors, theories and constructs without accents", () => {
    expect(ids({ q: "tran persuasion" })).toEqual(["a"]);
    expect(ids({ q: "greenwashing" })).toEqual(["b"]);
  });

  it("filters by SMM domain, theory + application role, analysis method, time design, and CMB", () => {
    expect(ids({ domain: "branding" })).toEqual(["b"]);
    expect(ids({ theory: "Signaling Theory", theory_role: "hypothesis_derivation" })).toEqual([]);
    expect(ids({ theory: "Persuasion Knowledge Model", theory_role: "hypothesis_derivation" })).toEqual(["a"]);
    expect(ids({ method: "pls_sem", time: "time_lagged", cmb: "strict" })).toEqual(["a"]);
    expect(ids({ cmb: "any" })).toEqual(["a", "b"]);
  });

  it("supports exclude facets (WoS-style) and sample size N range", () => {
    expect(ids({ ex_sample: "students" })).toEqual(["a", "c"]);
    expect(ids({ min_n: "250" })).toEqual(["a"]);
    expect(ids({ max_n: "200" })).toEqual(["b"]);
  });

  it("filters by gap type, hypothesis outcome, and marked ids", () => {
    expect(ids({ gap: "theoretical" })).toEqual(["b"]);
    expect(ids({ outcome: "not_supported" })).toEqual(["a"]);
    expect(ids({ ids: "a,c" })).toEqual(["a", "c"]);
  });
});

describe("discoveryFacetOptions", () => {
  it("computes contextual counts and flags selected/excluded values", () => {
    const opts = discoveryFacetOptions(items, q({ method: "pls_sem", ex_sample: "students" }), "methods");
    expect(opts.find((o) => o.value === "pls_sem")).toMatchObject({ count: 1, selected: true });
    expect(opts.find((o) => o.value === "anova_ancova")).toBeUndefined();
    const sampleOpts = discoveryFacetOptions(items, q({ ex_sample: "students" }), "samples");
    expect(sampleOpts.find((o) => o.value === "students")).toMatchObject({ excluded: true });
  });
});
