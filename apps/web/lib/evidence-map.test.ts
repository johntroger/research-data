import { describe, expect, it } from "vitest";
import type { ConceptDetail } from "./concepts";
import {
  buildEvidenceMap,
  buildEvidenceStudio,
  buildMetaforCsvRows,
  buildNomologicalGraph,
  buildPairInspection,
  cellKey,
  METAFOR_CSV_COLUMNS,
  supportShare,
} from "./evidence-map";
import type { Concept } from "./relations";

const concepts: Concept[] = [
  { id: "trust", canonical_name: "Brand Trust", aliases: [] },
  { id: "loyalty", canonical_name: "Loyalty", aliases: [] },
  { id: "quality", canonical_name: "Perceived Quality", aliases: [] },
];
const path = (paper: string, iv: string | null, dv: string | null, o: Record<string, string> = {}) => ({
  paper_id: paper, iv_construct_id: iv, dv_construct_id: dv, effect_type: "direct" as const, status: "supported" as const, badge: "auto_verified", ...o,
});

describe("buildEvidenceMap", () => {
  const map = buildEvidenceMap(
    [
      path("p1", "trust", "loyalty"),
      path("p2", "trust", "loyalty", { status: "not_supported" }),
      path("p2", "trust", "loyalty", { badge: "needs_attention" }),
      path("p3", "trust", "loyalty", { status: "not_hypothesized" }),
      path("p1", "quality", "trust"),
      path("p1", "trust", null),
      path("p1", "trust", "loyalty", { effect_type: "control" }),
    ] as never,
    concepts,
  );

  it("puts each pair with a direct test in one cell, with its papers and how the checked tests came out", () => {
    expect(map.cells.get(cellKey("trust", "loyalty"))).toMatchObject({ tests: 4, papers: 3, supported: 1, notSupported: 1, noHypothesis: 1, unchecked: 1 });
    expect(map.cells.get(cellKey("quality", "trust"))).toMatchObject({ tests: 1, papers: 1, supported: 1 });
    expect(map.filled).toBe(2);
  });

  it("leaves off tests with an end that has no canonical concept, and non-direct effects", () => {
    expect(map.placed).toBe(5);
    expect(map.notPlaced).toBe(1);
  });

  it("orders rows (independent variables) and columns (dependent variables) by number of tests", () => {
    expect(map.rows.map((c) => c.id)).toEqual(["trust", "quality"]);
    expect(map.cols.map((c) => c.id)).toEqual(["loyalty", "trust"]);
  });
});

describe("supportShare", () => {
  const cell = { iv: "a", dv: "b", tests: 0, papers: 0, supported: 0, notSupported: 0, mixed: 0, noHypothesis: 0, unchecked: 0 };
  it("is the share of supported among decided hypothesis tests, mixed counting half; null when none was decided", () => {
    expect(supportShare(cell)).toBeNull();
    expect(supportShare({ ...cell, supported: 3, notSupported: 1 })).toBe(0.75);
    expect(supportShare({ ...cell, supported: 1, mixed: 2 })).toBeCloseTo(2 / 3, 10);
    expect(supportShare({ ...cell, noHypothesis: 5, unchecked: 2 })).toBeNull();
  });
});

