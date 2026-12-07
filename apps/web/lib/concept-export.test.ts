import { describe, expect, it } from "vitest";
import { buildConceptWorkbook, conceptWordSpec } from "./concept-export";
import { buildConceptDossier, type ConceptDetail } from "./concepts";
import type { ScaleRow } from "./discovery";
import type { PathRow } from "./relations";
import { apaDocument } from "./word-export";

const concepts: ConceptDetail[] = [
  { id: "brand_trust", canonical_name: "Brand Trust", aliases: ["Customer Trust"], definition: "Willingness to rely on a brand.", source: "Chaudhuri & Holbrook (2001)", domain: "branding", parent_construct_id: null },
  { id: "loyalty", canonical_name: "Loyalty", aliases: [], definition: "Commitment to rebuy.", source: "Oliver (1999)", domain: "consumer_behavior", parent_construct_id: null },
];

const paths: PathRow[] = [
  {
    id: "p1",
    paper_id: "paper-1",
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
    estimate: 0.45,
    p_value: 0.001,
    p_reported_as: "< .001",
    status: "supported",
    observed_sign: "positive",
    significant: true,
    badge: "auto_verified",
    studies: { study_label: "Study 1", research_design: "survey", samples: { n: 250 } },
    papers: { title: "Paper 1", authors: [{ family: "Nguyen" }], year: 2024, journal: "JBR", citekey: "n24", apa_citation: null },
    evidence: { printed_page: "10", pdf_page_index: 9, table_or_figure: "Table 2" },
  },
];

const scales: ScaleRow[] = [
  {
    id: "sc-1",
    paperId: "paper-1",
    studyId: "s1",
    naturalKey: "m-1",
    constructOriginal: "Brand trust",
    canonicalConstructId: "brand_trust",
    canonicalName: "Brand Trust",
    domain: "branding",
    definition: "Trust in the brand.",
    scaleSource: "Chaudhuri & Holbrook (2001)",
    adapted: false,
    nItems: 4,
    items: ["I trust this brand.", "I rely on this brand."],
    scaleType: "reflective",
    order: "first",
    alpha: 0.9,
    cr: 0.92,
    ave: 0.74,
    htmtMax: 0.6,
    badge: "auto_verified",
    printedPage: "7",
    pdfPageIndex: 6,
  },
];

describe("concept-export", () => {
  const dossier = buildConceptDossier({ conceptId: "brand_trust", concepts, paths, scales })!;
  const citations = new Map([["paper-1", "Nguyen (2024)"]]);

  it("builds an APA 7 Word document with scales and nomological tables", async () => {
    const spec = conceptWordSpec(dossier, citations, new Date("2026-12-07T00:00:00Z"), "Release 2026.10.25", "vi");
    expect(spec.tables).toHaveLength(2);
    expect(spec.tables[0]!.rows[0]![0]).toBe("Nguyen (2024)");
    expect(spec.tables[1]!.rows[0]![1]).toContain("Brand Trust → Loyalty");
    const bytes = await apaDocument(spec);
    expect(bytes.byteLength).toBeGreaterThan(1000);
    expect(bytes[0]).toBe(0x50); // PK zip header
    expect(bytes[1]).toBe(0x4b);
  });

  it("builds a 4-sheet Excel workbook with items[] and nomological paths", async () => {
    const bytes = await buildConceptWorkbook({
      dossier,
      paperCitations: citations,
      exportedAt: new Date("2026-12-07T00:00:00Z"),
      provenance: "Release 2026.10.25",
      lang: "en",
      origin: "https://research-data-five.vercel.app",
    });
    expect(bytes.byteLength).toBeGreaterThan(2000);
    expect(bytes[0]).toBe(0x50);
    expect(bytes[1]).toBe(0x4b);
  });
});
