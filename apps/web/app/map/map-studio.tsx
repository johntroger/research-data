"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { ConceptConditionRow, ConceptDetail } from "@/lib/concepts";
import {
  buildEvidenceStudio,
  buildPairInspection,
  cellKey,
  type MapEvidenceLayer,
  type PaperGapRecord,
  type StudioCell,
  type StudioCorrelationInput,
} from "@/lib/evidence-map";
import type { PathRow } from "@/lib/relations";
import { GapStudioView, type GapStudioLabels } from "./gap-studio";
import { NomologicalGraphView, type NomologicalGraphLabels } from "./nomological-graph";
import { PairInspector, type PairInspectorLabels } from "./pair-inspector";

export type MapColorMode = "support" | "sign" | "density";
export type MapViewMode = "heatmap" | "network" | "gaps";

export interface MapStudioLabels {
  title: string;
  subtitle: string;
  summaryBefore: string;
  summaryLink: string;
  summaryAfter: string;
  corner: string;
  emptyMap: string;
  emptyCellLabel: string;
  cellTitle: string;
  papersSg: string;
  papersPl: string;
  testsSg: string;
  testsPl: string;
  kpiPairs: string;
  kpiPlaced: string;
  kpiCorrelations: string;
  kpiContested: string;
  searchPlaceholder: string;
  ivDomainLabel: string;
  dvDomainLabel: string;
  allDomains: string;
  layerLabel: string;
  layerDirect: string;
  layerMediated: string;
  layerModerated: string;
  layerAll: string;
  layerCorrelation: string;
  colorByLabel: string;
  colorSupport: string;
  colorSign: string;
  colorDensity: string;
  toggleRollup: string;
  toggleEmpty: string;
  toggleWarn: string;
  legendSupported: string;
  legendMixed: string;
  legendRejected: string;
  legendUnverified: string;
  legendGap: string;
  legendSelf: string;
  mobilePickIv: string;
  mobilePickDv: string;
  mobileAll: string;
  viewHeatmap: string;
  viewNetwork: string;
  viewGaps: string;
  exportCsvAll: string;
  domainLabels: Record<string, string>;
  inspector: PairInspectorLabels;
  network: NomologicalGraphLabels;
  gaps: GapStudioLabels;
}

const DOMAINS = ["social_media", "branding", "ethics", "consumer_behavior"] as const;

function cellBackground(cell: StudioCell, mode: MapColorMode, maxTests: number): string | undefined {
  if (mode === "density") {
    const ratio = maxTests > 0 ? Math.min(1, cell.tests / maxTests) : 0;
    const light = Math.round(94 - ratio * 28);
    return `hsl(214 68% ${light}%)`;
  }
  if (mode === "sign") {
    if (cell.dominantSign === "positive") return "hsl(152 46% 85%)";
    if (cell.dominantSign === "negative") return "hsl(4 64% 87%)";
    if (cell.dominantSign === "mixed") return "hsl(40 78% 85%)";
    return undefined;
  }
  if (cell.supportShare === null) return undefined;
  return `hsl(${Math.round(cell.supportShare * 130)} 52% 83%)`;
}

