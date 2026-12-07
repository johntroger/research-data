"use client";

import Link from "next/link";
import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from "react";
import { useT } from "@/app/i18n-provider";
import type { ExtractedField } from "@/lib/data";
import type { Sheet, SheetHypothesis, SheetMeasure } from "@/lib/paper-sheet";
import { clampSplit, SPLIT_MAX, SPLIT_MIN, SPLIT_STEP, splitFromPointer } from "@/lib/workspace";
import type { PdfAccess } from "./evidence-workspace";
import { PdfViewer } from "./pdf-viewer";

export interface BriefStrings {
  sheetTitle: string;
  questionH: string;
  conclusionsH: string;
  abstractH: string | null;
  whatH: string;
  gapText: string | null;
  theoriesH: string;
  designH: string;
  hypH: string;
  hypEmpty: string;
  limitsH: string;
  futureH: string;
  practicalH: string;
  noteText: string;
  colStudy: string;
  colDesign: string;
  colN: string;
  colSample: string;
  colCountry: string;
  colH: string;
  colRelation: string;
  colStat: string;
  colResult: string;
  colEvidence: string;
  unverifiedText: string;
  moreLabel: string;
  designLabels: Record<string, string>;
  sampleLabels: Record<string, string>;
  methodLabels: Record<string, string>;
  timeLabels: Record<string, string>;
  statusLabels: Record<string, string>;
  theoryRoleLabels: Record<string, string>;
  countryNames: Record<string, string>;
}

interface ActiveEvidence {
  label: string;
  page: number;
  field: ExtractedField | null;
  visit: number;
}

function findField(fields: ExtractedField[], naturalKey?: string, page?: number | null): ExtractedField | null {
  if (naturalKey) {
    const exact =
      fields.find((f) => f.natural_key === `${naturalKey}:estimate`) ??
      fields.find((f) => f.natural_key === naturalKey) ??
      fields.find((f) => f.natural_key.startsWith(`${naturalKey}:`));
    if (exact) return exact;
  }
  if (page != null) {
    return fields.find((f) => f.pdf_page_index === page - 1) ?? null;
  }
  return null;
}

function fmtMetric(v: number | null): string {
  if (v === null || !Number.isFinite(v)) return "—";
  return v.toFixed(2).replace(/^0\./, ".");
}

