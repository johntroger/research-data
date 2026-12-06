import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import type { DiscoveryItem } from "./discovery";
import { buildMatrix, type MatrixPath } from "./matrix";
import { buildMatrixWorkbook } from "./matrix-excel";

const paper: DiscoveryItem = {
  id: "p1",
  title: "Ethicality and Brand Trust",
  authors: [{ family: "Tran" }],
  year: 2024,
  journal: "Journal of Business Ethics",
  journalQuartile: "Q1",
  doi: "10.1000/test",
  volume: null,
  issue: null,
  pages: null,
  pageCount: 16,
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
  minN: 420,
  maxN: 420,
  marketTypes: ["b2c"],
  gapType: "empirical",
  domains: ["ethics"],
  constructs: ["Ethicality", "Trust"],
  outcomes: ["supported"],
};

const pathRow: MatrixPath = {
  id: "r1",
  paper_id: "p1",
  study_id: "s1",
  natural_key: "study_1:h1",
  hypothesis_code: "H1",
  iv_label_original: "Ethicality",
  dv_label_original: "Trust",
  iv_construct_id: null,
  dv_construct_id: null,
  mediator_labels: [],
  moderator_labels: [],
  effect_type: "direct",
  estimate_type: "std_beta",
  estimate: 0.42,
  p_value: 0.001,
  p_reported_as: "< .001",
  status: "supported",
  observed_sign: "positive",
  significant: true,
  badge: "auto_verified",
  studies: { study_label: "Study 1", research_design: "survey" },
  papers: { title: paper.title, authors: paper.authors, year: paper.year, journal: paper.journal, citekey: null, apa_citation: null },
  evidence: { printed_page: "12", pdf_page_index: 3 },
};

describe("buildMatrixWorkbook", () => {
  it("writes 5 sheets (Synthesis Matrix, Studies & Rigor, Hypothesis Tests, Scales, Notes) with data", async () => {
    const rows = buildMatrix(
      ["p1"],
      [{ paper_id: "p1", theory_name_original: "Signaling Theory", application_role: "tested" }],
      [
        {
          paper_id: "p1",
          study_id: "s1",
          n: 420,
          country_iso: ["VN"],
          sample_type: "consumer_panel",
          market_type: "b2c",
          studies: { study_label: "Study 1", position: 1, research_design: "survey", time_design: "cross_sectional", analysis_method: ["pls_sem"], software: "SmartPLS", cmb_statistical: ["marker_variable"], cmb_weak_only: false },
        },
      ],
      [pathRow],
      "điều tiết",
      {
        measurements: [{ paper_id: "p1", construct_label_original: "Trust", canonical_name: "Brand Trust", scale_source: "Chaudhuri (2001)", n_items: 4, alpha: 0.9, cr: 0.92, ave: 0.74 }],
        summaries: [{ paper_id: "p1", research_question: "How does ethicality drive trust?", question_page_index: 0, question_match: "exact", findings: [{ text: "Positive effect.", quote: "...", pdf_page_index: 1, match: "exact" }] }],
        statementFields: [{ paper_id: "p1", natural_key: "limitation:1", value: "Single country." }],
      },
    );

    const bytes = await buildMatrixWorkbook({
      papers: [paper],
      rows,
      exportedAt: new Date("2026-12-06T12:00:00Z"),
      filters: "q=ethicality",
      provenance: "v1.0",
      lang: "vi",
      origin: "https://research-data-five.vercel.app",
    });

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(Buffer.from(bytes) as unknown as ArrayBuffer);
    expect(wb.worksheets.map((w) => w.name)).toEqual(["Synthesis Matrix", "Studies & Rigor", "Hypothesis Tests", "Scales", "Ghi chú"]);
    expect(wb.getWorksheet("Synthesis Matrix")!.rowCount).toBe(2);
    expect(wb.getWorksheet("Studies & Rigor")!.rowCount).toBe(2);
    expect(wb.getWorksheet("Hypothesis Tests")!.rowCount).toBe(2);
    expect(wb.getWorksheet("Scales")!.rowCount).toBe(2);
    expect(wb.getWorksheet("Hypothesis Tests")!.getRow(2).getCell(11).value).toBe("https://research-data-five.vercel.app/papers/p1?focus=study_1%3Ah1");
  });
});
