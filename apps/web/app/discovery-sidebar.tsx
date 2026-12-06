"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  buildDiscoveryUrl,
  hasActiveDiscoveryFilters,
  type DiscoveryFacetName,
  type DiscoveryFacetOption,
  type DiscoveryQuery,
  type RelationUrlState,
} from "@/lib/discovery";

export interface LabeledFacetOption extends DiscoveryFacetOption {
  label: string;
}

export type FacetBuckets = Record<DiscoveryFacetName, LabeledFacetOption[]>;

export interface SidebarStrings {
  title: string;
  clear: string;
  excludeTitle: string;
  undoExclude: string;
  layerDomains: string;
  layerTheories: string;
  theoryFamilies: string;
  specificTheory: string;
  searchTheory: string;
  theoryRole: string;
  theoryRoleAll: string;
  theoryRoles: { value: string; label: string }[];
  layerMethods: string;
  analysis: string;
  design: string;
  time: string;
  cmb: string;
  cmbAll: string;
  cmbStrict: string;
  cmbAny: string;
  layerSample: string;
  sampleSize: string;
  minN: string;
  maxN: string;
  applyN: string;
  samples: string;
  countries: string;
  layerFindings: string;
  outcomes: string;
  gaps: string;
  layerMeta: string;
  years: string;
  types: string;
  trustLabel: string;
  trustAll: string;
  trustHigh: string;
  trustMid: string;
  matrix: string;
}

const EXCLUDE_PARAM: Partial<Record<DiscoveryFacetName, keyof DiscoveryQuery>> = {
  years: "exYears",
  types: "exTypes",
  domains: "exDomains",
  theoryFamilies: "exTheoryFamilies",
  theories: "exTheories",
  designs: "exDesigns",
  methods: "exMethods",
  samples: "exSamples",
  countries: "exCountries",
};

function FacetChecklist({
  facet,
  options,
  query,
  rel,
  basePath,
  excludeTitle,
  undoExclude,
  limit = 7,
}: {
  facet: DiscoveryFacetName;
  options: LabeledFacetOption[];
  query: DiscoveryQuery;
  rel: RelationUrlState;
  basePath: string;
  excludeTitle: string;
  undoExclude: string;
  limit?: number;
}) {
  const router = useRouter();
  const [expanded, setExpanded] = useState(false);
  const exKey = EXCLUDE_PARAM[facet];

  const toggleInclude = (val: string) => {
    const cur = query[facet] as string[];
    const nextList = cur.includes(val) ? cur.filter((x) => x !== val) : [...cur, val];
    const next: DiscoveryQuery = { ...query, [facet]: nextList };
    if (exKey) {
      const exCur = query[exKey] as string[];
      if (exCur.includes(val)) (next[exKey] as string[]) = exCur.filter((x) => x !== val);
    }
    router.push(buildDiscoveryUrl(basePath, next, rel));
  };

  const toggleExclude = (val: string) => {
    if (!exKey) return;
    const exCur = query[exKey] as string[];
    const nextEx = exCur.includes(val) ? exCur.filter((x) => x !== val) : [...exCur, val];
    const cur = query[facet] as string[];
    const next: DiscoveryQuery = {
      ...query,
      [exKey]: nextEx,
      [facet]: cur.filter((x) => x !== val),
    };
    router.push(buildDiscoveryUrl(basePath, next, rel));
  };

  const visible = expanded ? options : options.filter((o, idx) => idx < limit || o.selected || o.excluded);
  const hiddenCount = options.length - visible.length;

  return (
    <div className="facet-list">
      {visible.map((o) => (
        <div key={o.value} className={`facet-row${o.excluded ? " facet-excluded" : ""}${o.count === 0 && !o.selected && !o.excluded ? " muted" : ""}`}>
          <label className="facet-check">
            <input type="checkbox" checked={o.selected} onChange={() => toggleInclude(o.value)} />
            <span className="facet-label">{o.label}</span>
            <span className="facet-count">{o.count}</span>
          </label>
          {exKey && (
            <button
              type="button"
              className={`facet-ex-btn${o.excluded ? " active" : ""}`}
              title={o.excluded ? undoExclude : excludeTitle}
              aria-label={`${o.excluded ? undoExclude : excludeTitle}: ${o.label}`}
              onClick={() => toggleExclude(o.value)}
            >
              {o.excluded ? "✕" : "−"}
            </button>
          )}
        </div>
      ))}
      {hiddenCount > 0 && (
        <button type="button" className="facet-more-btn" onClick={() => setExpanded(true)}>
          + {hiddenCount}
        </button>
      )}
    </div>
  );
}

