import { CANONICAL_CONSTRUCTS, RETIRED_ALIASES } from "@research-data/schema";
import { describe, expect, it } from "vitest";
import {
  CONCEPT_RETIRED_ALIASES,
  CONCEPT_VI_SUBTITLES,
  buildConceptDossier,
  conceptViSubtitle,
  filterScalesByRelation,
  summariseConcepts,
  summariseUnmappedVariables,
  type ConceptDetail,
} from "./concepts";
import type { ScaleRow } from "./discovery";
import { DEFAULT_QUERY, matchedConcepts, suggestions, type Concept, type PathRow } from "./relations";

const concepts: ConceptDetail[] = [
  { id: "brand_trust", canonical_name: "Brand Trust", aliases: ["Customer Trust"], definition: "d", source: "Chaudhuri & Holbrook (2001)", domain: "branding", parent_construct_id: null },
  { id: "loyalty", canonical_name: "Loyalty", aliases: [], definition: "d", source: "Oliver (1999)", domain: "consumer_behavior", parent_construct_id: null },
  { id: "unused", canonical_name: "Unused Concept", aliases: [], definition: "d", source: "s (2000)", domain: "ethics", parent_construct_id: null },
];

const row = (paper: string, iv: string, ivId: string | null, dv: string, dvId: string | null) => ({
  paper_id: paper,
  iv_label_original: iv,
  iv_construct_id: ivId,
  dv_label_original: dv,
  dv_construct_id: dvId,
});

const fullPath = (overrides: Partial<PathRow>): PathRow => ({
  id: "path-1",
  paper_id: "p1",
  study_id: "s1",
  natural_key: "nk-1",
  hypothesis_code: "H1",
  iv_label_original: "Brand Trust",
  dv_label_original: "Loyalty",
  iv_construct_id: "brand_trust",
  dv_construct_id: "loyalty",
  mediator_labels: [],
  moderator_labels: [],
  mediator_ids: [],
  moderator_ids: [],
  effect_type: "direct",
  estimate_type: "std_beta",
  estimate: 0.42,
  p_value: 0.001,
  p_reported_as: "< .001",
  status: "supported",
  observed_sign: "positive",
  significant: true,
  badge: "auto_verified",
  studies: { study_label: "Study 1", research_design: "survey", samples: { n: 300 } },
  papers: { title: "Paper 1", authors: [{ family: "Nguyen" }], year: 2024, journal: "JBR", citekey: "n24", apa_citation: null },
  evidence: { printed_page: "12", pdf_page_index: 11, table_or_figure: "Table 2" },
  ...overrides,
});

const scaleRow = (overrides: Partial<ScaleRow>): ScaleRow => ({
  id: "sc-1",
  paperId: "p1",
  studyId: "s1",
  naturalKey: "m-1",
  constructOriginal: "Brand trust",
  canonicalConstructId: "brand_trust",
  canonicalName: "Brand Trust",
  domain: "branding",
  definition: "Willingness to rely on a brand.",
  scaleSource: "Chaudhuri & Holbrook (2001)",
  adapted: false,
  nItems: 4,
  items: ["I trust this brand.", "I rely on this brand."],
  scaleType: "reflective",
  order: "first",
  alpha: 0.89,
  cr: 0.91,
  ave: 0.72,
  htmtMax: 0.65,
  badge: "auto_verified",
  printedPage: "8",
  pdfPageIndex: 7,
  ...overrides,
});

describe("CONCEPT_VI_SUBTITLES", () => {
  it("provides a short Vietnamese subtitle for every one of the 41 canonical constructs", () => {
    expect(CANONICAL_CONSTRUCTS).toHaveLength(41);
    for (const c of CANONICAL_CONSTRUCTS) {
      const sub = conceptViSubtitle(c.id);
      expect(sub, `missing Vietnamese subtitle for ${c.id}`).toBeTruthy();
      expect(Object.keys(CONCEPT_VI_SUBTITLES)).toContain(c.id);
    }
  });

  it("keeps CONCEPT_RETIRED_ALIASES in sync with @research-data/schema", () => {
    expect(CONCEPT_RETIRED_ALIASES).toEqual(RETIRED_ALIASES);
  });
});

