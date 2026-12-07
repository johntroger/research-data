"use client";

import Link from "next/link";
import { useState } from "react";
import type { PairInspection } from "@/lib/evidence-map";
import type { CorrelationForestPoint } from "@/lib/forest";
import { apaNumber, formatEstimate, formatP, isVerified, paperLabel, type PathRow } from "@/lib/relations";
import { academicSentence } from "@/lib/sentence";

export interface PairInspectorLabels {
  placeholder: string;
  close: string;
  openDiscover: string;
  openMatrix: string;
  warnBias: string;
  corrTitle: string;
  corrNote: string;
  corrFewStudies: string;
  corrEmpty: string;
  pathsTitle: string;
  covariates: string;
  noCovariates: string;
  expTitle: string;
  contextTitle: string;
  contextNote: string;
  medModTitle: string;
  openPdf: string;
  copySentence: string;
  copied: string;
  exportCsvPair: string;
  estimateLabels: Record<string, string>;
  designLabels: Record<string, string>;
  sampleLabels: Record<string, string>;
  countryLabels: Record<string, string>;
  statusLabels: Record<string, string>;
}

function CorrelationForestSvg({ points }: { points: CorrelationForestPoint[] }) {
  const rowH = 26;
  const left = 210;
  const width = 560;
  const plotW = width - left - 24;
  const height = points.length * rowH + 36;
  const x = (v: number) => left + ((Math.max(-1, Math.min(1, v)) + 1) / 2) * plotW;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="map-forest-svg" role="img" aria-label="Correlation forest plot">
      <line x1={x(0)} x2={x(0)} y1={8} y2={height - 24} stroke="currentColor" strokeDasharray="4 3" opacity={0.45} />
      {points.map((p, i) => {
        const y = 20 + i * rowH;
        const size = Math.max(5, Math.min(11, Math.round(Math.sqrt(p.n) / 3)));
        const short = p.label.length > 30 ? `${p.label.slice(0, 29)}…` : p.label;
        return (
          <g key={p.id}>
            <text x={left - 8} y={y + 4} textAnchor="end" fontSize={11} fill="currentColor">
              {short}
            </text>
            <line x1={x(p.low)} x2={x(p.high)} y1={y} y2={y} stroke="#0f766e" strokeWidth={1.6} />
            <rect x={x(p.r) - size / 2} y={y - size / 2} width={size} height={size} fill="#0f766e" rx={1.5} />
          </g>
        );
      })}
      {[-1, -0.5, 0, 0.5, 1].map((tick) => (
        <text key={tick} x={x(tick)} y={height - 6} textAnchor="middle" fontSize={10.5} fill="currentColor" opacity={0.7}>
          {tick === 0 ? "0" : tick.toFixed(1)}
        </text>
      ))}
    </svg>
  );
}

function CopySentenceBtn({ row, copyLabel, copiedLabel }: { row: PathRow; copyLabel: string; copiedLabel: string }) {
  const [done, setDone] = useState(false);
  const sentence = academicSentence(row);
  if (!sentence) return null;
  return (
    <button
      type="button"
      className="btn-inline"
      onClick={() => {
        navigator.clipboard?.writeText(sentence).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1800);
        });
      }}
    >
      {done ? copiedLabel : copyLabel}
    </button>
  );
}