export function DiscoverySidebar({
  query,
  rel,
  facets,
  strings,
  basePath = "/",
}: {
  query: DiscoveryQuery;
  rel: RelationUrlState;
  facets: FacetBuckets;
  strings: SidebarStrings;
  basePath?: string;
}) {
  const router = useRouter();
  const [minN, setMinN] = useState(query.minN ? String(query.minN) : "");
  const [maxN, setMaxN] = useState(query.maxN ? String(query.maxN) : "");
  const [theoryFilter, setTheoryFilter] = useState("");

  const filteredTheoryOptions = theoryFilter.trim()
    ? facets.theories.filter(
        (o) => o.value !== "unknown" && o.label.toLowerCase().includes(theoryFilter.trim().toLowerCase()),
      )
    : facets.theories.filter((o) => o.value !== "unknown" && (o.count >= 2 || o.selected || o.excluded));

  const pushQuery = (next: DiscoveryQuery) => router.push(buildDiscoveryUrl(basePath, next, rel));
  const active = hasActiveDiscoveryFilters(query);

  const applySampleRange = (e: React.FormEvent) => {
    e.preventDefault();
    const min = minN.trim() ? Number(minN) : null;
    const max = maxN.trim() ? Number(maxN) : null;
    pushQuery({
      ...query,
      minN: min && Number.isFinite(min) && min > 0 ? Math.floor(min) : null,
      maxN: max && Number.isFinite(max) && max > 0 ? Math.floor(max) : null,
    });
  };

  return (
    <aside className="discovery-sidebar" aria-label={strings.title} data-testid="discovery-sidebar">
      <div className="sidebar-head">
        <h2>{strings.title}</h2>
        {active && (
          <button
            type="button"
            className="sidebar-clear"
            onClick={() =>
              pushQuery({
                ...query,
                ids: [],
                q: "",
                years: [],
                exYears: [],
                types: [],
                exTypes: [],
                domains: [],
                exDomains: [],
                theoryFamilies: [],
                exTheoryFamilies: [],
                theories: [],
                exTheories: [],
                theoryRole: "",
                designs: [],
                exDesigns: [],
                methods: [],
                exMethods: [],
                timeDesigns: [],
                cmb: "",
                samples: [],
                exSamples: [],
                countries: [],
                exCountries: [],
                minN: null,
                maxN: null,
                gaps: [],
                outcomes: [],
                trust: "",
                matrix: false,
              })
            }
          >
            {strings.clear}
          </button>
        )}
      </div>

      {/* Layer 1: SMM Topics / Domains */}
      <details className="facet-group" open>
        <summary>{strings.layerDomains}</summary>
        <FacetChecklist facet="domains" options={facets.domains} query={query} rel={rel} basePath={basePath} excludeTitle={strings.excludeTitle} undoExclude={strings.undoExclude} />
      </details>

      {/* Layer 2: Theories & Application Role */}
      <details className="facet-group" open>
        <summary>{strings.layerTheories}</summary>
        <label className="facet-select-label">
          <span>{strings.theoryRole}</span>
          <select value={query.theoryRole} onChange={(e) => pushQuery({ ...query, theoryRole: e.target.value })}>
            <option value="">{strings.theoryRoleAll}</option>
            {strings.theoryRoles.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </label>
        <div className="facet-subgroup">
          <div className="facet-subhead">{strings.theoryFamilies}</div>
          <FacetChecklist
            facet="theoryFamilies"
            options={facets.theoryFamilies}
            query={query}
            rel={rel}
            basePath={basePath}
            excludeTitle={strings.excludeTitle}
            undoExclude={strings.undoExclude}
            limit={8}
          />
        </div>
        <details className="facet-subdetails" open={query.theories.length > 0 || query.exTheories.length > 0}>
          <summary>{strings.specificTheory}</summary>
          <input
            type="search"
            className="facet-mini-search"
            value={theoryFilter}
            onChange={(e) => setTheoryFilter(e.target.value)}
            placeholder={strings.searchTheory}
            aria-label={strings.searchTheory}
          />
          <FacetChecklist
            facet="theories"
            options={filteredTheoryOptions}
            query={query}
            rel={rel}
            basePath={basePath}
            excludeTitle={strings.excludeTitle}
            undoExclude={strings.undoExclude}
            limit={12}
          />
        </details>
      </details>

      {/* Layer 3: Methods & Bias Control */}
      <details className="facet-group" open>
        <summary>{strings.layerMethods}</summary>
        <div className="facet-subgroup">
          <div className="facet-subhead">{strings.analysis}</div>
          <FacetChecklist facet="methods" options={facets.methods} query={query} rel={rel} basePath={basePath} excludeTitle={strings.excludeTitle} undoExclude={strings.undoExclude} />
        </div>
        <div className="facet-subgroup">
          <div className="facet-subhead">{strings.design}</div>
          <FacetChecklist facet="designs" options={facets.designs} query={query} rel={rel} basePath={basePath} excludeTitle={strings.excludeTitle} undoExclude={strings.undoExclude} />
        </div>
        <div className="facet-subgroup">
          <div className="facet-subhead">{strings.time}</div>
          <FacetChecklist facet="timeDesigns" options={facets.timeDesigns} query={query} rel={rel} basePath={basePath} excludeTitle={strings.excludeTitle} undoExclude={strings.undoExclude} />
        </div>
        <label className="facet-select-label">
          <span>{strings.cmb}</span>
          <select value={query.cmb} onChange={(e) => pushQuery({ ...query, cmb: e.target.value as DiscoveryQuery["cmb"] })}>
            <option value="">{strings.cmbAll}</option>
            <option value="strict">{strings.cmbStrict}</option>
            <option value="any">{strings.cmbAny}</option>
          </select>
        </label>
      </details>

      {/* Layer 4: Sample & Context */}
      <details className="facet-group" open={query.samples.length > 0 || query.exSamples.length > 0 || query.countries.length > 0 || query.exCountries.length > 0 || query.minN !== null || query.maxN !== null}>
        <summary>{strings.layerSample}</summary>
        <form onSubmit={applySampleRange} className="facet-range-form">
          <div className="facet-subhead">{strings.sampleSize}</div>
          <div className="facet-range-inputs">
            <input type="number" min={1} placeholder={strings.minN} value={minN} onChange={(e) => setMinN(e.target.value)} aria-label={strings.minN} />
            <span>–</span>
            <input type="number" min={1} placeholder={strings.maxN} value={maxN} onChange={(e) => setMaxN(e.target.value)} aria-label={strings.maxN} />
            <button type="submit">{strings.applyN}</button>
          </div>
        </form>
        <div className="facet-subgroup">
          <div className="facet-subhead">{strings.samples}</div>
          <FacetChecklist facet="samples" options={facets.samples} query={query} rel={rel} basePath={basePath} excludeTitle={strings.excludeTitle} undoExclude={strings.undoExclude} />
        </div>
        <div className="facet-subgroup">
          <div className="facet-subhead">{strings.countries}</div>
          <FacetChecklist facet="countries" options={facets.countries} query={query} rel={rel} basePath={basePath} excludeTitle={strings.excludeTitle} undoExclude={strings.undoExclude} limit={6} />
        </div>
      </details>

      {/* Layer 5: Hypotheses & Gaps */}
      <details className="facet-group" open={query.outcomes.length > 0 || query.gaps.length > 0}>
        <summary>{strings.layerFindings}</summary>
        <div className="facet-subgroup">
          <div className="facet-subhead">{strings.outcomes}</div>
          <FacetChecklist facet="outcomes" options={facets.outcomes} query={query} rel={rel} basePath={basePath} excludeTitle={strings.excludeTitle} undoExclude={strings.undoExclude} />
        </div>
        <div className="facet-subgroup">
          <div className="facet-subhead">{strings.gaps}</div>
          <FacetChecklist facet="gaps" options={facets.gaps} query={query} rel={rel} basePath={basePath} excludeTitle={strings.excludeTitle} undoExclude={strings.undoExclude} />
        </div>
      </details>

      {/* Layer 6: Year, Paper Type & Trust */}
      <details className="facet-group" open={query.years.length > 0 || query.exYears.length > 0 || query.types.length > 0 || query.exTypes.length > 0 || Boolean(query.trust) || query.matrix}>
        <summary>{strings.layerMeta}</summary>
        <div className="facet-subgroup">
          <div className="facet-subhead">{strings.years}</div>
          <FacetChecklist facet="years" options={facets.years} query={query} rel={rel} basePath={basePath} excludeTitle={strings.excludeTitle} undoExclude={strings.undoExclude} />
        </div>
        <div className="facet-subgroup">
          <div className="facet-subhead">{strings.types}</div>
          <FacetChecklist facet="types" options={facets.types} query={query} rel={rel} basePath={basePath} excludeTitle={strings.excludeTitle} undoExclude={strings.undoExclude} />
        </div>
        <label className="facet-select-label">
          <span>{strings.trustLabel}</span>
          <select value={query.trust} onChange={(e) => pushQuery({ ...query, trust: e.target.value as DiscoveryQuery["trust"] })}>
            <option value="">{strings.trustAll}</option>
            <option value="high">{strings.trustHigh}</option>
            <option value="mid">{strings.trustMid}</option>
          </select>
        </label>
        <label className="facet-matrix-check">
          <input type="checkbox" checked={query.matrix} onChange={(e) => pushQuery({ ...query, matrix: e.target.checked })} />
          <span>{strings.matrix}</span>
        </label>
      </details>
    </aside>
  );
}
