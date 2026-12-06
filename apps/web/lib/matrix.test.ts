import { describe, expect, it } from "vitest";
import type { DiscoveryItem } from "./discovery";
import {
  buildCrossTab,
  buildMatrix,
  canonicalTheoryChips,
  crossTabKey,
  filterMatrixByRelation,
  flattenMatrixStudies,
  groupMatrixPapers,
  outcomeOf,
  pathLine,
  sortMatrixPapers,
  theoryChips,
  type MatrixPath,
  type SampleRow,
} from "./matrix";
import { DEFAULT_QUERY } from "./relations";

const path = (o: Partial<MatrixPath>): MatrixPath => ({
  id: "p", paper_id: "A", study_id: "s1", natural_key: "study_1:path:h1", hypothesis_code: "H1", iv_label_original: "Trust", dv_label_original: "Loyalty",
  iv_construct_id: null, dv_construct_id: null, mediator_labels: [], moderator_labels: [], effect_type: "direct", estimate_type: "std_beta", estimate: 0.35,
  p_value: 0.001, p_reported_as: "< .001", status: "supported", observed_sign: "positive", significant: true, badge: "auto_verified", studies: { study_label: "Study 1", research_design: "survey" },
  papers: null, evidence: { printed_page: "1252", pdf_page_index: 3 }, ...o,
});

describe("outcomeOf", () => {
  it("counts only verified hypothesis tests and shows the rest as unchecked", () => {
    const o = outcomeOf([
      path({}),
      path({ id: "2", status: "not_supported" }),
      path({ id: "3", status: "partially_supported" }),
      path({ id: "4", badge: "needs_attention" }),
      path({ id: "5", status: "not_hypothesized" }),
      path({ id: "6", effect_type: "control" }),
    ]);
    expect(o).toEqual({ supported: 1, notSupported: 1, mixed: 1, unchecked: 1 });
  });
});

describe("theoryChips", () => {
  it("puts theories the paper leans on first, drops duplicates, capitalises plain names", () => {
    const chips = theoryChips([
      { paper_id: "A", theory_name_original: "signaling theory", application_role: "mentioned" },
      { paper_id: "A", theory_name_original: "Social Exchange Theory", application_role: "tested" },
      { paper_id: "A", theory_name_original: "Signaling Theory", application_role: "framing" },
      { paper_id: "A", theory_name_original: "attribution theory", application_role: "framing" },
      { paper_id: "A", theory_name_original: "TPB", application_role: "extended" },
    ]);
    expect(chips.map((c) => c.name)).toEqual(["Social Exchange Theory", "TPB", "Signaling Theory"]);
  });
});

describe("pathLine", () => {
  it("writes the statistic in APA style with the confidence interval", () => {
    const l = pathLine(path({ ci_low: 0.2, ci_high: 0.5, r2_dv: 0.41 }));
    expect(l.statistic).toBe("β = .35, CI [.20, .50], p < .001"); // the level of the CI is not recorded, so it is not named
    expect(l.r2).toBe("R² = .41");
    expect(l.relation).toBe("Trust → Loyalty");
  });
  it("names the mediators and moderators", () => {
    expect(pathLine(path({ mediator_labels: ["Gratitude"] })).relation).toBe("Trust → Gratitude → Loyalty");
    expect(pathLine(path({ moderator_labels: ["Age"] })).relation).toBe("Trust (điều tiết: Age) → Loyalty");
  });
});