export function MapStudio({
  concepts,
  paths,
  correlations,
  conditionCells,
  paperGaps,
  initialIv,
  initialDv,
  initialFocus,
  lang,
  labels,
}: {
  concepts: ConceptDetail[];
  paths: PathRow[];
  correlations: StudioCorrelationInput[];
  conditionCells: (ConceptConditionRow & { dvConstructId: string | null })[];
  paperGaps: PaperGapRecord[];
  initialIv: string | null;
  initialDv: string | null;
  initialFocus?: string | null;
  lang: "vi" | "en";
  labels: MapStudioLabels;
}) {
  const [viewMode, setViewMode] = useState<MapViewMode>(initialFocus ? "network" : "heatmap");
  const [search, setSearch] = useState("");
  const [ivDomain, setIvDomain] = useState("all");
  const [dvDomain, setDvDomain] = useState("all");
  const [layer, setLayer] = useState<MapEvidenceLayer>("direct");
  const [colorMode, setColorMode] = useState<MapColorMode>("support");
  const [rollupChildren, setRollupChildren] = useState(false);
  const [includeEmpty, setIncludeEmpty] = useState(false);
  const [includeWarn, setIncludeWarn] = useState(false);
  const [selectedPair, setSelectedPair] = useState<{ iv: string; dv: string } | null>(
    initialIv && initialDv ? { iv: initialIv, dv: initialDv } : null,
  );
  const [mobileIv, setMobileIv] = useState("all");
  const [mobileDv, setMobileDv] = useState("all");

  const studio = useMemo(
    () =>
      buildEvidenceStudio({
        concepts,
        paths,
        correlations,
        paperGaps,
        filters: {
          ivDomains: ivDomain === "all" ? [] : [ivDomain],
          dvDomains: dvDomain === "all" ? [] : [dvDomain],
          layer,
          rollupChildren,
          includeEmptyConcepts: includeEmpty,
          includeWarn,
          search,
        },
      }),
    [concepts, paths, correlations, paperGaps, ivDomain, dvDomain, layer, rollupChildren, includeEmpty, includeWarn, search],
  );

  const inspection = useMemo(() => {
    if (!selectedPair) return null;
    return buildPairInspection({
      ivId: selectedPair.iv,
      dvId: selectedPair.dv,
      concepts,
      paths,
      correlations,
      conditionCells,
      rollupChildren,
      includeWarn,
    });
  }, [selectedPair, concepts, paths, correlations, conditionCells, rollupChildren, includeWarn]);

  const maxTests = useMemo(() => {
    let m = 1;
    for (const c of studio.cells.values()) if (c.tests > m) m = c.tests;
    return m;
  }, [studio.cells]);

  const corrPairsCount = useMemo(() => {
    const seen = new Set<string>();
    for (const c of studio.cells.values()) {
      if (c.hasCorrelation) seen.add([c.iv, c.dv].sort().join("|"));
    }
    return seen.size;
  }, [studio.cells]);

  const selectPair = (iv: string, dv: string) => {
    setSelectedPair({ iv, dv });
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("iv", iv);
      url.searchParams.set("dv", dv);
      window.history.replaceState(null, "", url.toString());
    }
  };

  const clearPair = () => {
    setSelectedPair(null);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.delete("iv");
      url.searchParams.delete("dv");
      window.history.replaceState(null, "", url.toString());
    }
  };

  const formatSummaryText = (tpl: string) =>
    tpl
      .replace("{filled}", String(studio.summary.filled))
      .replace("{total}", String(studio.summary.possiblePairs))
      .replace("{placed}", String(studio.summary.placed))
      .replace("{notPlaced}", String(studio.summary.notPlaced));

  const formatPapers = (n: number) => (n === 1 ? labels.papersSg : labels.papersPl).replace("{n}", String(n));
  const formatTests = (n: number) => (n === 1 ? labels.testsSg : labels.testsPl).replace("{n}", String(n));

  const mobileCards = useMemo(() => {
    const list: { ivName: string; dvName: string; cell: StudioCell }[] = [];
    for (const r of studio.rows) {
      if (mobileIv !== "all" && r.id !== mobileIv) continue;
      for (const col of studio.cols) {
        if (mobileDv !== "all" && col.id !== mobileDv) continue;
        const c = studio.cells.get(cellKey(r.id, col.id));
        if (c && c.tests > 0) {
          list.push({ ivName: r.canonical_name, dvName: col.canonical_name, cell: c });
        }
      }
    }
    return list.sort((a, b) => b.cell.tests - a.cell.tests);
  }, [studio, mobileIv, mobileDv]);

  return (
    <article className="map-studio" data-testid="evidence-map">
      <header className="map-studio-head">
        <h1>{labels.title}</h1>
        <p className="muted map-studio-subtitle">{labels.subtitle}</p>
        <p className="muted" data-testid="map-summary">
          {formatSummaryText(labels.summaryBefore)}
          <Link href="/concepts">{labels.summaryLink}</Link>
          {formatSummaryText(labels.summaryAfter)}
        </p>
      </header>

      {/* KPI Strip */}
      <section className="map-kpis" aria-label="Evidence map KPIs">
        <div className="map-kpi-card">
          <span className="map-kpi-val">
            {studio.summary.filled} / {studio.summary.possiblePairs}
          </span>
          <span className="map-kpi-lbl">{labels.kpiPairs}</span>
        </div>
        <div className="map-kpi-card">
          <span className="map-kpi-val">{studio.summary.placed}</span>
          <span className="map-kpi-lbl">{labels.kpiPlaced}</span>
        </div>
        <div className="map-kpi-card">
          <span className="map-kpi-val">{corrPairsCount}</span>
          <span className="map-kpi-lbl">{labels.kpiCorrelations}</span>
        </div>
        <div className="map-kpi-card">
          <span className="map-kpi-val">{studio.summary.contestedCount}</span>
          <span className="map-kpi-lbl">{labels.kpiContested}</span>
        </div>
      </section>

      {/* Toolbar & Filters */}
      <section className="map-toolbar">
        <div className="map-controls-row">
          <input
            type="search"
            className="map-search-input"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={labels.searchPlaceholder}
            aria-label={labels.searchPlaceholder}
          />
          <label className="map-select-group">
            <span>{labels.ivDomainLabel}</span>
            <select value={ivDomain} onChange={(e) => setIvDomain(e.target.value)}>
              <option value="all">{labels.allDomains}</option>
              {DOMAINS.map((d) => (
                <option key={d} value={d}>
                  {labels.domainLabels[d] ?? d}
                </option>
              ))}
            </select>
          </label>
          <label className="map-select-group">
            <span>{labels.dvDomainLabel}</span>
            <select value={dvDomain} onChange={(e) => setDvDomain(e.target.value)}>
              <option value="all">{labels.allDomains}</option>
              {DOMAINS.map((d) => (
                <option key={d} value={d}>
                  {labels.domainLabels[d] ?? d}
                </option>
              ))}
            </select>
          </label>
          <label className="map-select-group">
            <span>{labels.layerLabel}</span>
            <select value={layer} onChange={(e) => setLayer(e.target.value as MapEvidenceLayer)}>
              <option value="direct">{labels.layerDirect}</option>
              <option value="mediated">{labels.layerMediated}</option>
              <option value="moderated">{labels.layerModerated}</option>
              <option value="all">{labels.layerAll}</option>
              <option value="correlation">{labels.layerCorrelation}</option>
            </select>
          </label>
          <label className="map-select-group">
            <span>{labels.colorByLabel}</span>
            <select value={colorMode} onChange={(e) => setColorMode(e.target.value as MapColorMode)}>
              <option value="support">{labels.colorSupport}</option>
              <option value="sign">{labels.colorSign}</option>
              <option value="density">{labels.colorDensity}</option>
            </select>
          </label>
        </div>

        <div className="map-toggles-row">
          <label className="map-check">
            <input type="checkbox" checked={rollupChildren} onChange={(e) => setRollupChildren(e.target.checked)} />
            <span>{labels.toggleRollup}</span>
          </label>
          <label className="map-check">
            <input type="checkbox" checked={includeEmpty} onChange={(e) => setIncludeEmpty(e.target.checked)} />
            <span>{labels.toggleEmpty}</span>
          </label>
          <label className="map-check">
            <input type="checkbox" checked={includeWarn} onChange={(e) => setIncludeWarn(e.target.checked)} />
            <span>{labels.toggleWarn}</span>
          </label>
        </div>

        {/* Swatch Legend */}
        <div className="map-legend" data-testid="map-legend">
          <span className="map-legend-item">
            <i className="map-swatch map-swatch-ok" /> {labels.legendSupported}
          </span>
          <span className="map-legend-item">
            <i className="map-swatch map-swatch-mix" /> {labels.legendMixed}
          </span>
          <span className="map-legend-item">
            <i className="map-swatch map-swatch-bad" /> {labels.legendRejected}
          </span>
          <span className="map-legend-item">
            <i className="map-swatch map-swatch-unv" /> {labels.legendUnverified}
          </span>
          <span className="map-legend-item">
            <i className="map-swatch map-swatch-gap" /> {labels.legendGap}
          </span>
          <span className="map-legend-item">
            <i className="map-swatch map-swatch-self" /> {labels.legendSelf}
          </span>
        </div>
      </section>

      {/* View Switcher */}
      <nav className="map-view-tabs" aria-label="Evidence map views">
        <button
          type="button"
          className={`tab ${viewMode === "heatmap" ? "active" : ""}`}
          aria-pressed={viewMode === "heatmap"}
          onClick={() => setViewMode("heatmap")}
        >
          {labels.viewHeatmap}
        </button>
        <button
          type="button"
          className={`tab ${viewMode === "network" ? "active" : ""}`}
          aria-pressed={viewMode === "network"}
          onClick={() => setViewMode("network")}
        >
          {labels.viewNetwork}
        </button>
        <button
          type="button"
          className={`tab ${viewMode === "gaps" ? "active" : ""}`}
          aria-pressed={viewMode === "gaps"}
          onClick={() => setViewMode("gaps")}
        >
          {labels.viewGaps} ({studio.gaps.length})
        </button>
        <a
          href={`/map/csv${rollupChildren ? "?rollup=1" : ""}`}
          download
          className="export-chip map-csv-all-btn"
          data-testid="map-export-csv-all"
        >
          {labels.exportCsvAll}
        </a>
      </nav>

      {/* Main Split: Active View + Pair Inspector */}
      <div className={`map-workspace ${inspection ? "has-inspector" : ""}`}>
        <div className="map-canvas-pane">
          {viewMode === "network" ? (
            <NomologicalGraphView
              studio={studio}
              labels={labels.network}
              selectedPair={selectedPair}
              initialFocusId={initialFocus}
              onSelectPair={selectPair}
            />
          ) : viewMode === "gaps" ? (
            <GapStudioView studio={studio} labels={labels.gaps} onInspectPair={selectPair} />
          ) : studio.rows.length === 0 || studio.cols.length === 0 ? (
            <p className="muted">{labels.emptyMap}</p>
          ) : (
            <>
              {/* Desktop 2D Sticky Heatmap */}
              <div className="map-grid-scroll">
                <table className="evidence-grid map-grid-v2">
                  <thead>
                    <tr>
                      <th scope="col" className="corner">
                        {labels.corner}
                      </th>
                      {studio.cols.map((c) => (
                        <th key={c.id} scope="col" title={c.viSubtitle && lang === "vi" ? `${c.canonical_name} — ${c.viSubtitle}` : c.canonical_name}>
                          <Link href={`/concepts/${c.id}`} className="vlabel-angled">
                            <span>{c.canonical_name}</span>
                          </Link>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {studio.rows.map((r) => (
                      <tr key={r.id}>
                        <th scope="row">
                          <Link href={`/concepts/${r.id}`} className="map-row-link">
                            <span className="map-row-name">{r.canonical_name}</span>
                            {lang === "vi" && r.viSubtitle && <span className="map-row-sub">{r.viSubtitle}</span>}
                          </Link>
                        </th>
                        {studio.cols.map((col) => {
                          if (r.id === col.id) {
                            return (
                              <td key={col.id} className="self-pair" aria-label={`${r.canonical_name} → ${col.canonical_name}: N/A`}>
                                <span aria-hidden="true">—</span>
                              </td>
                            );
                          }
                          const cell = studio.cells.get(cellKey(r.id, col.id));
                          if (!cell) {
                            return (
                              <td
                                key={col.id}
                                className="empty"
                                aria-label={labels.emptyCellLabel.replace("{iv}", r.canonical_name).replace("{dv}", col.canonical_name)}
                              />
                            );
                          }
                          const isSelected = selectedPair?.iv === r.id && selectedPair?.dv === col.id;
                          const bg = cellBackground(cell, colorMode, maxTests);
                          const title = labels.cellTitle
                            .replace("{iv}", r.canonical_name)
                            .replace("{dv}", col.canonical_name)
                            .replace("{tests}", formatTests(cell.tests))
                            .replace("{papers}", formatPapers(cell.papers).replace(/^\s*·\s*/, ""));
                          return (
                            <td
                              key={col.id}
                              className={`${cell.supportShare === null && colorMode === "support" ? "unverified-cell" : "populated-cell"} ${isSelected ? "selected-cell" : ""}`}
                              style={bg ? { background: bg } : undefined}
                              data-testid={`cell-${r.id}-${col.id}`}
                            >
                              <button type="button" className="map-cell-btn" title={title} onClick={() => selectPair(r.id, col.id)}>
                                <strong>{cell.tests}</strong>
                                <span className="muted">{formatPapers(cell.papers)}</span>
                                {cell.supportShare !== null && (
                                  <span className="support">
                                    ✓{cell.supported} ✗{cell.notSupported}
                                    {cell.mixed > 0 ? ` ◐${cell.mixed}` : ""}
                                  </span>
                                )}
                                {(cell.hasCorrelation || cell.hasMediation || cell.hasModeration) && (
                                  <span className="map-cell-flags">
                                    {cell.hasCorrelation && <abbr title="Raw r">r</abbr>}
                                    {cell.hasMediation && <abbr title="Mediation">M</abbr>}
                                    {cell.hasModeration && <abbr title="Moderation">W</abbr>}
                                  </span>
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

              {/* Mobile Picker + Pair Cards (< 768px) */}
              <div className="map-mobile-view">
                <div className="map-mobile-pickers">
                  <label>
                    <span>{labels.mobilePickIv}</span>
                    <select value={mobileIv} onChange={(e) => setMobileIv(e.target.value)}>
                      <option value="all">{labels.mobileAll}</option>
                      {studio.rows.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.canonical_name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span>{labels.mobilePickDv}</span>
                    <select value={mobileDv} onChange={(e) => setMobileDv(e.target.value)}>
                      <option value="all">{labels.mobileAll}</option>
                      {studio.cols.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.canonical_name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <ul className="map-mobile-cards">
                  {mobileCards.map(({ ivName, dvName, cell }) => (
                    <li key={cellKey(cell.iv, cell.dv)}>
                      <button
                        type="button"
                        className={`map-mobile-card ${selectedPair?.iv === cell.iv && selectedPair?.dv === cell.dv ? "active" : ""}`}
                        onClick={() => selectPair(cell.iv, cell.dv)}
                      >
                        <div className="map-mobile-pair">
                          {ivName} → {dvName}
                        </div>
                        <div className="map-mobile-meta">
                          <strong>{cell.tests}</strong> {formatPapers(cell.papers)}
                          {cell.supportShare !== null && ` · ✓${cell.supported} ✗${cell.notSupported}`}
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}
        </div>

        <PairInspector inspection={inspection} labels={labels.inspector} onClose={clearPair} />
      </div>
    </article>
  );
}