describe("summariseConcepts", () => {
  const rows = [
    row("p1", "Brand trust", "brand_trust", "Loyalty", "loyalty"),
    row("p2", "Customer trust", "brand_trust", "Loyalty", "loyalty"),
    row("p2", "customer trust", "brand_trust", "Something", null),
    row("p3", "Price", null, "Quality", null),
  ];

  it("counts tests and papers per concept and lists the names the authors used, most used first (case folded)", () => {
    const list = summariseConcepts(concepts, rows);
    const trust = list.find((c) => c.id === "brand_trust")!;
    expect(trust).toMatchObject({ tests: 3, papers: 2, domain: "branding", viSubtitle: "Niềm tin thương hiệu" });
    expect(trust.usedNames).toEqual([{ label: "customer trust", n: 2 }, { label: "brand trust", n: 1 }]);
    expect(trust.roles).toEqual({ iv: 3, dv: 0, med: 0, mod: 0 });
    expect(trust.retiredAliases.some((r) => r.alias === "Consumer Trust")).toBe(true);
    expect(list.find((c) => c.id === "unused")).toMatchObject({ tests: 0, papers: 0, usedNames: [] });
  });

  it("orders by number of tests, then name", () => {
    expect(summariseConcepts(concepts, rows).map((c) => c.id)).toEqual(["brand_trust", "loyalty", "unused"]);
  });

  it("counts a test once for a concept that is both of its ends", () => {
    const list = summariseConcepts(concepts, [row("p1", "Trust", "brand_trust", "Customer trust", "brand_trust")]);
    expect(list.find((c) => c.id === "brand_trust")!.tests).toBe(1);
  });

  it("excludes control paths, counts verified tests, med/mod roles, and aggregates scale stats", () => {
    const richRows = [
      { ...row("p1", "Transparency", null, "Loyalty", "loyalty"), effect_type: "direct" as const, badge: "auto_verified", mediator_ids: ["brand_trust"], moderator_ids: [] },
      { ...row("p2", "Brand trust", "brand_trust", "Loyalty", "loyalty"), effect_type: "direct" as const, badge: "needs_attention", mediator_ids: [], moderator_ids: ["brand_trust"] },
      { ...row("p3", "Age", null, "Brand trust", "brand_trust"), effect_type: "control" as const, badge: "auto_verified" },
    ];
    const scales = [
      scaleRow({ paperId: "p1", alpha: 0.85, scaleType: "reflective" }),
      scaleRow({ id: "sc-2", paperId: "p2", alpha: 0.93, scaleType: "reflective" }),
    ];
    const list = summariseConcepts(concepts, richRows, scales);
    const trust = list.find((c) => c.id === "brand_trust")!;
    expect(trust.tests).toBe(2);
    expect(trust.verifiedTests).toBe(1);
    expect(trust.roles).toEqual({ iv: 1, dv: 0, med: 1, mod: 1 });
    expect(trust.scales).toEqual({ count: 2, papers: 2, alphaMin: 0.85, alphaMax: 0.93, scaleTypes: ["reflective"] });
  });
});

