/**
 * Word (APA 7) and 4-sheet Excel exports for a single Construct Dossier (/concepts/[id], step C.3).
 * Pure, no I/O.
 */
import ExcelJS from "exceljs";
import type { ConceptDossier, RelationBranch } from "./concepts";
import { makeT } from "./i18n";
import { label } from "./labels";
import { formatP, formatStats, paperLabel, type PathRow } from "./relations";
import { DISCLAIMER } from "./relations-export";
import type { WordSpec } from "./word-export";

type Lang = "vi" | "en";

function branchRows(
  branches: RelationBranch[],
  roleLabel: string,
  direction: "ant" | "con",
  conceptName: string,
): string[][] {
  return branches.map((b) => [
    roleLabel,
    direction === "ant" ? `${b.targetLabel} → ${conceptName}` : `${conceptName} → ${b.targetLabel}`,
    String(b.papers),
    String(b.tests),
    String(b.verifiedTests),
    `✓ ${b.supported} / ✗ ${b.notSupported} / ◐ ${b.mixed} / ○ ${b.noHypothesis}`,
    `＋ ${b.positive} / － ${b.negative} / ∅ ${b.nonSignificant}`,
  ]);
}

/** Word APA 7 spec with Table 1 (Definitions & Scales) and Table 2 (Nomological Network). */
export function conceptWordSpec(
  dossier: ConceptDossier,
  paperCitations: Map<string, string>,
  exportedAt: Date,
  provenance: string,
  lang: Lang = "vi",
): WordSpec {
  const t = makeT(lang);
  const c = dossier.concept;
  const date = exportedAt.toISOString().slice(0, 10);

  const scaleRows = dossier.scales.map((sc) => [
    paperCitations.get(sc.paperId) ?? sc.paperId,
    sc.constructOriginal,
    sc.definition ?? "—",
    [sc.scaleSource ?? "—", sc.adapted === null ? "" : sc.adapted ? "(Adapted)" : "(Adopted)"].filter(Boolean).join(" "),
    [
      sc.nItems !== null ? `${sc.nItems} items` : null,
      sc.scaleType ?? null,
      sc.order === "higher" ? "Higher-order" : null,
    ]
      .filter(Boolean)
      .join(", ") || "—",
    [
      sc.alpha !== null ? `α=${sc.alpha}` : null,
      sc.cr !== null ? `CR=${sc.cr}` : null,
      sc.ave !== null ? `AVE=${sc.ave}` : null,
      sc.htmtMax !== null ? `HTMT=${sc.htmtMax}` : null,
    ]
      .filter(Boolean)
      .join(", ") || "—",
    sc.printedPage ?? (sc.pdfPageIndex !== null ? `PDF ${sc.pdfPageIndex + 1}` : "—"),
    label(t, "badge", sc.badge),
  ]);

  const nomoRows = [
    ...branchRows(dossier.antecedents, lang === "vi" ? "Tiền tố" : "Antecedent", "ant", c.canonical_name),
    ...branchRows(dossier.consequents, lang === "vi" ? "Hệ quả" : "Consequent", "con", c.canonical_name),
  ];

  const tables = [
    {
      title: `${c.canonical_name}: ${lang === "vi" ? "Tổng hợp Định nghĩa gốc & Thang đo trong kho" : "Definitions and Measurement Scales in Repository"}`,
      columns:
        lang === "vi"
          ? ["Bài báo", "Tên biến gốc", "Định nghĩa gốc", "Nguồn thang đo", "Cấu trúc", "Độ tin cậy", "Trang", "Huy hiệu"]
          : ["Paper", "Author label", "Original definition", "Scale source", "Structure", "Reliability", "Page", "Badge"],
      rows: scaleRows.length > 0 ? scaleRows : [[lang === "vi" ? "Chưa có thang đo gắn với khái niệm này" : "No scales linked yet", "", "", "", "", "", "", ""]],
      widths: [14, 12, 24, 15, 10, 12, 6, 7],
      note: `${c.canonical_name} — ${c.canonical_name}: ${c.definition} (${c.source}). ${provenance || date}.`,
    },
    {
      title: `${c.canonical_name}: ${lang === "vi" ? "Mạng quan hệ Định danh (Tiền tố & Hệ quả)" : "Nomological Network (Antecedents & Consequents)"}`,
      columns:
        lang === "vi"
          ? ["Vai trò", "Đường quan hệ", "Bài", "Kiểm định", "Đã kiểm chứng ✓", "Kết quả giả thuyết", "Chiều tác động"]
          : ["Role", "Relationship", "Papers", "Tests", "Verified ✓", "Hypothesis outcomes", "Effect directions"],
      rows: nomoRows.length > 0 ? nomoRows : [[lang === "vi" ? "Chưa có kiểm định trực tiếp" : "No direct tests yet", "", "", "", "", "", ""]],
      widths: [11, 27, 7, 9, 10, 18, 18],
      note: `${lang === "vi" ? "Xuất ngày" : "Exported"} ${date}. ${provenance}`,
    },
  ];

  return {
    landscape: true,
    disclaimer: t("xl.disclaimer"),
    tables,
  };
}