export function PaperBrief({
  paperId,
  sheet,
  fields,
  access,
  canDownload,
  lang,
  strings,
  initialFocusKey,
}: {
  paperId: string;
  sheet: Sheet;
  fields: ExtractedField[];
  access: PdfAccess;
  canDownload: boolean;
  lang: "vi" | "en";
  strings: BriefStrings;
  initialFocusKey?: string;
}) {
  const { t } = useT();
  const numbers = new Intl.NumberFormat(lang === "vi" ? "vi-VN" : "en-US");
  const container = useRef<HTMLDivElement>(null);

  const initialField =
    (initialFocusKey ? findField(fields, initialFocusKey) : null) ??
    (sheet.hypotheses[0]?.rows[0] ? findField(fields, sheet.hypotheses[0].rows[0].naturalKey) : null) ??
    fields.find((f) => f.pdf_page_index !== null) ??
    null;
  const initialPage = initialField?.pdf_page_index != null ? initialField.pdf_page_index + 1 : sheet.question?.page ?? 1;

  const [inspectorOpen, setInspectorOpen] = useState<boolean>(access.canView || Boolean(initialFocusKey));
  const [split, setSplit] = useState<number>(58);
  const [dragging, setDragging] = useState(false);
  const [active, setActive] = useState<ActiveEvidence | null>(
    initialField
      ? { label: initialField.field_name, page: initialPage, field: initialField, visit: 1 }
      : sheet.question
        ? { label: strings.questionH, page: sheet.question.page, field: null, visit: 1 }
        : null,
  );
  const [showAllPaths, setShowAllPaths] = useState(false);
  const [hypView, setHypView] = useState<"cards" | "table">("cards");
  const [onlyAttention, setOnlyAttention] = useState(false);
  const [showMentioned, setShowMentioned] = useState(false);
  const [expandedMeasures, setExpandedMeasures] = useState<Set<string>>(() => new Set());
  const [showAllLimits, setShowAllLimits] = useState(false);
  const [showAllFuture, setShowAllFuture] = useState(false);
  const [showAllPractical, setShowAllPractical] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem("rd-brief-split");
      if (raw) {
        const n = Number(raw);
        if (Number.isFinite(n)) setSplit(clampSplit(n));
      }
    } catch {
      /* ignore */
    }
  }, []);

  const inspect = (label: string, naturalKey?: string, page?: number | null) => {
    const f = findField(fields, naturalKey, page);
    const targetPage = f?.pdf_page_index != null ? f.pdf_page_index + 1 : page ?? 1;
    setActive((prev) => ({ label, page: targetPage, field: f, visit: (prev?.visit ?? 0) + 1 }));
    setInspectorOpen(true);
  };

  const toggleMeasure = (id: string) => {
    setExpandedMeasures((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragging || !container.current) return;
    const rect = container.current.getBoundingClientRect();
    setSplit(splitFromPointer(e.clientX, rect.left, rect.width));
  };
  const onPointerUp = () => {
    setDragging(false);
    try {
      window.localStorage.setItem("rd-brief-split", String(split));
    } catch {
      /* ignore */
    }
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const next = e.key === "ArrowLeft" ? split - SPLIT_STEP : e.key === "ArrowRight" ? split + SPLIT_STEP : e.key === "Home" ? SPLIT_MIN : e.key === "End" ? SPLIT_MAX : null;
    if (next === null) return;
    e.preventDefault();
    setSplit(clampSplit(next));
  };

  const { vitalSigns, roles, statementDetails } = sheet;
  const hasRoles = roles.ivs.length > 0 || roles.mediators.length > 0 || roles.moderators.length > 0 || roles.dvs.length > 0;
  const hasDiscussion = statementDetails.limitations.length > 0 || statementDetails.future.length > 0 || statementDetails.practical.length > 0;
  const allDesigns = [...new Set(sheet.studies.map((s) => s.design).filter((x): x is string => Boolean(x)))];
  const allMethods = [...new Set(sheet.studies.flatMap((s) => s.analysisMethods ?? []))];
  const allCountries = [...new Set(sheet.studies.flatMap((s) => s.countries))];
  const allMarkets = [...new Set(sheet.studies.map((s) => s.marketType).filter((x): x is string => Boolean(x)))];
  const primaryHypotheses = sheet.hypotheses;
  const displayedGroups = showAllPaths
    ? [...sheet.hypotheses, ...sheet.otherPathsByStudy.map((g) => ({ ...g, label: `${g.label} (Khác / Kiểm soát)` }))]
    : primaryHypotheses;
  const totalPathsCount = sheet.hypothesisCount + sheet.otherPathsByStudy.reduce((sum, g) => sum + g.rows.length, 0);
  const supportPct = vitalSigns.testedCount > 0 ? Math.round((vitalSigns.supportedCount / vitalSigns.testedCount) * 100) : 0;

  const isRowActive = (naturalKey: string) => Boolean(active?.field && (active.field.natural_key === naturalKey || active.field.natural_key.startsWith(`${naturalKey}:`)));

  const renderPageChip = (label: string, naturalKey?: string, page?: number | null) => {
    if (!page && !naturalKey) return null;
    return (
      <button type="button" className="brief-page-chip" onClick={() => inspect(label, naturalKey, page)}>
        {page ? t("c.brief.pageChip", { p: page }) : t("c.why.openPdf", { page: 1 })}
      </button>
    );
  };

  const renderHypCard = (r: SheetHypothesis) => {
    if (onlyAttention && r.verified) return null;
    const statusText = (strings.statusLabels[r.status] ?? r.status).replace(/^[✓✗◐○]\s*/, "");
    const evLabel = [r.table, r.printedPage ? t("c.brief.pageChip", { p: r.printedPage }) : null].filter(Boolean).join(" · ") || t("c.brief.pageChip", { p: r.pdfPage ?? "?" });
    const tone = !r.verified ? "hyp-card-warn" : r.status === "supported" ? "hyp-card-ok" : r.status === "not_supported" ? "hyp-card-fail" : "hyp-card-mixed";
    return (
      <article key={r.id} data-testid={`hyp-${r.id}`} className={`bento-card hyp-card ${tone}${isRowActive(r.naturalKey) ? " brief-row-active" : ""}`}>
        <div className="hyp-card-head">
          <div className="hyp-card-code">
            <strong>{r.code ?? "—"}</strong>
            {r.effectType && r.effectType !== "direct" && <span className="brief-subbadge">{r.effectType}</span>}
          </div>
          <div className="hyp-card-status">
            <span className={`status status-${r.status}`}>{statusText}</span>
            {!r.verified && <span className="badge badge-needs_attention brief-warn-mini">⚠</span>}
          </div>
        </div>
        <div className="hyp-card-rel">
          {r.relation}
          {r.repeats > 0 && <span className="muted"> (+{r.repeats})</span>}
        </div>
        <div className="hyp-card-foot">
          <span className="brief-stat-cell">{r.statistic || "—"}</span>
          <button type="button" className="brief-ev-btn" onClick={() => inspect(`${r.code ?? ""} ${r.relation}`.trim(), r.naturalKey, r.pdfPage)}>
            {evLabel}
          </button>
        </div>
      </article>
    );
  };

  const renderHypRow = (r: SheetHypothesis) => {
    if (onlyAttention && r.verified) return null;
    const statusText = (strings.statusLabels[r.status] ?? r.status).replace(/^[✓✗◐○]\s*/, "");
    const evLabel = [r.table, r.printedPage ? t("c.brief.pageChip", { p: r.printedPage }) : null].filter(Boolean).join(" · ") || t("c.brief.pageChip", { p: r.pdfPage ?? "?" });
    return (
      <tr key={r.id} data-testid={`hyp-${r.id}`} className={`${r.verified ? "" : "sheet-unverified"} ${isRowActive(r.naturalKey) ? "brief-row-active" : ""}`}>
        <th scope="row">
          <span>{r.code ?? "—"}</span>
          {r.effectType && r.effectType !== "direct" && <div className="brief-subbadge">{r.effectType}</div>}
        </th>
        <td>
          {r.relation}
          {r.repeats > 0 && <div className="muted">+{r.repeats}</div>}
        </td>
        <td className="brief-stat-cell">{r.statistic || "—"}</td>
        <td>
          <span className={`status status-${r.status}`}>{statusText}</span>
          {!r.verified && <div className="badge badge-needs_attention brief-warn-mini">⚠ {strings.unverifiedText}</div>}
        </td>
        <td>
          <button type="button" className="brief-ev-btn" onClick={() => inspect(`${r.code ?? ""} ${r.relation}`.trim(), r.naturalKey, r.pdfPage)}>
            {evLabel}
          </button>
        </td>
      </tr>
    );
  };

  return (
    <div className="brief-shell">
      <div className="brief-topbar">
        <nav className="brief-subnav" aria-label={strings.sheetTitle}>
          <a href="#brief-summary">{t("c.brief.nav.summary")}</a>
          <a href="#brief-model">{t("c.brief.nav.model")}</a>
          {sheet.studies.length > 0 && <a href="#brief-method">{t("c.brief.nav.method")}</a>}
          {sheet.measures.length > 0 && <a href="#brief-measures">{t("c.brief.nav.measures")}</a>}
          {(hasDiscussion || sheet.matrices.length > 0) && <a href="#brief-discussion">{t("c.brief.nav.discussion")}</a>}
        </nav>
        <button type="button" className="brief-pdf-toggle" onClick={() => setInspectorOpen((v) => !v)} data-testid="toggle-pdf-inspector">
          {inspectorOpen ? t("c.brief.hidePdf") : t("c.brief.showPdf")}
        </button>
      </div>

      <div
        ref={container}
        className={`brief-grid${inspectorOpen ? "" : " brief-grid-solo"}${dragging ? " dragging" : ""}`}
        style={inspectorOpen ? { ["--brief-left" as string]: `${split}%` } : undefined}
      >
        <section className="sheet brief-sheet" data-testid="paper-sheet" aria-label={strings.sheetTitle}>
          {/* 0. Vital Signs Strip */}
          <div className="vital-strip">
            <div className="vital-card">
              <div className="vital-label">{t("c.brief.vital.design")}</div>
              <div className="vital-value">
                {allDesigns.length > 0 ? allDesigns.map((d) => strings.designLabels[d] ?? d).join(", ") : "—"}
              </div>
              {allMethods.length > 0 && (
                <div className="vital-sub">{allMethods.map((m) => strings.methodLabels[m] ?? m).join(" · ")}</div>
              )}
            </div>

            <div className="vital-card">
              <div className="vital-label">{t("c.brief.vital.sample")}</div>
              <div className="vital-value">
                {vitalSigns.studyCount > 0
                  ? `${vitalSigns.studyCount === 1 ? t("c.brief.vital.studies", { n: 1 }) : t("c.brief.vital.studiesPlural", { n: vitalSigns.studyCount })}${vitalSigns.totalN > 0 ? ` · N = ${numbers.format(vitalSigns.totalN)}` : ""}`
                  : "—"}
              </div>
              {(allCountries.length > 0 || allMarkets.length > 0) && (
                <div className="vital-sub">
                  {[allCountries.map((c) => strings.countryNames[c] ?? c).join(", "), allMarkets.map((m) => m.toUpperCase()).join("/")].filter(Boolean).join(" · ")}
                </div>
              )}
            </div>

            <div className="vital-card">
              <div className="vital-label">{t("c.brief.vital.results")}</div>
              <div className="vital-value">
                {vitalSigns.testedCount > 0 ? t("c.brief.vital.supported", { s: vitalSigns.supportedCount, t: vitalSigns.testedCount }) : "—"}
              </div>
              {vitalSigns.testedCount > 0 && (
                <div className="vital-bar" aria-hidden="true">
                  <div className="vital-bar-fill" style={{ width: `${supportPct}%` }} />
                </div>
              )}
            </div>

            <button
              type="button"
              className={`vital-card vital-card-btn${onlyAttention ? " vital-card-active" : ""}`}
              onClick={() => setOnlyAttention((v) => !v)}
              title={t("c.brief.filter.attention")}
            >
              <div className="vital-label">{t("c.brief.vital.trust")}</div>
              <div className="vital-value">
                {vitalSigns.checkableFields > 0
                  ? t("c.brief.vital.verified", { v: vitalSigns.verifiedFields, c: vitalSigns.checkableFields })
                  : "—"}
              </div>
              <div className="vital-sub">{t("c.brief.filter.attention")}</div>
            </button>
          </div>

          {/* 1. Executive Takeaway (Bento Cards) */}
          <div id="brief-summary" className="brief-card">
            <div className="brief-card-head">
              <h2>{strings.sheetTitle}</h2>
              <span className="muted brief-ai-badge">{t("c.brief.aiNote")}</span>
            </div>

            {(sheet.question || statementDetails.theoretical.length > 0 || strings.gapText) && (
              <div className="bento-two-col">
                {sheet.question && (
                  <article className="bento-card" data-testid="sheet-question">
                    <div className="bento-eyebrow">{strings.questionH}</div>
                    <div className="bento-body-strong">{sheet.question.text}</div>
                    <div className="bento-foot">{renderPageChip(strings.questionH, undefined, sheet.question.page)}</div>
                  </article>
                )}

                {(statementDetails.theoretical.length > 0 || strings.gapText) && (
                  <article className="bento-card" data-testid="sheet-what">
                    <div className="bento-eyebrow">{strings.whatH}</div>
                    {strings.gapText && <div className="brief-gap-pill">{strings.gapText}</div>}
                    {statementDetails.theoretical.length > 0 && (
                      <ul className="bento-list">
                        {statementDetails.theoretical.map((item) => (
                          <li key={item.naturalKey}>
                            {item.text} {renderPageChip(strings.whatH, item.naturalKey, item.pdfPage)}
                          </li>
                        ))}
                      </ul>
                    )}
                  </article>
                )}
              </div>
            )}

            {sheet.conclusions.length > 0 && (
              <div className="sheet-block" data-testid="sheet-conclusions">
                <h3>{strings.conclusionsH}</h3>
                <div className="bento-two-col">
                  {sheet.conclusions.map((c, i) => (
                    <article key={i} className="bento-card bento-card-compact">
                      <div className="bento-num-head">
                        <span className="bento-num">{String(i + 1).padStart(2, "0")}</span>
                        {renderPageChip(strings.conclusionsH, undefined, c.page)}
                      </div>
                      <p className="bento-body">{c.text}</p>
                    </article>
                  ))}
                </div>
              </div>
            )}

            {(sheet.coreTheories.length > 0 || sheet.mentionedTheories.length > 0) && (
              <div className="sheet-block" data-testid="sheet-theories">
                <h3>{strings.theoriesH}</h3>
                <div className="paper-pivot-row">
                  {sheet.coreTheories.map((th) => (
                    <Link key={th.name} href={`/?theory=${encodeURIComponent(th.name)}`} className="anatomy-pill anatomy-theory">
                      {th.name} ({strings.theoryRoleLabels[th.role] ?? th.role})
                    </Link>
                  ))}
                  {sheet.mentionedTheories.length > 0 && (
                    <button type="button" className="brief-more-btn" onClick={() => setShowMentioned((v) => !v)}>
                      {showMentioned ? "−" : t("c.brief.mentionedTheories", { n: sheet.mentionedTheories.length })}
                    </button>
                  )}
                </div>
                {showMentioned && sheet.mentionedTheories.length > 0 && (
                  <div className="paper-pivot-row brief-mentioned-row">
                    {sheet.mentionedTheories.map((th) => (
                      <Link key={th.name} href={`/?theory=${encodeURIComponent(th.name)}`} className="anatomy-pill">
                        {th.name}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}

            {sheet.abstract && strings.abstractH && (
              <details className="sheet-block" data-testid="sheet-abstract">
                <summary>{strings.abstractH}</summary>
                {sheet.abstract.text.split("\n\n").map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </details>
            )}
          </div>

          {/* 2. Construct Role Map + Hypotheses */}
          <div id="brief-model" className="brief-card">
            {hasRoles && (
              <div className="role-map" aria-label={t("c.brief.roleMap")}>
                <div className="role-map-title">{t("c.brief.roleMap")}</div>
                <div className="role-map-grid">
                  {roles.ivs.length > 0 && (
                    <div className="role-box">
                      <span className="role-box-label">{t("c.brief.role.iv")}</span>
                      <div className="role-chips">
                        {roles.ivs.map((v) => (
                          <span key={v} className="role-chip role-chip-iv">{v}</span>
                        ))}
                      </div>
                    </div>
                  )}
                  {(roles.mediators.length > 0 || roles.moderators.length > 0) && (
                    <div className="role-box">
                      {roles.mediators.length > 0 && (
                        <>
                          <span className="role-box-label">{t("c.brief.role.med")}</span>
                          <div className="role-chips">
                            {roles.mediators.map((v) => (
                              <span key={v} className="role-chip role-chip-med">{v}</span>
                            ))}
                          </div>
                        </>
                      )}
                      {roles.moderators.length > 0 && (
                        <>
                          <span className="role-box-label">{t("c.brief.role.mod")}</span>
                          <div className="role-chips">
                            {roles.moderators.map((v) => (
                              <span key={v} className="role-chip role-chip-mod">{v}</span>
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                  )}
                  {roles.dvs.length > 0 && (
                    <div className="role-box">
                      <span className="role-box-label">{t("c.brief.role.dv")}</span>
                      <div className="role-chips">
                        {roles.dvs.map((v) => (
                          <span key={v} className="role-chip role-chip-dv">{v}</span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="sheet-block" data-testid="sheet-hypotheses">
              <div className="brief-card-head">
                <h3>{strings.hypH}</h3>
                <div className="brief-head-controls">
                  {sheet.otherPathsByStudy.length > 0 && (
                    <div className="brief-seg">
                      <button type="button" aria-pressed={!showAllPaths} onClick={() => setShowAllPaths(false)}>
                        {t("c.brief.filter.main", { n: sheet.hypothesisCount })}
                      </button>
                      <button type="button" aria-pressed={showAllPaths} onClick={() => setShowAllPaths(true)}>
                        {t("c.brief.filter.all", { n: totalPathsCount })}
                      </button>
                    </div>
                  )}
                  <div className="brief-seg">
                    <button type="button" aria-pressed={hypView === "cards"} onClick={() => setHypView("cards")}>
                      {t("c.brief.view.cards")}
                    </button>
                    <button type="button" aria-pressed={hypView === "table"} onClick={() => setHypView("table")}>
                      {t("c.brief.view.table")}
                    </button>
                  </div>
                </div>
              </div>

              {displayedGroups.length === 0 ? (
                <p className="muted">{strings.hypEmpty}</p>
              ) : hypView === "cards" ? (
                <div className="hyp-groups">
                  {displayedGroups.map((study, idx) => (
                    <div key={`${study.studyId}-${idx}`} className="hyp-study-group">
                      {displayedGroups.length > 1 && <div className="hyp-study-title">{study.label}</div>}
                      <div className="bento-two-col">{study.rows.map(renderHypCard)}</div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="matrix-scroll">
                  <table className="sheet-table">
                    <thead>
                      <tr>
                        <th>{strings.colH}</th>
                        <th>{strings.colRelation}</th>
                        <th>{strings.colStat}</th>
                        <th>{strings.colResult}</th>
                        <th>{strings.colEvidence}</th>
                      </tr>
                    </thead>
                    {displayedGroups.map((study, idx) => (
                      <tbody key={`${study.studyId}-${idx}`}>
                        <tr className="sheet-study">
                          <th colSpan={5}>{study.label}</th>
                        </tr>
                        {study.rows.map(renderHypRow)}
                      </tbody>
                    ))}
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* 3. Methodological Rigor */}
          {sheet.studies.length > 0 && (
            <div id="brief-method" className="brief-card" data-testid="sheet-design">
              <h3>{strings.designH}</h3>
              <div className="study-rigor-grid">
                {sheet.studies.map((s) => {
                  const hasStrictCmb = (s.cmbStatistical?.length ?? 0) > 0 && !s.cmbWeakOnly;
                  const hasHarmanOnly = (s.cmbStatistical?.length ?? 0) > 0 && Boolean(s.cmbWeakOnly);
                  return (
                    <article key={s.studyId} className="study-rigor-card">
                      <div className="study-rigor-head">
                        <strong>{s.label}</strong>
                        <div className="study-rigor-meta">
                          {s.design && <span className="anatomy-pill">{strings.designLabels[s.design] ?? s.design}</span>}
                          {s.n != null && <span className="anatomy-pill anatomy-n">N = {numbers.format(s.n)}</span>}
                          {s.sampleType && <span className="anatomy-pill">{strings.sampleLabels[s.sampleType] ?? s.sampleType}</span>}
                          {s.countries.length > 0 && (
                            <span className="anatomy-pill">{s.countries.map((c) => strings.countryNames[c] ?? c).join(", ")}</span>
                          )}
                          {s.marketType && <span className="anatomy-pill">{s.marketType.toUpperCase()}</span>}
                        </div>
                      </div>
                      <dl className="study-rigor-dl">
                        {(s.analysisMethods?.length ?? 0) > 0 && (
                          <div>
                            <dt>{t("c.brief.method.analysis")}</dt>
                            <dd>
                              {s.analysisMethods!.map((m) => strings.methodLabels[m] ?? m).join(", ")}
                              {s.software ? ` (${s.software})` : ""}
                            </dd>
                          </div>
                        )}
                        {s.timeDesign && (
                          <div>
                            <dt>{t("c.brief.method.time")}</dt>
                            <dd>{strings.timeLabels[s.timeDesign] ?? s.timeDesign}</dd>
                          </div>
                        )}
                        <div>
                          <dt>{t("c.brief.method.cmb")}</dt>
                          <dd className={hasStrictCmb ? "status-supported" : hasHarmanOnly ? "brief-warn-text" : "muted"}>
                            {hasStrictCmb
                              ? t("c.brief.method.cmbStrict", { list: s.cmbStatistical!.join(", ") })
                              : hasHarmanOnly
                                ? t("c.brief.method.cmbHarman")
                                : t("c.brief.method.cmbNone")}
                          </dd>
                        </div>
                        {(s.endogeneityMethods?.length ?? 0) > 0 && !s.endogeneityMethods?.includes("none_reported") && (
                          <div>
                            <dt>{t("c.brief.method.endo")}</dt>
                            <dd>{s.endogeneityMethods!.join(", ")}</dd>
                          </div>
                        )}
                        {s.manipulationCheck && s.manipulationCheck !== "not_reported" && (
                          <div>
                            <dt>{t("c.brief.method.manip")}</dt>
                            <dd>{s.manipulationCheck}</dd>
                          </div>
                        )}
                      </dl>
                      {s.naturalKey && (
                        <div className="study-rigor-foot">
                          {renderPageChip(s.label, s.naturalKey, s.evidencePage)}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </div>
          )}

          {/* 4. Scales & Reliability (Card Grid) */}
          {sheet.measures.length > 0 && (
            <div id="brief-measures" className="brief-card" data-testid="sheet-measures">
              <h3>{t("c.brief.measures.h")}</h3>
              <div className="bento-two-col">
                {sheet.measures.map((m: SheetMeasure) => {
                  const isExpanded = expandedMeasures.has(m.id);
                  const hasDetails = Boolean(m.definition) || m.items.length > 0;
                  const lowAlpha = m.alpha !== null && m.alpha < 0.7;
                  const lowAve = m.ave !== null && m.ave < 0.5;
                  const itemCount = m.nItems != null ? m.nItems : m.items.length > 0 ? m.items.length : null;
                  return (
                    <article key={m.id} className={`bento-card measure-card${isRowActive(m.naturalKey) ? " brief-row-active" : ""}`}>
                      <div className="measure-card-eyebrow">
                        <span>{m.scaleSource ?? "—"}</span>
                        {itemCount != null && <span> · {itemCount} items</span>}
                        {m.adapted && <span className="brief-subbadge">{t("c.brief.measures.adapted")}</span>}
                      </div>
                      <div className="measure-card-title">
                        <strong>{m.constructOriginal}</strong>
                        {m.canonicalName && m.canonicalName.toLowerCase() !== m.constructOriginal.toLowerCase() && (
                          <div className="muted brief-subtext">
                            {m.canonicalConstructId ? (
                              <Link href={`/concepts/${m.canonicalConstructId}`}>{m.canonicalName}</Link>
                            ) : (
                              m.canonicalName
                            )}
                          </div>
                        )}
                        {sheet.studies.length > 1 && <div className="muted brief-subtext">{m.studyLabel}</div>}
                      </div>
                      <div className="measure-metrics-strip">
                        <div className={`measure-metric${lowAlpha ? " brief-warn-text" : ""}`}>
                          <span>α</span>
                          <strong>{fmtMetric(m.alpha)}</strong>
                        </div>
                        <div className="measure-metric">
                          <span>CR</span>
                          <strong>{fmtMetric(m.cr)}</strong>
                        </div>
                        <div className={`measure-metric${lowAve ? " brief-warn-text" : ""}`}>
                          <span>AVE</span>
                          <strong>{fmtMetric(m.ave)}</strong>
                        </div>
                        {m.htmtMax != null && (
                          <div className="measure-metric">
                            <span>HTMT</span>
                            <strong>≤ {fmtMetric(m.htmtMax)}</strong>
                          </div>
                        )}
                      </div>
                      <div className="measure-card-foot">
                        {hasDetails ? (
                          <button type="button" className="brief-more-btn" onClick={() => toggleMeasure(m.id)}>
                            {isExpanded ? t("c.brief.measures.hideItems") : t("c.brief.measures.viewItems", { n: m.items.length || 1 })}
                          </button>
                        ) : (
                          <span />
                        )}
                        {renderPageChip(m.constructOriginal, m.naturalKey, m.pdfPage)}
                      </div>
                      {isExpanded && hasDetails && (
                        <div className="measure-items-drawer">
                          {m.definition && (
                            <p className="measure-def">
                              <strong>{t("c.brief.measures.definition")}</strong> {m.definition}
                            </p>
                          )}
                          {m.items.length > 0 && (
                            <ol className="measure-items-list">
                              {m.items.map((item, idx) => (
                                <li key={idx}>{item}</li>
                              ))}
                            </ol>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </div>
          )}

          {/* 5. Discussion, Limitations & Correlation Matrix */}
          {(hasDiscussion || sheet.matrices.length > 0) && (
            <div id="brief-discussion" className="brief-card">
              {hasDiscussion && (
                <div className="sheet-columns">
                  {statementDetails.limitations.length > 0 && (
                    <div className="sheet-block" data-testid="sheet-limits">
                      <h3>{strings.limitsH}</h3>
                      <ul>
                        {(showAllLimits ? statementDetails.limitations : statementDetails.limitations.slice(0, 3)).map((item) => (
                          <li key={item.naturalKey}>
                            {item.text} {renderPageChip(strings.limitsH, item.naturalKey, item.pdfPage)}
                          </li>
                        ))}
                      </ul>
                      {statementDetails.limitations.length > 3 && !showAllLimits && (
                        <button type="button" className="brief-more-btn" onClick={() => setShowAllLimits(true)}>
                          {strings.moreLabel.replace("{n}", String(statementDetails.limitations.length - 3))}
                        </button>
                      )}
                    </div>
                  )}

                  {statementDetails.future.length > 0 && (
                    <div className="sheet-block" data-testid="sheet-future">
                      <h3>{strings.futureH}</h3>
                      <ul>
                        {(showAllFuture ? statementDetails.future : statementDetails.future.slice(0, 3)).map((item) => (
                          <li key={item.naturalKey}>
                            {item.text} {renderPageChip(strings.futureH, item.naturalKey, item.pdfPage)}
                          </li>
                        ))}
                      </ul>
                      {statementDetails.future.length > 3 && !showAllFuture && (
                        <button type="button" className="brief-more-btn" onClick={() => setShowAllFuture(true)}>
                          {strings.moreLabel.replace("{n}", String(statementDetails.future.length - 3))}
                        </button>
                      )}
                    </div>
                  )}

                  {statementDetails.practical.length > 0 && (
                    <div className="sheet-block" data-testid="sheet-practical">
                      <h3>{strings.practicalH}</h3>
                      <ul>
                        {(showAllPractical ? statementDetails.practical : statementDetails.practical.slice(0, 3)).map((item) => (
                          <li key={item.naturalKey}>
                            {item.text} {renderPageChip(strings.practicalH, item.naturalKey, item.pdfPage)}
                          </li>
                        ))}
                      </ul>
                      {statementDetails.practical.length > 3 && !showAllPractical && (
                        <button type="button" className="brief-more-btn" onClick={() => setShowAllPractical(true)}>
                          {strings.moreLabel.replace("{n}", String(statementDetails.practical.length - 3))}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}

              {sheet.matrices.length > 0 && (
                <details className="sheet-block brief-matrix-details">
                  <summary>{t("c.brief.matrix.h", { n: sheet.matrices.length })}</summary>
                  {sheet.matrices.map((mx) => (
                    <div key={mx.id} className="brief-matrix-wrap">
                      <div className="brief-matrix-head">
                        <strong>
                          {mx.studyLabel} · {mx.sourceTable} {mx.n ? `(N = ${numbers.format(mx.n)})` : ""}
                        </strong>
                        <span className="muted">
                          {t("c.brief.matrix.diag", { diag: mx.diagonalType, corr: mx.correlationType })}{" "}
                          {renderPageChip(mx.sourceTable, mx.naturalKey, mx.pdfPage)}
                        </span>
                      </div>
                      <div className="matrix-scroll">
                        <table className="sheet-table corr-table">
                          <thead>
                            <tr>
                              <th>#</th>
                              <th>Biến</th>
                              <th>Mean</th>
                              <th>SD</th>
                              {mx.variables.map((_, j) => (
                                <th key={j}>{j + 1}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {mx.variables.map((v, i) => {
                              const d = mx.descriptives[i];
                              return (
                                <tr key={i}>
                                  <td>{i + 1}</td>
                                  <th scope="row">{v}</th>
                                  <td>{d?.mean != null ? d.mean.toFixed(2) : "—"}</td>
                                  <td>{d?.sd != null ? d.sd.toFixed(2) : "—"}</td>
                                  {mx.variables.map((_, j) => {
                                    if (i === j) return <td key={j} className="corr-diag">—</td>;
                                    if (j > i) return <td key={j} />;
                                    const val = mx.cells[`${i},${j}`];
                                    return <td key={j}>{val != null ? fmtMetric(val) : "—"}</td>;
                                  })}
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ))}
                </details>
              )}
            </div>
          )}

          <p className="muted sheet-note">{strings.noteText}</p>
        </section>

        {inspectorOpen && (
          <>
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label={t("c.splitter")}
              aria-valuenow={split}
              aria-valuemin={SPLIT_MIN}
              aria-valuemax={SPLIT_MAX}
              tabIndex={0}
              className="splitter brief-splitter"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              onKeyDown={onKeyDown}
            />

            <aside className="brief-inspector" aria-label={t("c.brief.inspector.h")}>
              <div className="inspector-evidence-bar">
                <div className="inspector-evidence-head">
                  <strong>{active ? active.label : t("c.brief.inspector.h")}</strong>
                  {active?.field && (
                    <span className={`badge badge-${active.field.badge}`}>{t(`c.badge.${active.field.badge}`)}</span>
                  )}
                </div>
                {active?.field?.evidence_quote ? (
                  <blockquote className="inspector-quote">“{active.field.evidence_quote}”</blockquote>
                ) : (
                  <p className="muted inspector-hint">{t("c.brief.inspector.empty")}</p>
                )}
                {active?.field && (active.field.check_results.checks?.length ?? 0) > 0 && (
                  <ul className="inspector-checks">
                    {active.field.check_results.checks!.slice(0, 3).map((chk) => (
                      <li key={chk.name} className={chk.passed ? "check-pass" : "check-fail"}>
                        {chk.passed ? "✓" : t("c.why.failed")} {chk.detail}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="inspector-pdf-box">
                {access.canView ? (
                  <PdfViewer
                    paperId={paperId}
                    page={active?.page ?? 1}
                    printedPage={active?.field?.printed_page ?? null}
                    highlight={active?.field?.highlight ?? null}
                    hasQuote={Boolean(active?.field?.evidence_quote) && active?.field?.pdf_page_index != null}
                    canDownload={canDownload}
                    fieldKey={active ? `${active.field?.id ?? active.page}:${active.visit}` : null}
                  />
                ) : (
                  <div className="pdf-restricted" data-testid="pdf-restricted">
                    <p>
                      <strong>{t("c.restricted.lead")}</strong>
                      {t("c.restricted.rest")}
                    </p>
                    <p>
                      {access.oaUrl && (
                        <a href={access.oaUrl} target="_blank" rel="noreferrer" data-testid="link-oa">
                          {t("c.restricted.oa")}
                        </a>
                      )}
                      {access.oaUrl && access.doiUrl && " · "}
                      {access.doiUrl && (
                        <a href={access.doiUrl} target="_blank" rel="noreferrer" data-testid="link-doi">
                          {t("c.restricted.doi")}
                        </a>
                      )}
                      {!access.oaUrl && !access.doiUrl && <span className="muted">{t("c.restricted.none")}</span>}
                    </p>
                  </div>
                )}
              </div>
            </aside>
          </>
        )}
      </div>
    </div>
  );
}
