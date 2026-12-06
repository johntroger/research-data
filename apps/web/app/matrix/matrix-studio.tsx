"use client";

import Link from "next/link";
import { Fragment, useEffect, useMemo, useState } from "react";
import { useDiscoverySidebar } from "@/app/discovery-shell";
import { useT } from "@/app/i18n-provider";
import { useMarkedIds } from "@/app/marked-list";
import { PaperLines } from "@/app/matrix/paper-lines";
import type { DiscoveryItem } from "@/lib/discovery";
import {
  buildCrossTab,
  crossTabKey,
  flattenMatrixStudies,
  groupMatrixPapers,
  sampleSummary,
  sortMatrixPapers,
  type CrossTabAxis,
  type MatrixGroupKey,
  type MatrixRow,
  type MatrixSortKey,
  type MatrixStudyRow,
  type Outcome,
  type PathLine,
} from "@/lib/matrix";

export type MatrixPreset = "overview" | "theory" | "method" | "gaps";

export type MatrixColumnId =
  | "paper"
  | "theory"
  | "constructs"
  | "question"
  | "design"
  | "rigor"
  | "scales"
  | "outcome"
  | "findings"
  | "gap"
  | "contributions"
  | "limitations";

const ALL_COLUMNS: MatrixColumnId[] = [
  "paper",
  "theory",
  "constructs",
  "question",
  "design",
  "rigor",
  "scales",
  "outcome",
  "findings",
  "gap",
  "contributions",
  "limitations",
];

const PRESET_COLUMNS: Record<MatrixPreset, MatrixColumnId[]> = {
  overview: ["paper", "theory", "constructs", "design", "outcome"],
  theory: ["paper", "theory", "question", "constructs", "scales"],
  method: ["paper", "design", "rigor", "scales", "outcome"],
  gaps: ["paper", "gap", "contributions", "limitations", "findings"],
};

const STORAGE_VIEWS_KEY = "rd_matrix_saved_view_v1";
const STORAGE_MARKED_KEY = "rd_marked_papers_v1";
const MARKED_EVENT = "rd-marked-change";

interface SavedView {
  preset: MatrixPreset | "custom";
  columns: MatrixColumnId[];
  granularity: "paper" | "study";
  density: "standard" | "compact";
}

export interface MatrixStudioLabels {
  totalText: string;
  wordHref: string;
  wordLabel: string;
  excelHref: string;
  excelLabel: string;
  emptyText: string;
  unknown: string;
  activeFilterCount: number;
  relationFilterNote: string | null;
  clearRelationHref: string | null;
  designLabels: Record<string, string>;
  sampleLabels: Record<string, string>;
  timeLabels: Record<string, string>;
  methodLabels: Record<string, string>;
  gapLabels: Record<string, string>;
  domainLabels: Record<string, string>;
  countryLabels: Record<string, string>;
  theoryRoleLabels: Record<string, string>;
  statusLabels: Record<string, string>;
}

function toggleMarkedPaper(paperId: string, current: string[]) {
  try {
    const next = current.includes(paperId) ? current.filter((x) => x !== paperId) : [...current, paperId];
    window.localStorage.setItem(STORAGE_MARKED_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(MARKED_EVENT));
  } catch {
    // Ignore storage errors
  }
}

function markAllPapers(ids: string[], current: string[]) {
  try {
    const next = [...new Set([...current, ...ids])];
    window.localStorage.setItem(STORAGE_MARKED_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(MARKED_EVENT));
  } catch {
    // Ignore storage errors
  }
}

function shortCitation(paper: DiscoveryItem): string {
  const names = paper.authors.map((a) => (a.family ?? a.given ?? "").trim()).filter(Boolean);
  const who = names.length === 0 ? null : names.length === 1 ? names[0]! : names.length === 2 ? `${names[0]} & ${names[1]}` : `${names[0]} et al.`;
  if (!who) return paper.title ?? paper.id;
  return paper.year ? `${who} (${paper.year})` : who;
}