describe("buildMatrix", () => {
  const sample = (o: Partial<SampleRow>): SampleRow => ({ paper_id: "A", study_id: "s1", n: 412, country_iso: ["US"], sample_type: "mturk", studies: { study_label: "Study 1", position: 1, research_design: "survey" }, ...o });
  it("groups paths under their study, in study order, without control paths", () => {
    const m = buildMatrix(["A", "B"], [], [sample({}), sample({ study_id: "s2", n: 120, studies: { study_label: "Study 2", position: 2, research_design: "online_experiment" } })], [
      path({ study_id: "s2", id: "x", studies: { study_label: "Study 2", research_design: "online_experiment" } }),
      path({ id: "y" }),
      path({ id: "z", effect_type: "control" }),
    ]);
    const a = m.get("A")!;
    expect(a.studies.map((s) => [s.label, s.n, s.lines.length])).toEqual([["Study 1", 412, 1], ["Study 2", 120, 1]]);
    expect(m.get("B")).toMatchObject({ studies: [], theories: [], totalN: 0 });
  });

  it("enriches rows with canonical theories, constructs, scales, verified summaries and statements", () => {
    const m = buildMatrix(
      ["A"],
      [
        { paper_id: "A", theory_name_original: "signaling theory", application_role: "mentioned" },
        { paper_id: "A", theory_name_original: "sor", application_role: "tested" },
      ],
      [
        sample({
          n: 300,
          market_type: "b2c",
          studies: {
            study_label: "Study 1",
            position: 1,
            research_design: "survey",
            time_design: "time_lagged",
            analysis_method: ["pls_sem"],
            software: "SmartPLS 4",
            cmb_statistical: ["marker_variable"],
            cmb_weak_only: false,
          },
        }),
      ],
      [
        path({ iv_label_original: "Brand Ethics", mediator_labels: ["Brand Trust"], dv_label_original: "Loyalty" }),
        path({ id: "c", effect_type: "control", iv_label_original: "Age", dv_label_original: "Loyalty" }),
      ],
      "moderator",
      {
        measurements: [
          { paper_id: "A", construct_label_original: "Brand Trust", canonical_name: "Brand Trust", scale_source: "Chaudhuri & Holbrook (2001)", n_items: 4, alpha: 0.89, cr: 0.91, ave: 0.72 },
          { paper_id: "A", construct_label_original: "Brand Trust", canonical_name: "Brand Trust", scale_source: "Chaudhuri & Holbrook (2001)", n_items: 4, alpha: 0.89, cr: 0.91, ave: 0.72 },
        ],
        summaries: [
          {
            paper_id: "A",
            research_question: "How does brand ethics drive loyalty?",
            question_page_index: 1,
            question_match: "exact",
            findings: [
              { text: "Ethics builds trust.", quote: "...", pdf_page_index: 2, match: "fuzzy" },
              { text: "Unmatched claim.", quote: "...", pdf_page_index: 2, match: "not_found" },
            ],
          },
        ],
        statementFields: [
          { paper_id: "A", natural_key: "limitation:2", value: "Cross-sectional sample." },
          { paper_id: "A", natural_key: "limitation:1", value: "Single country." },
          { paper_id: "A", natural_key: "future_direction:1", value: "Test longitudinal design." },
        ],
      },
    );
    const a = m.get("A")!;
    expect(a.coreTheories).toEqual([{ name: "Stimulus–Organism–Response (S-O-R)", role: "tested" }]);
    expect(a.mentionedTheoriesCount).toBe(1);
    expect(a.totalN).toBe(300);
    expect(a.studies[0]).toMatchObject({ timeDesign: "time_lagged", analysisMethods: ["pls_sem"], software: "SmartPLS 4", cmbWeakOnly: false, marketType: "b2c" });
    expect(a.constructs).toEqual({ ivs: ["Brand Ethics"], mediators: ["Brand Trust"], moderators: [], dvs: ["Loyalty"] });
    expect(a.scales).toHaveLength(1);
    expect(a.researchQuestion).toBe("How does brand ethics drive loyalty?");
    expect(a.keyFindings).toEqual(["Ethics builds trust."]);
    expect(a.statements.limitations).toEqual(["Single country.", "Cross-sectional sample."]);
    expect(a.statements.future).toEqual(["Test longitudinal design."]);
  });
});

describe("canonicalTheoryChips", () => {
  it("normalizes variants, excludes mentioned by default and deduplicates", () => {
    const chips = canonicalTheoryChips([
      { paper_id: "A", theory_name_original: "Signaling", application_role: "mentioned" },
      { paper_id: "A", theory_name_original: "signalling theory", application_role: "framing" },
      { paper_id: "A", theory_name_original: "Signaling Theory", application_role: "tested", theories: { canonical_name: "Signaling Theory" } },
    ]);
    expect(chips).toEqual([{ name: "Signaling Theory", role: "tested" }]);
  });
});

const item = (o: Partial<DiscoveryItem>): DiscoveryItem => ({
  id: "A",
  title: "Paper A",
  authors: [{ family: "Tran" }],
  year: 2024,
  journal: "JBR",
  doi: null,
  volume: null,
  issue: null,
  pages: null,
  pageCount: 14,
  paperType: "empirical_quant",
  designs: ["survey"],
  sampleTypes: ["consumer_panel"],
  countries: ["VN"],
  hasMatrix: true,
  verified: 90,
  attention: 5,
  interpreted: 5,
  theories: [{ name: "Signaling Theory", role: "tested" }],
  analysisMethods: ["pls_sem"],
  timeDesigns: ["cross_sectional"],
  cmbStatus: "strict",
  minN: 400,
  maxN: 400,
  marketTypes: ["b2c"],
  gapType: "empirical",
  domains: ["ethics", "branding"],
  constructs: ["Trust", "Loyalty"],
  outcomes: ["supported"],
  ...o,
});