describe("summariseUnmappedVariables", () => {
  it("groups unmapped variable labels across paths and scales, excludes controls, and links related canonical concepts", () => {
    const unmappedRows = [
      { ...row("p1", "Green trust", null, "Loyalty", "loyalty"), effect_type: "direct" as const, badge: "auto_verified" },
      { ...row("p2", "green trust", null, "Green Purchase", null), effect_type: "direct" as const, badge: "needs_attention" },
      { ...row("p3", "Age", null, "Loyalty", "loyalty"), effect_type: "control" as const, badge: "auto_verified" },
    ];
    const unmappedScales = [
      scaleRow({ paperId: "p1", constructOriginal: "Green Trust", canonicalConstructId: null, canonicalName: null }),
    ];
    const res = summariseUnmappedVariables(concepts, unmappedRows, unmappedScales);
    const greenTrust = res.find((u) => u.key === "green trust")!;
    expect(greenTrust).toBeDefined();
    expect(greenTrust.tests).toBe(2);
    expect(greenTrust.verifiedTests).toBe(1);
    expect(greenTrust.scaleCount).toBe(1);
    expect(greenTrust.papers).toBe(2);
    expect(new Set(greenTrust.variants)).toEqual(new Set(["Green trust", "green trust", "Green Trust"]));
    expect(greenTrust.relatedConcepts.map((c) => c.id)).toContain("brand_trust");
    expect(res.find((u) => u.key === "age")).toBeUndefined();
  });
});

describe("buildConceptDossier", () => {
  const hierarchy: ConceptDetail[] = [
    ...concepts,
    { id: "smma", canonical_name: "Social Media Marketing Activities", aliases: ["SMMA"], definition: "d", source: "Kim & Ko (2012)", domain: "social_media", parent_construct_id: null },
    { id: "smma_ent", canonical_name: "Entertainment (SMMA)", aliases: [], definition: "d", source: "Kim & Ko (2012)", domain: "social_media", parent_construct_id: "smma" },
  ];

  it("returns null when concept id does not exist", () => {
    expect(buildConceptDossier({ conceptId: "unknown", concepts: hierarchy, paths: [], scales: [] })).toBeNull();
  });

  it("builds 3-column nomological network, scale warnings, theories, correlations, and condition cells", () => {
    const paths: PathRow[] = [
      fullPath({ id: "p-ant", paper_id: "p1", iv_label_original: "CSR", iv_construct_id: null, dv_label_original: "Brand Trust", dv_construct_id: "brand_trust" }),
      fullPath({ id: "p-con", paper_id: "p1", iv_label_original: "Brand Trust", iv_construct_id: "brand_trust", dv_label_original: "Loyalty", dv_construct_id: "loyalty" }),
      fullPath({ id: "p-med", paper_id: "p2", iv_label_original: "CSR", iv_construct_id: null, dv_label_original: "Loyalty", dv_construct_id: "loyalty", effect_type: "indirect", mediator_ids: ["brand_trust"], mediator_labels: ["Brand Trust"] }),
      fullPath({ id: "p-ctrl", paper_id: "p3", iv_label_original: "Age", iv_construct_id: null, dv_label_original: "Brand Trust", dv_construct_id: "brand_trust", effect_type: "control" }),
    ];
    const scales = [
      scaleRow({ id: "s1", paperId: "p1", nItems: 3, scaleType: "reflective" }),
      scaleRow({ id: "s2", paperId: "p2", nItems: 7, scaleType: "formative" }),
    ];
    const dossier = buildConceptDossier({
      conceptId: "brand_trust",
      concepts: hierarchy,
      paths,
      scales,
      theories: [
        { paper_id: "p1", theory_name: "Commitment–Trust Theory", application_role: "tested" },
        { paper_id: "p1", theory_name: "Signaling Theory", application_role: "mentioned" },
      ],
      correlations: [
        {
          id: "mx-1",
          paper_id: "p1",
          study_id: "s1",
          source_table: "Table 3",
          n: 300,
          variables: [{ name: "Brand Trust", construct_id: "brand_trust" }, { name: "Loyalty", construct_id: "loyalty" }],
          descriptives: [{ variable_index: 0, mean: 4.1, sd: 0.7, alpha: 0.89, cr: 0.91, ave: 0.72 }],
          cells: [{ i: 1, j: 0, r: 0.64 }],
          printed_page: "10",
          pdf_page_index: 9,
        },
      ],
      conditionCells: [
        {
          id: "cc-1",
          paperId: "p2",
          studyId: "s1",
          naturalKey: "cc-1",
          conditionLabel: "High Transparency",
          dvLabelOriginal: "Brand Trust",
          dvConstructId: "brand_trust",
          mean: 5.4,
          sd: 0.9,
          se: null,
          n: 120,
          testStatType: "F",
          testStatValue: 12.4,
          pValue: 0.001,
          pReportedAs: "< .001",
          effectSizeReported: 0.08,
          effectSizeType: "partial_eta_squared",
          badge: "auto_verified",
          printedPage: "14",
          pdfPageIndex: 13,
        },
      ],
    })!;

    expect(dossier.antecedents).toHaveLength(1);
    expect(dossier.antecedents[0]!.targetLabel).toBe("CSR");
    expect(dossier.consequents).toHaveLength(1);
    expect(dossier.consequents[0]!.targetId).toBe("loyalty");
    expect(dossier.mediatorsAndModerators).toHaveLength(1);
    expect(dossier.measurementWarnings).toEqual(["mixed_scale_type", "item_count_spread"]);
    expect(dossier.theories.map((t) => t.name)).toEqual(["Commitment–Trust Theory"]);
    expect(dossier.correlations[0]!.correlations).toEqual([{ withVariable: "Loyalty", withConstructId: "loyalty", r: 0.64 }]);
    expect(dossier.conditionCells).toHaveLength(1);
  });

  it("optionally aggregates child constructs for higher-order concepts", () => {
    const paths = [
      fullPath({ id: "p-child", paper_id: "p1", iv_label_original: "Entertainment", iv_construct_id: "smma_ent", dv_label_original: "Brand Trust", dv_construct_id: "brand_trust" }),
    ];
    const withoutChildren = buildConceptDossier({ conceptId: "smma", concepts: hierarchy, paths, scales: [], includeChildren: false })!;
    const withChildren = buildConceptDossier({ conceptId: "smma", concepts: hierarchy, paths, scales: [], includeChildren: true })!;
    expect(withoutChildren.consequents).toHaveLength(0);
    expect(withChildren.consequents).toHaveLength(1);
    expect(withChildren.consequents[0]!.targetId).toBe("brand_trust");
  });
});

