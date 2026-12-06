/**
 * Multi-sheet Excel export for Matrix Studio (step M.4, Mục 8.4):
 * Sheet 1: Synthesis Matrix (1 row per paper, full metadata, theories, constructs, rigor, gaps, statements)
 * Sheet 2: Studies & Rigor (1 row per study)
 * Sheet 3: Hypothesis Tests (every test with APA stats, badge, printed page and direct PDF link)
 * Sheet 4: Scales (all extracted scales with reliability metrics)
 * Sheet 5: Notes (filters, provenance, badge legend, responsibility statement)
 */
import ExcelJS from "exceljs";
import type { DiscoveryItem } from "./discovery";
import { makeT, type Translate } from "./i18n";
import { countryLabel, label, tk } from "./labels";
import type { MatrixRow } from "./matrix";
import { paperLabel } from "./relations";

type Lang = "vi" | "en";

export interface MatrixExcelInput {
  papers: DiscoveryItem[];
  rows: Map<string, MatrixRow>;
  exportedAt: Date;
  filters: string;
  provenance: string;
  lang: Lang;
  origin: string;
}

function formatOutcomeText(row: MatrixRow, t: Translate): string {
  const o = row.outcome;
  const counted = o.supported + o.notSupported + o.mixed;
  const parts = [
    counted > 0
      ? `${t("wd.matrix.outcome", { s: o.supported, n: o.notSupported })}${o.mixed > 0 ? t("wd.matrix.outcomeMixed", { m: o.mixed }) : ""}`
      : "",
    o.unchecked > 0 ? t("wd.matrix.outcomeUnchecked", { n: o.unchecked }) : "",
  ].filter(Boolean);
  return parts.join("; ") || t("wd.matrix.noHypothesis");
}

function addStyledSheet(
  wb: ExcelJS.Workbook,
  name: string,
  headers: string[],
  dataRows: (string | number | null)[][],
) {
  const sheet = wb.addWorksheet(name, { views: [{ state: "frozen", ySplit: 1 }] });
  const headerRow = sheet.addRow(headers);
  headerRow.font = { bold: true };
  for (const r of dataRows) sheet.addRow(r);
  sheet.columns.forEach((col, i) => {
    const headerLen = headers[i]?.length ?? 12;
    const maxCell = dataRows.reduce((m, row) => Math.max(m, String(row[i] ?? "").split("\n")[0]?.length ?? 0), headerLen);
    col.width = Math.min(Math.max(maxCell + 4, 12), 48);
  });
  return sheet;
}