/** Builds a 4-sheet Excel workbook for a single Construct Dossier. */
export async function buildConceptWorkbook(input: {
  dossier: ConceptDossier;
  paperCitations: Map<string, string>;
  exportedAt: Date;
  provenance: string;
  lang: Lang;
  origin: string;
}): Promise<Uint8Array<ArrayBuffer>> {
  const { dossier, paperCitations, exportedAt, provenance, lang, origin } = input;
  const t = makeT(lang);
  const c = dossier.concept;
  const wb = new ExcelJS.Workbook();
  wb.creator = "Research Data";
  wb.created = exportedAt;

  const styleHeader = (row: ExcelJS.Row) => {
    row.font = { bold: true, size: 11 };
    row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEFF3F8" } };
    row.border = { bottom: { style: "thin", color: { argb: "FFCBD5E1" } } };
  };

  // Sheet 1: Passport & Summary
  const s1 = wb.addWorksheet("Passport");
  s1.columns = [{ width: 28 }, { width: 90 }];
  styleHeader(s1.addRow([lang === "vi" ? "Thuộc tính" : "Field", lang === "vi" ? "Nội dung" : "Value"]));
  s1.addRow(["Canonical Name", c.canonical_name]);
  if (dossier.viSubtitle) s1.addRow(["Vietnamese Subtitle", dossier.viSubtitle]);
  s1.addRow(["Domain", label(t, "domain", c.domain ?? "unknown")]);
  s1.addRow(["Canonical Definition", c.definition]);
  s1.addRow(["Definition Source", c.source]);
  s1.addRow(["Merged Aliases", c.aliases.join("; ") || "—"]);
  s1.addRow(["Retired Aliases (Kept Separate)", dossier.retiredAliases.map((r) => `${r.alias} (${r.reason})`).join("; ") || "—"]);
  s1.addRow(["Exported At", exportedAt.toISOString()]);
  s1.addRow(["Provenance", provenance]);
  s1.addRow(["Disclaimer", t("xl.disclaimer") || DISCLAIMER]);

  // Sheet 2: Scales & Definitions
  const s2 = wb.addWorksheet("Scales & Items");
  s2.views = [{ state: "frozen", ySplit: 1 }];
  s2.columns = [
    { width: 24 },
    { width: 22 },
    { width: 42 },
    { width: 28 },
    { width: 12 },
    { width: 14 },
    { width: 10 },
    { width: 10 },
    { width: 10 },
    { width: 48 },
    { width: 12 },
    { width: 16 },
  ];
  styleHeader(
    s2.addRow(["Paper", "Author Label", "Original Definition", "Scale Source", "Items (N)", "Scale Type", "Alpha", "CR", "AVE", "Items Text", "Printed Page", "Badge"]),
  );
  for (const sc of dossier.scales) {
    const row = s2.addRow([
      paperCitations.get(sc.paperId) ?? sc.paperId,
      sc.constructOriginal,
      sc.definition ?? "",
      sc.scaleSource ?? "",
      sc.nItems ?? "",
      sc.scaleType ?? "",
      sc.alpha ?? "",
      sc.cr ?? "",
      sc.ave ?? "",
      (sc.items ?? []).join(" | "),
      sc.printedPage ?? (sc.pdfPageIndex !== null ? `PDF ${sc.pdfPageIndex + 1}` : ""),
      label(t, "badge", sc.badge),
    ]);
    row.getCell(1).value = {
      text: paperCitations.get(sc.paperId) ?? sc.paperId,
      hyperlink: `${origin}/papers/${sc.paperId}?focus=${encodeURIComponent(sc.naturalKey)}`,
    };
  }

  // Sheet 3: Nomological Paths
  const s3 = wb.addWorksheet("Nomological Paths");
  s3.views = [{ state: "frozen", ySplit: 1 }];
  s3.columns = [{ width: 16 }, { width: 24 }, { width: 12 }, { width: 24 }, { width: 24 }, { width: 32 }, { width: 16 }, { width: 12 }, { width: 14 }];
  styleHeader(s3.addRow(["Branch", "Paper", "Study", "IV", "DV", "Stats (APA)", "Status", "Printed Page", "Badge"]));
  const pushPath = (branch: string, r: PathRow) => {
    const cit = paperLabel(r.papers);
    const row = s3.addRow([
      branch,
      cit,
      r.studies?.study_label ?? "",
      r.iv_label_original,
      r.dv_label_original,
      formatStats(r),
      label(t, "status", r.status),
      r.evidence?.printed_page ?? (r.evidence ? `PDF ${r.evidence.pdf_page_index + 1}` : ""),
      label(t, "badge", r.badge),
    ]);
    row.getCell(2).value = {
      text: cit,
      hyperlink: `${origin}/papers/${r.paper_id}?focus=${encodeURIComponent(r.natural_key)}`,
    };
  };
  for (const b of dossier.antecedents) for (const r of b.rows) pushPath("Antecedent", r);
  for (const r of dossier.mediatorsAndModerators) pushPath("Mediator/Moderator", r);
  for (const b of dossier.consequents) for (const r of b.rows) pushPath("Consequent", r);

  // Sheet 4: Correlations & Experimental Cells
  const s4 = wb.addWorksheet("Correlations & Cells");
  s4.views = [{ state: "frozen", ySplit: 1 }];
  s4.columns = [{ width: 16 }, { width: 24 }, { width: 18 }, { width: 12 }, { width: 10 }, { width: 10 }, { width: 42 }, { width: 12 }];
  styleHeader(s4.addRow(["Type", "Paper", "Table / Condition", "N", "Mean", "SD", "Correlations / Stat", "Printed Page"]));
  for (const corr of dossier.correlations) {
    s4.addRow([
      "Correlation",
      paperCitations.get(corr.paperId) ?? corr.paperId,
      corr.sourceTable,
      corr.n ?? "",
      corr.mean ?? "",
      corr.sd ?? "",
      corr.correlations.map((p) => `${p.withVariable}: r=${p.r}`).join("; "),
      corr.printedPage ?? (corr.pdfPageIndex !== null ? `PDF ${corr.pdfPageIndex + 1}` : ""),
    ]);
  }
  for (const cell of dossier.conditionCells) {
    s4.addRow([
      "Condition Cell",
      paperCitations.get(cell.paperId) ?? cell.paperId,
      cell.conditionLabel,
      cell.n ?? "",
      cell.mean ?? "",
      cell.sd ?? "",
      [cell.testStatType && cell.testStatValue !== null ? `${cell.testStatType}=${cell.testStatValue}` : null, formatP({ p_reported_as: cell.pReportedAs, p_value: cell.pValue })]
        .filter(Boolean)
        .join(", "),
      cell.printedPage ?? (cell.pdfPageIndex !== null ? `PDF ${cell.pdfPageIndex + 1}` : ""),
    ]);
  }

  const buf = await wb.xlsx.writeBuffer();
  return new Uint8Array(buf);
}
