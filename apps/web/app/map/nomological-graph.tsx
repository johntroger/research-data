"use client";

import { useMemo, useState } from "react";
import { buildNomologicalGraph, type EvidenceStudio, type NomologicalEdge } from "@/lib/evidence-map";

export interface NomologicalGraphLabels {
  focusLabel: string;
  allNodes: string;
  hopsLabel: string;
  hop1: string;
  hop2: string;
  minTestsLabel: string;
  tierAntecedent: string;
  tierMediator: string;
  tierConsequent: string;
  empty: string;
  domainLabels: Record<string, string>;
}

const DOMAIN_COLOR: Record<string, string> = {
  social_media: "#2563eb",
  branding: "#7c3aed",
  ethics: "#0d9488",
  consumer_behavior: "#d97706",
  unknown: "#64748b",
};

function edgeStroke(e: NomologicalEdge): { color: string; dash?: string } {
  if (e.supportShare === null) return { color: "#94a3b8", dash: "5 4" };
  if (e.supportShare >= 0.75) return { color: "#0f766e" };
  if (e.supportShare >= 0.4) return { color: "#d97706" };
  return { color: "#dc2626" };
}

export function NomologicalGraphView({
  studio,
  labels,
  selectedPair,
  initialFocusId,
  onSelectPair,
}: {
  studio: EvidenceStudio;
  labels: NomologicalGraphLabels;
  selectedPair: { iv: string; dv: string } | null;
  initialFocusId?: string | null;
  onSelectPair: (iv: string, dv: string) => void;
}) {
  const [focusId, setFocusId] = useState<string>(initialFocusId ?? "");
  const [maxHops, setMaxHops] = useState<1 | 2>(1);
  const [minTests, setMinTests] = useState<number>(1);

  const allConcepts = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of studio.rows) map.set(r.id, r.canonical_name);
    for (const c of studio.cols) map.set(c.id, c.canonical_name);
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [studio.rows, studio.cols]);

  const graph = useMemo(
    () =>
      buildNomologicalGraph(studio, {
        focusId: focusId || null,
        maxHops,
        minTests,
      }),
    [studio, focusId, maxHops, minTests],
  );

  const nodeMap = useMemo(() => new Map(graph.nodes.map((n) => [n.id, n])), [graph.nodes]);

  return (
    <section className="map-network-wrap" data-testid="map-network">
      <div className="map-network-controls">
        <label className="map-select-group">
          <span>{labels.focusLabel}</span>
          <select value={focusId} onChange={(e) => setFocusId(e.target.value)}>
            <option value="">{labels.allNodes}</option>
            {allConcepts.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>

        {focusId && (
          <label className="map-select-group">
            <span>{labels.hopsLabel}</span>
            <select value={String(maxHops)} onChange={(e) => setMaxHops(Number(e.target.value) === 2 ? 2 : 1)}>
              <option value="1">{labels.hop1}</option>
              <option value="2">{labels.hop2}</option>
            </select>
          </label>
        )}

        <label className="map-select-group">
          <span>{labels.minTestsLabel}</span>
          <select value={String(minTests)} onChange={(e) => setMinTests(Number(e.target.value))}>
            <option value="1">≥ 1</option>
            <option value="2">≥ 2</option>
            <option value="3">≥ 3</option>
          </select>
        </label>
      </div>

      {graph.edges.length === 0 ? (
        <p className="muted">{labels.empty}</p>
      ) : (
        <div className="map-network-scroll">
          <svg viewBox={`0 0 ${graph.width} ${graph.height}`} className="map-network-svg" role="img" aria-label="Nomological network">
            <defs>
              <marker id="nom-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="currentColor" opacity="0.65" />
              </marker>
            </defs>

            {/* Tier Column Headers */}
            <text x={165} y={24} textAnchor="middle" fontSize={12} fontWeight={700} fill="currentColor" opacity={0.65}>
              {labels.tierAntecedent}
            </text>
            <text x={480} y={24} textAnchor="middle" fontSize={12} fontWeight={700} fill="currentColor" opacity={0.65}>
              {labels.tierMediator}
            </text>
            <text x={795} y={24} textAnchor="middle" fontSize={12} fontWeight={700} fill="currentColor" opacity={0.65}>
              {labels.tierConsequent}
            </text>

            {/* Edges */}
            {graph.edges.map((e) => {
              const s = nodeMap.get(e.sourceId);
              const t = nodeMap.get(e.targetId);
              if (!s || !t) return null;
              const style = edgeStroke(e);
              const isSelected = selectedPair?.iv === e.sourceId && selectedPair?.dv === e.targetId;
              const strokeW = Math.max(1.5, Math.min(5, 1 + Math.sqrt(e.tests)));
              const dx = (t.x - s.x) * 0.45;
              const dPath =
                s.x === t.x
                  ? `M ${s.x} ${s.y} C ${s.x + 80} ${s.y}, ${t.x + 80} ${t.y}, ${t.x} ${t.y}`
                  : `M ${s.x} ${s.y} C ${s.x + dx} ${s.y}, ${t.x - dx} ${t.y}, ${t.x - (t.x > s.x ? t.radius + 4 : -(t.radius + 4))} ${t.y}`;
              const midX = (s.x + t.x) / 2 + (s.x === t.x ? 45 : 0);
              const midY = (s.y + t.y) / 2;
              return (
                <g
                  key={e.id}
                  className={`map-net-edge ${isSelected ? "selected" : ""}`}
                  onClick={() => onSelectPair(e.sourceId, e.targetId)}
                >
                  <title>{`${e.sourceName} → ${e.targetName}: ${e.tests} tests (${e.papers} papers)`}</title>
                  <path
                    d={dPath}
                    fill="none"
                    stroke={isSelected ? "#1d4ed8" : style.color}
                    strokeWidth={isSelected ? strokeW + 1.5 : strokeW}
                    strokeDasharray={style.dash}
                    strokeOpacity={isSelected ? 1 : 0.72}
                    markerEnd="url(#nom-arrow)"
                  />
                  <circle cx={midX} cy={midY} r={10} fill="#ffffff" stroke={style.color} strokeWidth={1} />
                  <text x={midX} y={midY + 3.5} textAnchor="middle" fontSize={10} fontWeight={700} fill="#1e293b">
                    {e.tests}
                  </text>
                </g>
              );
            })}

            {/* Nodes */}
            {graph.nodes.map((n) => {
              const stroke = DOMAIN_COLOR[n.domain] ?? DOMAIN_COLOR.unknown;
              return (
                <g
                  key={n.id}
                  className="map-net-node"
                  onClick={() => setFocusId((prev) => (prev === n.id ? "" : n.id))}
                >
                  <title>{`${n.label} (IV: ${n.outTests}, DV: ${n.inTests})`}</title>
                  <circle
                    cx={n.x}
                    cy={n.y}
                    r={n.radius}
                    fill={n.isFocus ? stroke : "#ffffff"}
                    stroke={stroke}
                    strokeWidth={n.isFocus ? 3.5 : 2.5}
                  />
                  <text
                    x={n.x}
                    y={n.y + n.radius + 14}
                    textAnchor="middle"
                    fontSize={11.5}
                    fontWeight={n.isFocus ? 700 : 600}
                    fill="currentColor"
                  >
                    {n.label.length > 26 ? `${n.label.slice(0, 25)}…` : n.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      )}
    </section>
  );
}