export async function buildMatrixWorkbook(input: MatrixExcelInput): Promise<Uint8Array<ArrayBuffer>> {
  const { papers, rows, exportedAt, filters, provenance, lang, origin } = input;
  const t = makeT(lang);
  const vi = lang === "vi";
  const wb = new ExcelJS.Workbook();
  wb.created = exportedAt;

  const citationOf = (p: DiscoveryItem) =>
    paperLabel({ title: p.title, authors: p.authors, year: p.year, journal: p.journal, citekey: null, apa_citation: null });

  // Sheet 1: Synthesis Matrix
  addStyledSheet(
    wb,
    "Synthesis Matrix",
    vi
      ? [
          "Trích dẫn",
          "Năm",
          "Tạp chí",
          "Quartile",
          "Tiêu đề",
          "DOI",
          "Lý thuyết nền (chuẩn hóa)",
          "IV",
          "Trung gian (M)",
          "Điều tiết (W)",
          "DV",
          "Câu hỏi nghiên cứu (◇)",
          "Cỡ mẫu tổng N",
          "Kết quả chính",
          "Kết luận chính (◇)",
          "Loại Gap",
          "Đóng góp lý thuyết (◇)",
          "Hạn chế (◇)",
          "Hướng nghiên cứu (◇)",
        ]
      : [
          "Citation",
          "Year",
          "Journal",
          "Quartile",
          "Title",
          "DOI",
          "Grounding Theories",
          "IV",
          "Mediators",
          "Moderators",
          "DV",
          "Research Question (◇)",
          "Total N",
          "Main Result",
          "Key Findings (◇)",
          "Gap Type",
          "Theoretical Contributions (◇)",
          "Limitations (◇)",
          "Future Directions (◇)",
        ],
    papers.map((p) => {
      const row = rows.get(p.id)!;
      const theories = (row.coreTheories.length > 0 ? row.coreTheories : row.theories)
        .map((th) => `${th.name} (${tk(t, `theoryRole.${th.role}`)})`)
        .join("; ");
      return [
        citationOf(p),
        p.year,
        p.journal,
        p.journalQuartile ?? null,
        p.title,
        p.doi,
        theories || null,
        row.constructs.ivs.join("; ") || null,
        row.constructs.mediators.join("; ") || null,
        row.constructs.moderators.join("; ") || null,
        row.constructs.dvs.join("; ") || null,
        row.researchQuestion,
        row.totalN || null,
        formatOutcomeText(row, t),
        row.keyFindings.join("; ") || null,
        p.gapType ? label(t, "gap", p.gapType) : null,
        row.statements.theoretical.join("; ") || null,
        row.statements.limitations.join("; ") || null,
        row.statements.future.join("; ") || null,
      ];
    }),
  );

  // Sheet 2: Studies & Rigor
  addStyledSheet(
    wb,
    "Studies & Rigor",
    vi
      ? ["Trích dẫn", "Study", "Thiết kế", "Thời gian", "Cỡ mẫu n", "Loại mẫu", "Quốc gia", "Thị trường", "Kỹ thuật phân tích", "Phần mềm", "Kiểm soát CMB", "Chỉ Harman"]
      : ["Citation", "Study", "Design", "Time Design", "Sample n", "Sample Type", "Countries", "Market", "Analysis Methods", "Software", "CMB Statistical", "Weak CMB Only"],
    papers.flatMap((p) => {
      const row = rows.get(p.id)!;
      return row.studies.map((s) => [
        citationOf(p),
        s.label,
        s.design ? label(t, "design", s.design) : null,
        s.timeDesign ? label(t, "time", s.timeDesign) : null,
        s.n,
        s.sampleType ? label(t, "sample", s.sampleType) : null,
        s.countries.map((c) => countryLabel(c, lang)).join(", ") || null,
        s.marketType?.toUpperCase() ?? null,
        (s.analysisMethods ?? []).map((m) => label(t, "method", m)).join("; ") || null,
        s.software ?? null,
        (s.cmbStatistical ?? []).join("; ") || null,
        s.cmbWeakOnly === null || s.cmbWeakOnly === undefined ? null : s.cmbWeakOnly ? (vi ? "Có" : "Yes") : vi ? "Không" : "No",
      ]);
    }),
  );

  // Sheet 3: Hypothesis Tests
  addStyledSheet(
    wb,
    "Hypothesis Tests",
    vi
      ? ["Trích dẫn", "Study", "Mã giả thuyết", "Quan hệ", "Loại hiệu ứng", "Thống kê", "R²", "Trạng thái", "Huy hiệu", "Trang in", "Mở bài"]
      : ["Citation", "Study", "Hypothesis", "Relationship", "Effect Type", "Statistic", "R²", "Status", "Badge", "Printed Page", "Open Paper"],
    papers.flatMap((p) => {
      const row = rows.get(p.id)!;
      return row.studies.flatMap((s) =>
        s.lines.map((l) => [
          citationOf(p),
          s.label,
          l.hypothesis,
          l.relation,
          label(t, "effect", l.effect),
          l.statistic || null,
          l.r2 || null,
          label(t, "status", l.status),
          l.verified ? t("wd.verified") : t("wd.unverified"),
          l.printedPage,
          `${origin}/papers/${p.id}?focus=${encodeURIComponent(l.naturalKey)}`,
        ]),
      );
    }),
  );

  // Sheet 4: Scales
  addStyledSheet(
    wb,
    "Scales",
    vi
      ? ["Trích dẫn", "Khái niệm", "Nguồn thang đo", "Số item", "Cronbach α", "CR", "AVE"]
      : ["Citation", "Construct", "Scale Source", "Items", "Cronbach α", "CR", "AVE"],
    papers.flatMap((p) => {
      const row = rows.get(p.id)!;
      return row.scales.map((sc) => [
        citationOf(p),
        sc.construct,
        sc.source,
        sc.nItems,
        sc.alpha,
        sc.cr,
        sc.ave,
      ]);
    }),
  );

  // Sheet 5: Notes
  addStyledSheet(
    wb,
    t("xl.sheet.notes"),
    [vi ? "Mục" : "Item", vi ? "Chi tiết" : "Detail"],
    [
      [t("xl.note.date"), exportedAt.toISOString().slice(0, 10)],
      [t("xl.note.papers"), papers.length],
      [vi ? "Bộ lọc" : "Filters", filters || (vi ? "Không có" : "None")],
      [t("xl.note.badgeHelp"), t("xl.note.badgeHelp.text")],
      [t("xl.note.provenance"), provenance],
      [t("xl.note.disclaimerLabel"), t("xl.disclaimer")],
    ],
  );

  return new Uint8Array(await wb.xlsx.writeBuffer());
}