export function MatrixStudio({
  papers,
  rows,
  matchedPaths,
  labels,
}: {
  papers: DiscoveryItem[];
  rows: Record<string, MatrixRow>;
  matchedPaths: Record<string, PathLine[]>;
  labels: MatrixStudioLabels;
}) {
  const { lang, t } = useT();
  const vi = lang === "vi";
  const sidebar = useDiscoverySidebar();
  const markedIds = useMarkedIds();

  const [preset, setPreset] = useState<MatrixPreset | "custom">("overview");
  const [columns, setColumns] = useState<MatrixColumnId[]>(PRESET_COLUMNS.overview);
  const [granularity, setGranularity] = useState<"paper" | "study">("paper");
  const [density, setDensity] = useState<"standard" | "compact">("standard");
  const [sortBy, setSortBy] = useState<MatrixSortKey>("default");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [groupBy, setGroupBy] = useState<MatrixGroupKey>("none");
  const [expandAll, setExpandAll] = useState<boolean | undefined>(undefined);
  const [savedNotice, setSavedNotice] = useState(false);
  const [studioMode, setStudioMode] = useState<"table" | "crosstab">("table");
  const [rowAxis, setRowAxis] = useState<CrossTabAxis>("theory");
  const [colAxis, setColAxis] = useState<CrossTabAxis>("domain");
  const [cellFilter, setCellFilter] = useState<{ label: string; paperIds: string[] } | null>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_VIEWS_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<SavedView>;
      if (parsed.columns && Array.isArray(parsed.columns) && parsed.columns.length > 0) {
        const valid = parsed.columns.filter((c): c is MatrixColumnId => ALL_COLUMNS.includes(c));
        if (valid.length > 0) setColumns(valid.includes("paper") ? valid : ["paper", ...valid]);
      }
      if (parsed.preset) setPreset(parsed.preset);
      if (parsed.granularity === "paper" || parsed.granularity === "study") setGranularity(parsed.granularity);
      if (parsed.density === "standard" || parsed.density === "compact") setDensity(parsed.density);
    } catch {
      // Ignore malformed localStorage
    }
  }, []);

  const rowMap = useMemo(() => new Map(Object.entries(rows)), [rows]);

  const scopedPapers = useMemo(() => {
    if (!cellFilter) return papers;
    const allowed = new Set(cellFilter.paperIds);
    return papers.filter((p) => allowed.has(p.id));
  }, [papers, cellFilter]);

  const sortedPapers = useMemo(
    () => sortMatrixPapers(scopedPapers, rowMap, sortBy, sortDir),
    [scopedPapers, rowMap, sortBy, sortDir],
  );

  const crossTab = useMemo(
    () => buildCrossTab(papers, rowMap, rowAxis, colAxis, labels.unknown),
    [papers, rowMap, rowAxis, colAxis, labels.unknown],
  );

  const axisOptions: { value: CrossTabAxis; label: string }[] = [
    { value: "theory", label: vi ? "Lý thuyết nền" : "Grounding Theory" },
    { value: "domain", label: vi ? "Miền SMM" : "SMM Domain" },
    { value: "design", label: vi ? "Thiết kế nghiên cứu" : "Research Design" },
    { value: "method", label: vi ? "Kỹ thuật phân tích" : "Analysis Method" },
    { value: "country", label: vi ? "Quốc gia" : "Country" },
    { value: "decade", label: vi ? "Thập niên" : "Decade" },
    { value: "gap", label: vi ? "Loại khoảng trống (Gap)" : "Gap Type" },
  ];

  const formatAxisKey = (axis: CrossTabAxis, key: string): string => {
    if (key === labels.unknown) return key;
    switch (axis) {
      case "domain":
        return labels.domainLabels[key] ?? key;
      case "design":
        return labels.designLabels[key] ?? key;
      case "method":
        return labels.methodLabels[key] ?? key;
      case "country":
        return labels.countryLabels[key] ?? key;
      case "gap":
        return labels.gapLabels[key] ?? key;
      case "theory":
      case "decade":
        return key;
    }
  };

  const groups = useMemo(
    () =>
      groupMatrixPapers(sortedPapers, rowMap, groupBy, {
        unknown: labels.unknown,
        formatDesign: (d) => labels.designLabels[d] ?? d,
        formatCountry: (c) => labels.countryLabels[c] ?? c,
        formatGap: (g) => labels.gapLabels[g] ?? g,
      }),
    [sortedPapers, rowMap, groupBy, labels],
  );

  const selectPreset = (p: MatrixPreset) => {
    setPreset(p);
    setColumns(PRESET_COLUMNS[p]);
  };

  const toggleColumn = (col: MatrixColumnId) => {
    if (col === "paper") return;
    setPreset("custom");
    setColumns((prev) => (prev.includes(col) ? prev.filter((c) => c !== col) : [...prev, col]));
  };

  const saveCurrentView = () => {
    try {
      const payload: SavedView = { preset, columns, granularity, density };
      window.localStorage.setItem(STORAGE_VIEWS_KEY, JSON.stringify(payload));
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 1800);
    } catch {
      // Ignore
    }
  };

  const handleSortHeader = (key: MatrixSortKey) => {
    if (sortBy === key) {
      setSortDir((d) => (d === "desc" ? "asc" : "desc"));
    } else {
      setSortBy(key);
      setSortDir(key === "author" ? "asc" : "desc");
    }
  };

  const colMeta: Record<MatrixColumnId, { label: string; sortKey?: MatrixSortKey }> = {
    paper: { label: t("matrix.col.paper"), sortKey: "author" },
    theory: { label: vi ? "Lý thuyết nền" : "Grounding Theories" },
    constructs: { label: vi ? "Mô hình biến (IV → M/W → DV)" : "Constructs (IV → M/W → DV)" },
    question: { label: vi ? "Câu hỏi nghiên cứu (◇)" : "Research Question (◇)" },
    design: { label: t("matrix.col.design"), sortKey: "n" },
    rigor: { label: vi ? "Kỹ thuật & Kiểm soát CMB" : "Methods & CMB Rigor" },
    scales: { label: vi ? "Thang đo & Độ tin cậy" : "Scales & Reliability" },
    outcome: { label: t("matrix.col.outcome"), sortKey: "supported" },
    findings: { label: vi ? "Kết luận chính (◇)" : "Key Findings (◇)" },
    gap: { label: vi ? "Loại Gap" : "Gap Type" },
    contributions: { label: vi ? "Đóng góp lý thuyết (◇)" : "Theoretical Contributions (◇)" },
    limitations: { label: vi ? "Hạn chế & Hướng tiếp theo (◇)" : "Limitations & Future (◇)" },
  };

  const visibleCols = ALL_COLUMNS.filter((c) => columns.includes(c));

  const appendExportParams = (baseHref: string, includeCols: boolean) => {
    const [path, qs = ""] = baseHref.split("?");
    const sp = new URLSearchParams(qs);
    if (cellFilter) sp.set("ids", cellFilter.paperIds.join(","));
    if (includeCols) sp.set("cols", visibleCols.join(","));
    const out = sp.toString();
    return out ? `${path}?${out}` : path!;
  };
  const dynamicWordHref = appendExportParams(labels.wordHref, preset !== "overview");
  const dynamicExcelHref = appendExportParams(labels.excelHref, false);

  const renderOutcome = (o: Outcome, paperId: string) => {
    const counted = o.supported + o.notSupported + o.mixed;
    const relMatched = matchedPaths[paperId] ?? [];
    return (
      <>
        {relMatched.length > 0 && (
          <div className="matrix-pinned-paths">
            <span className="matrix-pinned-tag">{vi ? `Khớp A→B (${relMatched.length})` : `Matched A→B (${relMatched.length})`}</span>
            {relMatched.slice(0, 3).map((l) => (
              <div key={l.id} className="matrix-pinned-line">
                <span>{l.relation}</span>{" "}
                <span className="stats-mono">{l.statistic}</span>{" "}
                <span>{labels.statusLabels[l.status] ?? l.status}</span>
              </div>
            ))}
          </div>
        )}
        {counted === 0 && o.unchecked === 0 ? (
          <span className="muted">{t("matrix.noHypothesis")}</span>
        ) : (
          <>
            <div>
              {t("matrix.supported", { n: o.supported })} · {t("matrix.notSupported", { n: o.notSupported })}
              {o.mixed > 0 && ` · ${t("matrix.mixed", { n: o.mixed })}`}
            </div>
            {o.unchecked > 0 && <div className="muted">{t("matrix.unchecked", { n: o.unchecked })}</div>}
          </>
        )}
      </>
    );
  };

  const renderCell = (col: MatrixColumnId, paper: DiscoveryItem, row: MatrixRow, study: MatrixStudyRow["study"], outcome: Outcome) => {
    const studiesList = study ? [study] : row.studies;
    switch (col) {
      case "paper": {
        const isMarked = markedIds.includes(paper.id);
        return (
          <>
            <div className="matrix-paper-head">
              <input
                type="checkbox"
                checked={isMarked}
                onChange={() => toggleMarkedPaper(paper.id, markedIds)}
                aria-label={vi ? `Chọn ${shortCitation(paper)} vào giỏ` : `Mark ${shortCitation(paper)}`}
              />
              <div className="matrix-paper-title-wrap">
                <Link href={`/papers/${paper.id}`} className="matrix-paper-link">
                  {shortCitation(paper)}
                </Link>
                {study && <span className="anatomy-pill matrix-study-badge">{study.label}</span>}
              </div>
            </div>
            <div className="muted matrix-paper-sub">{paper.title ?? ""}</div>
            {(paper.journal || paper.journalQuartile || paper.absRating || paper.abdcRating) && (
              <div className="matrix-journal-meta">
                {paper.journal && <span className="muted">{paper.journal}</span>}
                {paper.journalQuartile && <span className="anatomy-pill anatomy-quartile">{paper.journalQuartile}</span>}
                {paper.absRating && <span className="anatomy-pill">ABS {paper.absRating}</span>}
                {paper.abdcRating && <span className="anatomy-pill">ABDC {paper.abdcRating}</span>}
              </div>
            )}
          </>
        );
      }
      case "theory": {
        const list = row.coreTheories.length > 0 ? row.coreTheories : row.theories;
        if (list.length === 0) return <span className="muted">—</span>;
        return (
          <div className="matrix-cell-stack">
            {list.map((th) => (
              <div key={`${th.name}-${th.role}`}>
                {th.name} <span className="muted">({labels.theoryRoleLabels[th.role] ?? th.role})</span>
              </div>
            ))}
            {row.mentionedTheoriesCount > 0 && (
              <div className="muted matrix-mini-note">
                +{row.mentionedTheoriesCount} {vi ? "nhắc đến" : "mentioned"}
              </div>
            )}
          </div>
        );
      }
      case "constructs": {
        const { ivs, mediators, moderators, dvs } = row.constructs;
        if (ivs.length + mediators.length + moderators.length + dvs.length === 0) return <span className="muted">—</span>;
        return (
          <div className="matrix-constructs">
            {ivs.length > 0 && (
              <div>
                <span className="matrix-role-tag role-iv">IV</span> {ivs.slice(0, 4).join(", ")}
                {ivs.length > 4 && <span className="muted"> +{ivs.length - 4}</span>}
              </div>
            )}
            {mediators.length > 0 && (
              <div>
                <span className="matrix-role-tag role-med">M</span> {mediators.slice(0, 3).join(", ")}
                {mediators.length > 3 && <span className="muted"> +{mediators.length - 3}</span>}
              </div>
            )}
            {moderators.length > 0 && (
              <div>
                <span className="matrix-role-tag role-mod">W</span> {moderators.slice(0, 3).join(", ")}
                {moderators.length > 3 && <span className="muted"> +{moderators.length - 3}</span>}
              </div>
            )}
            {dvs.length > 0 && (
              <div>
                <span className="matrix-role-tag role-dv">DV</span> {dvs.slice(0, 4).join(", ")}
                {dvs.length > 4 && <span className="muted"> +{dvs.length - 4}</span>}
              </div>
            )}
          </div>
        );
      }
      case "question":
        return row.researchQuestion ? <p className="matrix-prose">{row.researchQuestion}</p> : <span className="muted">—</span>;
      case "design":
        if (studiesList.length === 0) return <span className="muted">—</span>;
        return (
          <div className="matrix-cell-stack">
            {studiesList.map((st) => (
              <div key={st.studyId}>
                {!study && row.studies.length > 1 ? <strong>{st.label}: </strong> : ""}
                {st.design ? labels.designLabels[st.design] ?? st.design : "?"}
                {sampleSummary(st, (c) => labels.countryLabels[c] ?? c) && (
                  <span className="muted"> · {sampleSummary(st, (c) => labels.countryLabels[c] ?? c)}</span>
                )}
                {st.sampleType && <span className="muted"> · {labels.sampleLabels[st.sampleType] ?? st.sampleType}</span>}
              </div>
            ))}
          </div>
        );
      case "rigor": {
        if (studiesList.length === 0) return <span className="muted">—</span>;
        return (
          <div className="matrix-cell-stack">
            {studiesList.map((st) => {
              const methods = (st.analysisMethods ?? []).map((m) => labels.methodLabels[m] ?? m).join(", ");
              const time = st.timeDesign ? labels.timeLabels[st.timeDesign] ?? st.timeDesign : null;
              const cmb =
                (st.cmbStatistical ?? []).length === 0
                  ? vi
                    ? "Không CMB"
                    : "No CMB"
                  : st.cmbWeakOnly
                    ? vi
                      ? "Harman only"
                      : "Harman only"
                    : vi
                      ? "CMB nghiêm ngặt"
                      : "Strict CMB";
              return (
                <div key={st.studyId}>
                  {!study && row.studies.length > 1 ? <strong>{st.label}: </strong> : ""}
                  {methods || <span className="muted">—</span>}
                  {st.software && <span className="muted"> ({st.software})</span>}
                  <div className="muted matrix-mini-note">
                    {[time, cmb, st.marketType?.toUpperCase(), paper.hasMatrix ? (vi ? "Có ma trận r" : "Has r matrix") : null].filter(Boolean).join(" · ")}
                  </div>
                </div>
              );
            })}
          </div>
        );
      }
      case "scales":
        if (row.scales.length === 0) return <span className="muted">—</span>;
        return (
          <div className="matrix-cell-stack">
            {row.scales.slice(0, 4).map((sc, idx) => (
              <div key={`${sc.construct}-${idx}`}>
                <strong>{sc.construct}</strong>
                {sc.source && <span className="muted"> ({sc.source})</span>}
                <div className="stats-mono muted matrix-mini-note">
                  {[
                    sc.nItems != null ? `${sc.nItems} items` : null,
                    sc.alpha != null ? `α=${sc.alpha}` : null,
                    sc.cr != null ? `CR=${sc.cr}` : null,
                    sc.ave != null ? `AVE=${sc.ave}` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ") || "—"}
                </div>
              </div>
            ))}
            {row.scales.length > 4 && (
              <div className="muted matrix-mini-note">+{row.scales.length - 4} {vi ? "thang đo khác" : "more scales"}</div>
            )}
          </div>
        );
      case "outcome":
        return renderOutcome(outcome, paper.id);
      case "findings":
        if (row.keyFindings.length === 0) return <span className="muted">—</span>;
        return (
          <ul className="matrix-bullets">
            {row.keyFindings.slice(0, 3).map((f, i) => (
              <li key={i}>{f}</li>
            ))}
          </ul>
        );
      case "gap":
        return paper.gapType ? <span className="anatomy-pill anatomy-gap">{labels.gapLabels[paper.gapType] ?? paper.gapType}</span> : <span className="muted">—</span>;
      case "contributions":
        if (row.statements.theoretical.length === 0) return <span className="muted">—</span>;
        return (
          <ul className="matrix-bullets">
            {row.statements.theoretical.slice(0, 2).map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        );
      case "limitations": {
        const items = [
          ...row.statements.limitations.slice(0, 2).map((s) => ({ tag: vi ? "Hạn chế" : "Limit", text: s })),
          ...row.statements.future.slice(0, 2).map((s) => ({ tag: vi ? "Hướng mới" : "Future", text: s })),
        ];
        if (items.length === 0) return <span className="muted">—</span>;
        return (
          <ul className="matrix-bullets">
            {items.map((it, i) => (
              <li key={i}>
                <span className="muted">[{it.tag}]</span> {it.text}
              </li>
            ))}
          </ul>
        );
      }
    }
  };

  return (
    <section data-testid="matrix-view" className={`matrix-studio${density === "compact" ? " matrix-compact" : ""}`}>
      <div className="matrix-toolbar">
        <div className="matrix-toolbar-left">
          <button
            type="button"
            className={`matrix-filter-toggle${!sidebar.collapsed ? " active" : ""}`}
            onClick={sidebar.toggle}
            data-testid="matrix-filter-toggle"
          >
            {sidebar.collapsed
              ? vi
                ? `Hiện bộ lọc${labels.activeFilterCount > 0 ? ` (${labels.activeFilterCount})` : ""}`
                : `Show filters${labels.activeFilterCount > 0 ? ` (${labels.activeFilterCount})` : ""}`
              : vi
                ? "Ẩn bộ lọc (Mở rộng bảng)"
                : "Hide filters (Wide table)"}
          </button>
          <div className="brief-seg" role="group" aria-label={vi ? "Chế độ ma trận" : "Matrix mode"}>
            <button
              type="button"
              aria-pressed={studioMode === "table"}
              onClick={() => setStudioMode("table")}
              data-testid="matrix-mode-table"
            >
              {vi ? "Bảng tổng hợp" : "Synthesis Table"}
            </button>
            <button
              type="button"
              aria-pressed={studioMode === "crosstab"}
              onClick={() => setStudioMode("crosstab")}
              data-testid="matrix-mode-crosstab"
            >
              {vi ? "Ma trận giao thoa 2D" : "2D Gap Matrix"}
            </button>
          </div>
          <p className="library-total" data-testid="matrix-total">
            {labels.totalText}
          </p>
        </div>

        <div className="matrix-toolbar-actions">
          {papers.length > 0 && (
            <>
              <button
                type="button"
                className="export-chip"
                onClick={() => markAllPapers(papers.map((p) => p.id), markedIds)}
                data-testid="matrix-mark-all"
              >
                {vi ? `+ Chọn ${papers.length} bài vào giỏ` : `+ Mark all ${papers.length}`}
              </button>
              <a href={dynamicWordHref} download className="export-chip" data-testid="matrix-word">
                {labels.wordLabel}
              </a>
              <a href={dynamicExcelHref} download className="export-chip" data-testid="matrix-excel">
                {labels.excelLabel}
              </a>
            </>
          )}
        </div>
      </div>

      {labels.relationFilterNote && (
        <div className="matrix-relation-banner" data-testid="matrix-relation-banner">
          <span>{labels.relationFilterNote}</span>
          {labels.clearRelationHref && (
            <Link href={labels.clearRelationHref} className="export-chip">
              {vi ? "Xóa lọc quan hệ" : "Clear relation filter"}
            </Link>
          )}
        </div>
      )}

      {cellFilter && studioMode === "table" && (
        <div className="matrix-relation-banner" data-testid="matrix-cell-banner">
          <span>
            {vi
              ? `Đang lọc theo ô Ma trận 2D: ${cellFilter.label} (${scopedPapers.length} bài)`
              : `Filtered by 2D cell: ${cellFilter.label} (${scopedPapers.length} papers)`}
          </span>
          <div className="matrix-toolbar-actions">
            <button type="button" className="export-chip" onClick={() => setStudioMode("crosstab")}>
              {vi ? "← Quay lại Ma trận 2D" : "← Back to 2D Matrix"}
            </button>
            <button type="button" className="export-chip" onClick={() => setCellFilter(null)}>
              {vi ? "Xóa lọc ô" : "Clear cell filter"}
            </button>
          </div>
        </div>
      )}

      {studioMode === "crosstab" ? (
        <div className="crosstab-panel" data-testid="crosstab-view">
          <div className="crosstab-controls">
            <label>
              <span>{vi ? "Trục Hàng" : "Row Axis"}</span>
              <select value={rowAxis} onChange={(e) => setRowAxis(e.target.value as CrossTabAxis)} data-testid="crosstab-row-axis">
                {axisOptions.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="matrix-ctrl-btn"
              onClick={() => {
                setRowAxis(colAxis);
                setColAxis(rowAxis);
              }}
              title={vi ? "Đảo trục Hàng ↔ Cột" : "Swap axes"}
            >
              ⇄
            </button>
            <label>
              <span>{vi ? "Trục Cột" : "Column Axis"}</span>
              <select value={colAxis} onChange={(e) => setColAxis(e.target.value as CrossTabAxis)} data-testid="crosstab-col-axis">
                {axisOptions.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            <span className="muted crosstab-hint">
              {vi
                ? "Ô bằng 0 = chưa có bài trong kho (gợi ý khoảng trống). Bấm vào ô có số để xem các bài tương ứng."
                : "Zero cells = unexplored intersections (gap hints). Click any non-empty cell to inspect papers."}
            </span>
          </div>

          {papers.length === 0 ? (
            <p className="empty-state muted">{labels.emptyText}</p>
          ) : (
            <div className="matrix-scroll">
              <table className="crosstab-grid" data-testid="crosstab-grid">
                <thead>
                  <tr>
                    <th className="matrix-first">
                      {axisOptions.find((o) => o.value === rowAxis)?.label} \ {axisOptions.find((o) => o.value === colAxis)?.label}
                    </th>
                    {crossTab.cols.map((c) => (
                      <th key={c.key} scope="col">
                        <div>{formatAxisKey(colAxis, c.key)}</div>
                        <div className="muted crosstab-total">({c.total})</div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {crossTab.rows.map((r) => (
                    <tr key={r.key}>
                      <th scope="row" className="matrix-first">
                        {formatAxisKey(rowAxis, r.key)} <span className="muted">({r.total})</span>
                      </th>
                      {crossTab.cols.map((c) => {
                        const cell = crossTab.cells.get(crossTabKey(r.key, c.key));
                        if (!cell) {
                          return (
                            <td
                              key={c.key}
                              className="crosstab-empty"
                              title={vi ? "Chưa có bài nào — gợi ý khoảng trống" : "No papers — gap hint"}
                            >
                              0
                            </td>
                          );
                        }
                        const totalTests = cell.supported + cell.notSupported + cell.mixed;
                        const share = totalTests > 0 ? cell.supported / totalTests : null;
                        const alpha = Math.min(0.45, 0.1 + cell.count * 0.045);
                        return (
                          <td key={c.key} style={{ background: `rgb(30 64 175 / ${alpha.toFixed(2)})` }}>
                            <button
                              type="button"
                              className="crosstab-cell-btn"
                              onClick={() => {
                                setCellFilter({
                                  label: `${formatAxisKey(rowAxis, r.key)} × ${formatAxisKey(colAxis, c.key)}`,
                                  paperIds: cell.paperIds,
                                });
                                setStudioMode("table");
                              }}
                              data-testid={`crosstab-cell-${r.key}-${c.key}`}
                            >
                              <strong>{cell.count}</strong>
                              <span className="crosstab-cell-sub">{vi ? "bài" : "papers"}</span>
                              {share !== null && (
                                <span className="crosstab-cell-support">✓ {Math.round(share * 100)}%</span>
                              )}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <>
          <div className="matrix-controls-bar">
        <div className="matrix-presets" role="group" aria-label={vi ? "Bộ cột chuyên đề" : "Column presets"}>
          {(
            [
              ["overview", vi ? "1. Tổng quan" : "1. Overview"],
              ["theory", vi ? "2. Lý thuyết & Mô hình" : "2. Theory & Model"],
              ["method", vi ? "3. Phương pháp & CMB" : "3. Methods & CMB"],
              ["gaps", vi ? "4. Khoảng trống & Hướng mới" : "4. Gaps & Agenda"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`matrix-preset-btn${preset === key ? " active" : ""}`}
              onClick={() => selectPreset(key)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="matrix-control-picks">
          <div className="brief-seg" role="group" aria-label={vi ? "Đơn vị dòng" : "Row unit"}>
            <button type="button" aria-pressed={granularity === "paper"} onClick={() => setGranularity("paper")}>
              {vi ? "Theo Bài" : "By Paper"}
            </button>
            <button type="button" aria-pressed={granularity === "study"} onClick={() => setGranularity("study")}>
              {vi ? "Theo Study" : "By Study"}
            </button>
          </div>

          <select
            aria-label={vi ? "Sắp xếp" : "Sort by"}
            value={`${sortBy}:${sortDir}`}
            onChange={(e) => {
              const [k, d] = e.target.value.split(":") as [MatrixSortKey, "asc" | "desc"];
              setSortBy(k);
              setSortDir(d);
            }}
          >
            <option value="default:desc">{vi ? "Sắp xếp: Mặc định" : "Sort: Default"}</option>
            <option value="year:desc">{vi ? "Năm: Mới → Cũ" : "Year: Newest"}</option>
            <option value="year:asc">{vi ? "Năm: Cũ → Mới" : "Year: Oldest"}</option>
            <option value="author:asc">{vi ? "Tác giả: A → Z" : "Author: A → Z"}</option>
            <option value="n:desc">{vi ? "Cỡ mẫu N: Lớn → Nhỏ" : "Sample N: Largest"}</option>
            <option value="supported:desc">{vi ? "Kiểm định ✓: Nhiều → Ít" : "Supported ✓: Most"}</option>
            <option value="trust:desc">{vi ? "Độ tin cậy: Cao → Thấp" : "Trust %: Highest"}</option>
          </select>

          <select
            aria-label={vi ? "Nhóm theo" : "Group by"}
            value={groupBy}
            onChange={(e) => setGroupBy(e.target.value as MatrixGroupKey)}
          >
            <option value="none">{vi ? "Nhóm: Không" : "Group: None"}</option>
            <option value="theory">{vi ? "Nhóm: Lý thuyết chính" : "Group: Main theory"}</option>
            <option value="design">{vi ? "Nhóm: Thiết kế" : "Group: Design"}</option>
            <option value="country">{vi ? "Nhóm: Quốc gia" : "Group: Country"}</option>
            <option value="decade">{vi ? "Nhóm: Thập niên" : "Group: Decade"}</option>
            <option value="gap">{vi ? "Nhóm: Loại Gap" : "Group: Gap type"}</option>
          </select>

          <button
            type="button"
            className="matrix-ctrl-btn"
            onClick={() => setDensity((d) => (d === "standard" ? "compact" : "standard"))}
          >
            {density === "compact" ? (vi ? "Mật độ: Gọn" : "Density: Compact") : vi ? "Mật độ: Chuẩn" : "Density: Standard"}
          </button>

          <button
            type="button"
            className="matrix-ctrl-btn"
            onClick={() => setExpandAll((v) => !v)}
          >
            {expandAll ? (vi ? "Thu gọn kiểm định" : "Collapse tests") : vi ? "Mở tất cả kiểm định" : "Expand all tests"}
          </button>

          <details className="matrix-col-picker">
            <summary>{vi ? `Cột (${visibleCols.length})` : `Columns (${visibleCols.length})`}</summary>
            <div className="matrix-col-menu">
              {ALL_COLUMNS.filter((c) => c !== "paper").map((col) => (
                <label key={col}>
                  <input type="checkbox" checked={columns.includes(col)} onChange={() => toggleColumn(col)} />
                  <span>{colMeta[col].label}</span>
                </label>
              ))}
              <button type="button" className="matrix-save-view" onClick={saveCurrentView}>
                {savedNotice ? (vi ? "✓ Đã lưu cấu hình" : "✓ View saved") : vi ? "Lưu cấu hình này" : "Save view"}
              </button>
            </div>
          </details>
        </div>
      </div>

      {papers.length === 0 ? (
        <p className="empty-state muted">{labels.emptyText}</p>
      ) : (
        <>
          <div className="matrix-scroll matrix-desktop-only">
            <table className="matrix" data-testid="matrix">
              <thead>
                <tr>
                  {visibleCols.map((col, idx) => {
                    const meta = colMeta[col];
                    return (
                      <th key={col} className={idx === 0 ? "matrix-first" : undefined}>
                        {meta.sortKey ? (
                          <button type="button" className="matrix-sort-th" onClick={() => handleSortHeader(meta.sortKey!)}>
                            <span>{meta.label}</span>
                            {sortBy === meta.sortKey && <span aria-hidden="true">{sortDir === "asc" ? " ↑" : " ↓"}</span>}
                          </button>
                        ) : (
                          meta.label
                        )}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              {groups.map((grp) => {
                const flatRows: MatrixStudyRow[] =
                  granularity === "study"
                    ? flattenMatrixStudies(grp.papers, rowMap)
                    : grp.papers.map((paper) => {
                        const row = rowMap.get(paper.id)!;
                        return { key: paper.id, paper, row, study: null, outcome: row.outcome };
                      });

                return (
                  <Fragment key={grp.key}>
                    {groupBy !== "none" && (
                      <tbody>
                        <tr className="matrix-group-row">
                          <th colSpan={visibleCols.length}>
                            {grp.label} <span className="muted">({grp.papers.length})</span>
                          </th>
                        </tr>
                      </tbody>
                    )}
                    {flatRows.map(({ key, paper, row, study, outcome }) => {
                      const testCount = study ? study.lines.length : row.studies.reduce((sum, st) => sum + st.lines.length, 0);
                      return (
                        <tbody key={key} data-testid={`matrix-${paper.id}`}>
                          <tr>
                            {visibleCols.map((col, idx) => (
                              <td
                                key={col}
                                className={idx === 0 ? "matrix-first" : undefined}
                                data-testid={col === "outcome" ? "matrix-outcome" : undefined}
                              >
                                {renderCell(col, paper, row, study, outcome)}
                              </td>
                            ))}
                          </tr>
                          {testCount > 0 && (
                            <tr className="matrix-detail">
                              <td colSpan={visibleCols.length}>
                                <PaperLines paperId={paper.id} count={testCount} forceOpen={expandAll} />
                              </td>
                            </tr>
                          )}
                        </tbody>
                      );
                    })}
                  </Fragment>
                );
              })}
            </table>
          </div>

          {/* Mobile read-only synthesis cards (< 768px) */}
          <div className="matrix-mobile-cards">
            {sortedPapers.map((paper) => {
              const row = rowMap.get(paper.id)!;
              const testCount = row.studies.reduce((sum, st) => sum + st.lines.length, 0);
              return (
                <article key={paper.id} className="matrix-mobile-card">
                  <div className="matrix-mobile-card-head">{renderCell("paper", paper, row, null, row.outcome)}</div>
                  <dl className="matrix-mobile-dl">
                    {visibleCols
                      .filter((c) => c !== "paper")
                      .map((col) => (
                        <div key={col}>
                          <dt>{colMeta[col].label}</dt>
                          <dd>{renderCell(col, paper, row, null, row.outcome)}</dd>
                        </div>
                      ))}
                  </dl>
                  {testCount > 0 && (
                    <div className="matrix-mobile-lines">
                      <PaperLines paperId={paper.id} count={testCount} forceOpen={expandAll} />
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </>
      )}
        </>
      )}
    </section>
  );
}