describe("matchedConcepts and suggestions", () => {
  const list: Concept[] = concepts;
  it("says which canonical concepts the typed names stand for, only when equivalent names are on", () => {
    const found = matchedConcepts({ ...DEFAULT_QUERY, a: "customer trust" }, list);
    expect(found).toEqual([{ term: "customer trust", concepts: [list[0]] }]);
    expect(matchedConcepts({ ...DEFAULT_QUERY, a: "customer trust", equiv: false }, list)).toEqual([]);
    expect(matchedConcepts({ ...DEFAULT_QUERY, a: "price" }, list)).toEqual([]);
  });

  it("suggests canonical names first and then the other names", () => {
    const names = suggestions([], list);
    expect(names.slice(0, 3)).toEqual(["Brand Trust", "Loyalty", "Unused Concept"]);
    expect(names).toContain("Customer Trust");
  });
});

describe("filterScalesByRelation", () => {
  it("filters scales by canonical concept / alias / original label when ?a= or ?b= is set", () => {
    const all = [
      scaleRow({ id: "s1", canonicalConstructId: "brand_trust", canonicalName: "Brand Trust", constructOriginal: "Customer trust" }),
      scaleRow({ id: "s2", canonicalConstructId: "loyalty", canonicalName: "Loyalty", constructOriginal: "Brand loyalty" }),
    ];
    expect(filterScalesByRelation(all, concepts, { ...DEFAULT_QUERY, a: "Brand Trust" }).map((s) => s.id)).toEqual(["s1"]);
    expect(filterScalesByRelation(all, concepts, { ...DEFAULT_QUERY, a: "Customer Trust" }).map((s) => s.id)).toEqual(["s1"]);
    expect(filterScalesByRelation(all, concepts, DEFAULT_QUERY)).toHaveLength(2);
  });
});