export function PairInspector({
  inspection,
  labels,
  onClose,
}: {
  inspection: PairInspection | null;
  labels: PairInspectorLabels;
  onClose: () => void;
}) {
  if (!inspection) {
    return (
      <aside className="map-inspector map-inspector-empty" data-testid="map-inspector-empty">
        <p className="muted">{labels.placeholder}</p>
      </aside>
    );
  }

  const { iv, dv, summaryStats, correlationForest, byEstimateType, experimentalEffects, contextBreakdown, mediatedPaths, moderatedPaths } = inspection;
  const discoverHref = `/?a=${encodeURIComponent(iv.canonical_name)}&b=${encodeURIComponent(dv.canonical_name)}#results`;
  const matrixHref = `/matrix?a=${encodeURIComponent(iv.canonical_name)}&b=${encodeURIComponent(dv.canonical_name)}`;
  const warnPct = Math.round(summaryStats.warnShare * 100);

  return (
    <aside className="map-inspector" data-testid="map-inspector">
      <div className="map-inspector-head">
        <div>
          <div className="map-inspector-pair">
            <Link href={`/concepts/${iv.id}`}>{iv.canonical_name}</Link>
            <span aria-hidden="true"> → </span>
            <Link href={`/concepts/${dv.id}`}>{dv.canonical_name}</Link>
          </div>
          <p className="muted map-inspector-meta">
            {summaryStats.papers} papers · {summaryStats.studies} studies · {summaryStats.totalTests} tests
            {" · "}✓{summaryStats.supported} ✗{summaryStats.notSupported}
            {summaryStats.mixed > 0 ? ` ◐${summaryStats.mixed}` : ""}
          </p>
        </div>
        <button type="button" className="btn-ghost" onClick={onClose} aria-label={labels.close}>
          ✕
        </button>
      </div>

      <div className="map-inspector-links">
        <Link href={discoverHref} className="btn-secondary">
          {labels.openDiscover}
        </Link>
        <Link href={matrixHref} className="btn-secondary">
          {labels.openMatrix}
        </Link>
        <a
          href={`/map/csv?iv=${encodeURIComponent(iv.id)}&dv=${encodeURIComponent(dv.id)}`}
          download
          className="btn-secondary"
          data-testid="map-export-csv-pair"
        >
          {labels.exportCsvPair}
        </a>
      </div>

      {warnPct > 20 && (
        <p className="map-inspector-warn">{labels.warnBias.replace("{pct}", String(warnPct))}</p>
      )}

      {/* 1. Raw correlation r forest plot (MASEM) */}
      <section className="map-inspector-section">
        <h3>{labels.corrTitle}</h3>
        {correlationForest.points.length === 0 ? (
          <p className="muted">{labels.corrEmpty}</p>
        ) : (
          <>
            {correlationForest.drawable ? (
              <CorrelationForestSvg points={correlationForest.points} />
            ) : (
              <p className="muted">{labels.corrFewStudies.replace("{n}", String(correlationForest.studies))}</p>
            )}
            <div className="map-inspector-table-wrap">
              <table className="map-mini-table">
                <thead>
                  <tr>
                    <th>Study</th>
                    <th>r</th>
                    <th>95% CI</th>
                    <th>n</th>
                    <th>Table</th>
                  </tr>
                </thead>
                <tbody>
                  {correlationForest.points.map((pt) => (
                    <tr key={pt.id}>
                      <td>{pt.label}</td>
                      <td>{apaNumber(pt.r, true)}</td>
                      <td>
                        [{apaNumber(pt.low, true)}, {apaNumber(pt.high, true)}]
                      </td>
                      <td>{pt.n}</td>
                      <td>
                        <Link href={`/papers/${pt.paperId}`}>
                          {pt.sourceTable}
                          {pt.printedPage ? ` (p. ${pt.printedPage})` : ""}
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="muted map-inspector-note">{labels.corrNote}</p>
          </>
        )}
      </section>

      {/* 2. Regression / SEM path coefficients grouped strictly by estimate_type */}
      {byEstimateType.length > 0 && (
        <section className="map-inspector-section">
          <h3>{labels.pathsTitle}</h3>
          {byEstimateType.map((grp) => (
            <div key={grp.kind} className="map-estimate-group">
              <h4>
                {labels.estimateLabels[grp.kind] ?? grp.kind} ({grp.rows.length})
              </h4>
              <ul className="map-path-list">
                {grp.rows.map((r) => {
                  const verified = isVerified(r);
                  return (
                    <li key={r.id} className="map-path-item">
                      <div className="map-path-top">
                        <strong>
                          {paperLabel(r.papers)} ({r.papers?.year ?? "?"})
                        </strong>
                        <span className={`badge badge-${r.badge}`}>{verified ? "✓" : "⚠"}</span>
                      </div>
                      <div className="map-path-stats">
                        <span>{formatEstimate(r)}</span>
                        {formatP(r) && <span>{formatP(r)}</span>}
                        <span>{labels.statusLabels[r.status] ?? r.status}</span>
                      </div>
                      <div className="map-path-cov">
                        <span className="muted">{labels.covariates} </span>
                        {r.model_covariates && r.model_covariates.length > 0 ? r.model_covariates.join(", ") : <span className="muted">{labels.noCovariates}</span>}
                      </div>
                      <div className="map-path-actions">
                        <Link href={`/papers/${r.paper_id}?focus=${encodeURIComponent(r.natural_key)}`}>
                          {labels.openPdf}
                          {r.evidence?.printed_page ? ` (p. ${r.evidence.printed_page})` : ""}
                        </Link>
                        <CopySentenceBtn row={r} copyLabel={labels.copySentence} copiedLabel={labels.copied} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </section>
      )}

      {/* 3. Descriptive experimental Cohen's d */}
      {experimentalEffects.length > 0 && (
        <section className="map-inspector-section">
          <h3>{labels.expTitle}</h3>
          <div className="map-inspector-table-wrap">
            <table className="map-mini-table">
              <thead>
                <tr>
                  <th>Contrast</th>
                  <th>d</th>
                  <th>95% CI</th>
                  <th>n</th>
                </tr>
              </thead>
              <tbody>
                {experimentalEffects.map((ef, idx) => (
                  <tr key={`${ef.studyId}-${idx}`}>
                    <td>
                      {ef.groupA} vs. {ef.groupB}
                    </td>
                    <td>{apaNumber(ef.d, false)}</td>
                    <td>
                      [{apaNumber(ef.ciLow, false)}, {apaNumber(ef.ciHigh, false)}]
                    </td>
                    <td>
                      {ef.nA} / {ef.nB}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* 4. Mediation & Moderation mechanisms */}
      {(mediatedPaths.length > 0 || moderatedPaths.length > 0) && (
        <section className="map-inspector-section">
          <h3>{labels.medModTitle}</h3>
          <ul className="map-path-list">
            {[...mediatedPaths, ...moderatedPaths].map((r) => (
              <li key={r.id} className="map-path-item">
                <div className="map-path-top">
                  <strong>
                    {paperLabel(r.papers)} ({r.papers?.year ?? "?"})
                  </strong>
                  <span>{r.effect_type}</span>
                </div>
                <div className="map-path-stats">
                  {r.mediator_labels.length > 0 && <span>M: {r.mediator_labels.join(", ")}</span>}
                  {r.moderator_labels.length > 0 && <span>W: {r.moderator_labels.join(", ")}</span>}
                  <span>{formatEstimate(r)}</span>
                </div>
                <div className="map-path-actions">
                  <Link href={`/papers/${r.paper_id}?focus=${encodeURIComponent(r.natural_key)}`}>
                    {labels.openPdf}
                    {r.evidence?.printed_page ? ` (p. ${r.evidence.printed_page})` : ""}
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 5. Descriptive Context Breakdown */}
      {(contextBreakdown.byDesign.length > 0 || contextBreakdown.byCountry.length > 0) && (
        <section className="map-inspector-section">
          <h3>{labels.contextTitle}</h3>
          <p className="muted map-inspector-note">{labels.contextNote}</p>
          <div className="map-context-chips">
            {contextBreakdown.byDesign.map((d) => (
              <span key={`des-${d.label}`} className="map-context-chip">
                {labels.designLabels[d.label] ?? d.label}: {d.papers}p · {d.tests}t (✓{d.supported})
              </span>
            ))}
            {contextBreakdown.byCountry.map((c) => (
              <span key={`cty-${c.label}`} className="map-context-chip">
                {labels.countryLabels[c.label] ?? c.label}: {c.papers}p · {c.tests}t
              </span>
            ))}
          </div>
        </section>
      )}
    </aside>
  );
}