describe("M.1 matrix helpers (flatten, relation filter, sort, group, cross-tab)", () => {
  const sample = (o: Partial<SampleRow>): SampleRow => ({ paper_id: "A", study_id: "s1", n: 400, country_iso: ["VN"], sample_type: "consumer_panel", studies: { study_label: "Study 1", position: 1, research_design: "survey" }, ...o });
  const papers = [
    item({ id: "A", year: 2024, authors: [{ family: "Tran" }], domains: ["ethics", "branding"], countries: ["VN"], gapType: "empirical" }),
    item({ id: "B", year: 2021, authors: [{ family: "Alpha" }], domains: ["social_media"], designs: ["lab_experiment"], countries: ["US"], gapType: "theoretical", verified: 50, attention: 50, interpreted: 0 }),
  ];
  const m = buildMatrix(
    ["A", "B"],
    [
      { paper_id: "A", theory_name_original: "Signaling Theory", application_role: "tested" },
      { paper_id: "B", theory_name_original: "Attribution Theory", application_role: "framing" },
    ],
    [sample({ paper_id: "A", study_id: "s1", n: 200 }), sample({ paper_id: "A", study_id: "s2", n: 250, studies: { study_label: "Study 2", position: 2, research_design: "online_experiment" } })],
    [
      path({ id: "p1", paper_id: "A", study_id: "s1", iv_label_original: "Ethicality", dv_label_original: "Trust", status: "supported" }),
      path({ id: "p2", paper_id: "A", study_id: "s2", iv_label_original: "Trust", dv_label_original: "Loyalty", status: "not_supported" }),
    ],
  );

  it("flattens multi-study papers into study rows while keeping conceptual papers as 1 row", () => {
    const flat = flattenMatrixStudies(papers, m);
    expect(flat.map((r) => `${r.paper.id}:${r.study?.label ?? "conceptual"}`)).toEqual(["A:Study 1", "A:Study 2", "B:conceptual"]);
    expect(flat[0]!.outcome.supported).toBe(1);
    expect(flat[1]!.outcome.notSupported).toBe(1);
  });

  it("filters matrix papers by Variable A -> Variable B query", () => {
    const paths = [
      path({ id: "p1", paper_id: "A", study_id: "s1", iv_label_original: "Brand Ethicality", dv_label_original: "Brand Trust" }),
      path({ id: "p2", paper_id: "B", study_id: "s3", iv_label_original: "Price", dv_label_original: "Satisfaction" }),
    ];
    const res = filterMatrixByRelation(papers, paths, [], { ...DEFAULT_QUERY, a: "ethicality", b: "trust" });
    expect(res.papers.map((p) => p.id)).toEqual(["A"]);
    expect(res.matchedPathsByPaper.get("A")?.map((x) => x.id)).toEqual(["p1"]);
  });

  it("sorts and groups papers cleanly", () => {
    expect(sortMatrixPapers(papers, m, "n", "desc").map((p) => p.id)).toEqual(["A", "B"]);
    expect(sortMatrixPapers(papers, m, "year", "asc").map((p) => p.id)).toEqual(["B", "A"]);
    const grouped = groupMatrixPapers(papers, m, "gap", {
      unknown: "Khác",
      formatDesign: (d) => d,
      formatCountry: (c) => c,
      formatGap: (g) => `gap:${g}`,
    });
    expect(grouped.map((g) => g.label)).toEqual(["gap:empirical", "gap:theoretical"]);
  });

  it("builds 2D Cross-Tab Gap Matrix across any two axes", () => {
    const ct = buildCrossTab(papers, m, "theory", "domain", "Chưa rõ");
    expect(ct.rows.map((r) => r.key)).toEqual(["Attribution Theory", "Signaling Theory"]);
    expect(ct.cols.map((c) => c.key)).toEqual(["branding", "ethics", "social_media"]);
    expect(ct.cells.get(crossTabKey("Signaling Theory", "ethics"))).toMatchObject({ count: 1, paperIds: ["A"], supported: 1, notSupported: 1 });
    expect(ct.cells.get(crossTabKey("Attribution Theory", "ethics"))).toBeUndefined();
  });
});