describe("buildEvidenceStudio & buildPairInspection (E.1)", () => {
  const studioConcepts: ConceptDetail[] = [
    { id: "smma", canonical_name: "Social Media Marketing Activities", definition: "D", source: "S", domain: "social_media", parent_construct_id: null, aliases: ["SMMA"] },
    { id: "smma_ent", canonical_name: "Entertainment", definition: "D", source: "S", domain: "social_media", parent_construct_id: "smma", aliases: [] },
    { id: "trust", canonical_name: "Brand Trust", definition: "D", source: "S", domain: "branding", parent_construct_id: null, aliases: [] },
    { id: "loyalty", canonical_name: "Loyalty", definition: "D", source: "S", domain: "consumer_behavior", parent_construct_id: null, aliases: [] },
    { id: "unused_eth", canonical_name: "Greenwashing Perception", definition: "D", source: "S", domain: "ethics", parent_construct_id: null, aliases: [] },
  ];

  const studioPath = (id: string, paper: string, iv: string, dv: string, overrides: Record<string, unknown> = {}) =>
    ({
      id,
      paper_id: paper,
      study_id: `${paper}-s1`,
      natural_key: id,
      hypothesis_code: "H1",
      iv_label_original: iv,
      dv_label_original: dv,
      iv_construct_id: iv,
      dv_construct_id: dv,
      mediator_labels: [],
      moderator_labels: [],
      mediator_ids: [],
      moderator_ids: [],
      model_covariates: ["Brand Image"],
      effect_type: "direct",
      estimate_type: "std_beta",
      estimate: 0.35,
      p_value: 0.001,
      p_reported_as: "< .001",
      status: "supported",
      observed_sign: "positive",
      significant: true,
      badge: "auto_verified",
      studies: { study_label: "Study 1", research_design: "survey", samples: { n: 250, sample_type: "consumer_panel", country_iso: ["VN"] } },
      papers: { title: "Paper", authors: [{ family: "Nguyen" }], year: 2024, journal: "JBR", citekey: "nguyen2024", apa_citation: null },
      evidence: { printed_page: "10", pdf_page_index: 9, table_or_figure: "Table 3" },
      ...overrides,
    }) as never;

  const samplePaths = [
    studioPath("p1", "paper1", "smma_ent", "trust"),
    studioPath("p2", "paper2", "trust", "loyalty", { status: "supported", observed_sign: "positive" }),
    studioPath("p3", "paper3", "trust", "loyalty", { status: "not_supported", observed_sign: "negative", estimate: -0.12 }),
    studioPath("p4", "paper4", "smma", "loyalty", { effect_type: "indirect", mediator_ids: ["trust"], mediator_labels: ["Brand Trust"] }),
  ];

  const sampleCorrs = [
    {
      id: "mx1",
      paper_id: "paper5",
      study_id: "paper5-s1",
      source_table: "Table 2",
      correlation_type: "pearson",
      n: 300,
      variables: [
        { name: "Brand Trust", construct_id: "trust" },
        { name: "Greenwashing Perception", construct_id: "unused_eth" },
      ],
      cells: [{ i: 1, j: 0, r: -0.42 }],
      printed_page: "7",
      pdf_page_index: 6,
      paperLabel: "Tran (2025)",
      studyLabel: "Study 1",
    },
  ];

  it("supports domain filters, rollupChildren, includeEmptyConcepts, and automatic 3-class gap detection", () => {
    const rolled = buildEvidenceStudio({
      concepts: studioConcepts,
      paths: samplePaths,
      correlations: sampleCorrs,
      filters: { layer: "direct", rollupChildren: true, includeEmptyConcepts: true },
    });

    // Entertainment -> Brand Trust rolls up into SMMA -> Brand Trust
    expect(rolled.rows.some((r) => r.id === "smma_ent")).toBe(false);
    expect(rolled.cells.get(cellKey("smma", "trust"))?.directTests).toBe(1);
    // Empty concept is visible on axes when includeEmptyConcepts=true
    expect(rolled.rows.some((r) => r.id === "unused_eth")).toBe(true);
    // Detects contested (trust->loyalty), missing_mechanism (trust->loyalty), and co_measured_no_path (trust<->unused_eth)
    expect(rolled.gaps.some((g) => g.kind === "contested_results" && g.ivId === "trust" && g.dvId === "loyalty")).toBe(true);
    expect(rolled.gaps.some((g) => g.kind === "missing_mechanism" && g.ivId === "trust" && g.dvId === "loyalty")).toBe(true);
    expect(rolled.gaps.some((g) => g.kind === "co_measured_no_path")).toBe(true);

    const ethicsIvOnly = buildEvidenceStudio({
      concepts: studioConcepts,
      paths: samplePaths,
      correlations: sampleCorrs,
      filters: { ivDomains: ["ethics"], includeEmptyConcepts: true },
    });
    expect(ethicsIvOnly.rows.map((r) => r.id)).toEqual(["unused_eth"]);
  });

  it("assembles PairInspection with separated estimate tables, Fisher's z correlation forest, and descriptive context", () => {
    const pair = buildPairInspection({
      ivId: "trust",
      dvId: "loyalty",
      concepts: studioConcepts,
      paths: samplePaths,
      correlations: [
        {
          ...sampleCorrs[0]!,
          variables: [
            { name: "Brand Trust", construct_id: "trust" },
            { name: "Loyalty", construct_id: "loyalty" },
          ],
          cells: [{ i: 1, j: 0, r: 0.55 }],
        },
      ],
      includeWarn: true,
    })!;

    expect(pair.directPaths).toHaveLength(2);
    expect(pair.byEstimateType[0]!.kind).toBe("std_beta");
    expect(pair.correlationForest.points).toHaveLength(1);
    expect(pair.correlationForest.points[0]!.r).toBe(0.55);
    expect(pair.correlationForest.drawable).toBe(false);
    expect(pair.summaryStats.supported).toBe(1);
    expect(pair.summaryStats.notSupported).toBe(1);
    expect(pair.contextBreakdown.byCountry[0]!.label).toBe("VN");
  });

  it("builds a layered Nomological Network graph and supports ego-network focus filtering", () => {
    const studio = buildEvidenceStudio({
      concepts: studioConcepts,
      paths: samplePaths,
      correlations: sampleCorrs,
      filters: { layer: "all" },
    });
    const full = buildNomologicalGraph(studio, { minTests: 1 });
    expect(full.nodes.length).toBeGreaterThanOrEqual(4);
    expect(full.edges.length).toBeGreaterThanOrEqual(3);
    const smmaNode = full.nodes.find((n) => n.id === "smma");
    const loyaltyNode = full.nodes.find((n) => n.id === "loyalty");
    expect(smmaNode?.tier).toBe("antecedent");
    expect(loyaltyNode?.tier).toBe("consequent");

    const focused = buildNomologicalGraph(studio, { focusId: "smma", maxHops: 1 });
    expect(focused.nodes.every((n) => n.id === "smma" || n.id === "loyalty")).toBe(true);
  });

  it("exports canonical correlation rows with Fisher's z and vi_z for metafor / JASP", () => {
    const rows = buildMetaforCsvRows({
      concepts: studioConcepts,
      correlations: sampleCorrs,
      releaseId: "2026.12.07-1",
    });
    expect(METAFOR_CSV_COLUMNS).toContain("fisher_z");
    expect(METAFOR_CSV_COLUMNS).toContain("vi_z");
    expect(rows).toHaveLength(1);
    const [ivId, , dvId, , , , , , nVal, rVal, fz, viz] = rows[0]!;
    expect(ivId).toBe("trust");
    expect(dvId).toBe("unused_eth");
    expect(nVal).toBe(300);
    expect(rVal).toBe(-0.42);
    expect(fz).toBeCloseTo(Math.atanh(-0.42), 5);
    expect(viz).toBeCloseTo(1 / 297, 5);
  });
});
