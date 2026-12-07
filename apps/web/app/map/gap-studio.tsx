"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { EvidenceStudio, MapGapKind } from "@/lib/evidence-map";

export interface GapStudioLabels {
  disclaimer: string;
  all: string;
  coMeasured: string;
  contested: string;
  missingMech: string;
  inspectPair: string;
  empty: string;
  probTitle: string;
  probEmpty: string;
  openPaper: string;
}

export function GapStudioView({
  studio,
  labels,
  onInspectPair,
}: {
  studio: EvidenceStudio;
  labels: GapStudioLabels;
  onInspectPair: (iv: string, dv: string) => void;
}) {
  const [kindFilter, setKindFilter] = useState<MapGapKind | "all">("all");

  const counts = useMemo(() => {
    const c = { co_measured_no_path: 0, contested_results: 0, missing_mechanism: 0 };
    for (const g of studio.gaps) c[g.kind]++;
    return c;
  }, [studio.gaps]);

  const visibleGaps = useMemo(
    () => (kindFilter === "all" ? studio.gaps : studio.gaps.filter((g) => g.kind === kindFilter)),
    [studio.gaps, kindFilter],
  );

  return (
    <section className="map-gap-studio" data-testid="map-gaps">
      <p className="map-gap-disclaimer">{labels.disclaimer}</p>

      <div className="map-gap-tabs">
        <button
          type="button"
          className={`tab ${kindFilter === "all" ? "active" : ""}`}
          onClick={() => setKindFilter("all")}
        >
          {labels.all.replace("{n}", String(studio.gaps.length))}
        </button>
        <button
          type="button"
          className={`tab ${kindFilter === "co_measured_no_path" ? "active" : ""}`}
          onClick={() => setKindFilter("co_measured_no_path")}
        >
          {labels.coMeasured.replace("{n}", String(counts.co_measured_no_path))}
        </button>
        <button
          type="button"
          className={`tab ${kindFilter === "contested_results" ? "active" : ""}`}
          onClick={() => setKindFilter("contested_results")}
        >
          {labels.contested.replace("{n}", String(counts.contested_results))}
        </button>
        <button
          type="button"
          className={`tab ${kindFilter === "missing_mechanism" ? "active" : ""}`}
          onClick={() => setKindFilter("missing_mechanism")}
        >
          {labels.missingMech.replace("{n}", String(counts.missing_mechanism))}
        </button>
      </div>

      {visibleGaps.length === 0 ? (
        <p className="muted">{labels.empty}</p>
      ) : (
        <ul className="map-gap-list">
          {visibleGaps.map((g) => (
            <li key={`${g.kind}-${g.ivId}-${g.dvId}`} className="map-gap-card">
              <div className="map-gap-card-head">
                <strong>
                  {g.ivName} → {g.dvName}
                </strong>
                <button type="button" className="btn-secondary" onClick={() => onInspectPair(g.ivId, g.dvId)}>
                  {labels.inspectPair}
                </button>
              </div>
              <p className="muted map-gap-rationale">{g.rationale}</p>
            </li>
          ))}
        </ul>
      )}

      <div className="map-prob-section">
        <h3>{labels.probTitle}</h3>
        {studio.problematizationNotes.length === 0 ? (
          <p className="muted">{labels.probEmpty}</p>
        ) : (
          <ul className="map-prob-list">
            {studio.problematizationNotes.map((pn) => (
              <li key={pn.paperId} className="map-prob-card">
                <div className="map-gap-card-head">
                  <strong>{pn.citation}</strong>
                  <Link href={`/papers/${pn.paperId}`}>{labels.openPaper} ↗</Link>
                </div>
                {pn.gapType && <span className="map-context-chip">{pn.gapType}</span>}
                {pn.problematizationHint && <p className="map-prob-hint">{pn.problematizationHint}</p>}
                {pn.futureDirections.length > 0 && (
                  <ul className="map-prob-future">
                    {pn.futureDirections.slice(0, 3).map((fd, i) => (
                      <li key={i}>{fd}</li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
