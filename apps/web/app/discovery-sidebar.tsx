"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/app/i18n-provider";
import {
  discoveryQueryString,
  hasActiveDiscoveryFilters,
  type DiscoveryFacetName,
  type DiscoveryFacetOption,
  type DiscoveryQuery,
} from "@/lib/discovery";
import { countryLabel, label } from "@/lib/labels";

export interface RelationUrlState {
  a: string;
  b: string;
  dir: string;
  role: string;
  status: string[];
  est: string[];
  sign: string[];
  equiv: boolean;
  sort: string;
  includeWarn: boolean;
}

export type FacetBuckets = Record<DiscoveryFacetName, DiscoveryFacetOption[]>;

const EXCLUDE_PARAM: Partial<Record<DiscoveryFacetName, keyof DiscoveryQuery>> = {
  years: "exYears",
  types: "exTypes",
  domains: "exDomains",
  theories: "exTheories",
  designs: "exDesigns",
  methods: "exMethods",
  samples: "exSamples",
  countries: "exCountries",
};

export function buildDiscoveryUrl(basePath: string, q: DiscoveryQuery, rel?: RelationUrlState): string {
  const sp = new URLSearchParams(discoveryQueryString(q));
  if (rel) {
    if (rel.a) sp.set("a", rel.a);
    if (rel.b) sp.set("b", rel.b);
    if (rel.a || rel.b) {
      if (rel.dir !== "ab") sp.set("dir", rel.dir);
      if (rel.role !== "direct") sp.set("role", rel.role);
      for (const s of rel.status) sp.append("status", s);
      for (const e of rel.est) sp.append("est", e);
      for (const s of rel.sign) sp.append("sign", s);
      if (!rel.equiv) sp.set("equiv", "0");
      if (rel.sort !== "year") sp.set("sort", rel.sort);
      if (rel.includeWarn) sp.set("warn", "1");
    }
  }
  const qs = sp.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

function FacetChecklist({
  facet,
  options,
  query,
  rel,
  basePath,
  formatValue,
  limit = 7,
}: {
  facet: DiscoveryFacetName;
  options: DiscoveryFacetOption[];
  query: DiscoveryQuery;
  rel: RelationUrlState;
  basePath: string;
  formatValue: (v: string) => string;
  limit?: number;
}) {
  const router = useRouter();
  const { t } = useT();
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

  const visible = expanded
    ? options
    : options.filter((o, idx) => idx < limit || o.selected || o.excluded);
  const hiddenCount = options.length - visible.length;

  return (
    <div className="facet-list">
      {visible.map((o) => (
        <div key={o.value} className={`facet-row${o.excluded ? " facet-excluded" : ""}${o.count === 0 && !o.selected && !o.excluded ? " muted" : ""}`}>
          <label className="facet-check">
            <input type="checkbox" checked={o.selected} onChange={() => toggleInclude(o.value)} />
            <span className="facet-label">{formatValue(o.value)}</span>
            <span className="facet-count">{o.count}</span>
          </label>
          {exKey && (
            <button
              type="button"
              className={`facet-ex-btn${o.excluded ? " active" : ""}`}
              title={o.excluded ? t("discovery.sidebar.undoExclude") : t("discovery.sidebar.excludeTitle")}
              aria-label={`${o.excluded ? t("discovery.sidebar.undoExclude") : t("discovery.sidebar.excludeTitle")}: ${formatValue(o.value)}`}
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
  basePath = "/",
}: {
  query: DiscoveryQuery;
  rel: RelationUrlState;
  facets: FacetBuckets;
  basePath?: string;
}) {
  const router = useRouter();
  const { lang, t } = useT();
  const [minN, setMinN] = useState(query.minN ? String(query.minN) : "");
  const [maxN, setMaxN] = useState(query.maxN ? String(query.maxN) : "");

  const formatOpt = (group: Parameters<typeof label>[1] | "country" | "raw", v: string): string => {
    if (v === "unknown") return t("filters.unknown");
    if (group === "country") return `${countryLabel(v, lang)} (${v})`;
    if (group === "raw") return v;
    return label(t, group, v);
  };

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
    <aside className="discovery-sidebar" aria-label={t("discovery.sidebar.title")} data-testid="discovery-sidebar">
      <div className="sidebar-head">
        <h2>{t("discovery.sidebar.title")}</h2>
        {active && (
          <button
            type="button"
            className="sidebar-clear"
            onClick={() => pushQuery({ ...query, q: "", years: [], exYears: [], types: [], exTypes: [], domains: [], exDomains: [], theories: [], exTheories: [], theoryRole: "", designs: [], exDesigns: [], methods: [], exMethods: [], timeDesigns: [], cmb: "", samples: [], exSamples: [], countries: [], exCountries: [], minN: null, maxN: null, gaps: [], outcomes: [], trust: "", matrix: false })}
          >
            {t("discovery.sidebar.clear")}
          </button>
        )}
      </div>

      {/* Layer 1: SMM Topics / Domains */}
      <details className="facet-group" open>
        <summary>{t("discovery.layer.domains")}</summary>
        <FacetChecklist facet="domains" options={facets.domains} query={query} rel={rel} basePath={basePath} formatValue={(v) => formatOpt("domain", v)} />
      </details>

      {/* Layer 2: Theories & Application Role */}
      <details className="facet-group" open={query.theories.length > 0 || query.exTheories.length > 0 || Boolean(query.theoryRole) || true}>
        <summary>{t("discovery.layer.theories")}</summary>
        <label className="facet-select-label">
          <span>{t("discovery.layer.theoryRole")}</span>
          <select value={query.theoryRole} onChange={(e) => pushQuery({ ...query, theoryRole: e.target.value })}>
            <option value="">{t("discovery.layer.theoryRoleAll")}</option>
            {(["hypothesis_derivation", "tested", "extended", "framing", "mentioned"] as const).map((r) => (
              <option key={r} value={r}>
                {t(`theoryRole.${r}`)}
              </option>
            ))}
          </select>
        </label>
        <FacetChecklist facet="theories" options={facets.theories} query={query} rel={rel} basePath={basePath} formatValue={(v) => formatOpt("raw", v)} limit={8} />
      </details>

      {/* Layer 3: Methods & Bias Control */}
      <details className="facet-group" open>
        <summary>{t("discovery.layer.methods")}</summary>
        <div className="facet-subgroup">
          <div className="facet-subhead">{t("discovery.layer.analysis")}</div>
          <FacetChecklist facet="methods" options={facets.methods} query={query} rel={rel} basePath={basePath} formatValue={(v) => formatOpt("method", v)} />
        </div>
        <div className="facet-subgroup">
          <div className="facet-subhead">{t("discovery.layer.design")}</div>
          <FacetChecklist facet="designs" options={facets.designs} query={query} rel={rel} basePath={basePath} formatValue={(v) => formatOpt("design", v)} />
        </div>
        <div className="facet-subgroup">
          <div className="facet-subhead">{t("discovery.layer.time")}</div>
          <FacetChecklist facet="timeDesigns" options={facets.timeDesigns} query={query} rel={rel} basePath={basePath} formatValue={(v) => formatOpt("time", v)} />
        </div>
        <label className="facet-select-label">
          <span>{t("discovery.layer.cmb")}</span>
          <select value={query.cmb} onChange={(e) => pushQuery({ ...query, cmb: e.target.value as DiscoveryQuery["cmb"] })}>
            <option value="">{t("discovery.layer.cmbAll")}</option>
            <option value="strict">{t("discovery.layer.cmbStrict")}</option>
            <option value="any">{t("discovery.layer.cmbAny")}</option>
          </select>
        </label>
      </details>

      {/* Layer 4: Sample & Context */}
      <details className="facet-group" open={query.samples.length > 0 || query.exSamples.length > 0 || query.countries.length > 0 || query.exCountries.length > 0 || query.minN !== null || query.maxN !== null}>
        <summary>{t("discovery.layer.sample")}</summary>
        <form onSubmit={applySampleRange} className="facet-range-form">
          <div className="facet-subhead">{t("discovery.layer.sampleSize")}</div>
          <div className="facet-range-inputs">
            <input type="number" min={1} placeholder={t("discovery.layer.minN")} value={minN} onChange={(e) => setMinN(e.target.value)} aria-label={t("discovery.layer.minN")} />
            <span>–</span>
            <input type="number" min={1} placeholder={t("discovery.layer.maxN")} value={maxN} onChange={(e) => setMaxN(e.target.value)} aria-label={t("discovery.layer.maxN")} />
            <button type="submit">{t("discovery.layer.applyN")}</button>
          </div>
        </form>
        <div className="facet-subgroup">
          <div className="facet-subhead">{t("filters.samples")}</div>
          <FacetChecklist facet="samples" options={facets.samples} query={query} rel={rel} basePath={basePath} formatValue={(v) => formatOpt("sample", v)} />
        </div>
        <div className="facet-subgroup">
          <div className="facet-subhead">{t("filters.countries")}</div>
          <FacetChecklist facet="countries" options={facets.countries} query={query} rel={rel} basePath={basePath} formatValue={(v) => formatOpt("country", v)} limit={6} />
        </div>
      </details>

      {/* Layer 5: Hypotheses & Gaps */}
      <details className="facet-group" open={query.outcomes.length > 0 || query.gaps.length > 0}>
        <summary>{t("discovery.layer.findings")}</summary>
        <div className="facet-subgroup">
          <div className="facet-subhead">{t("discovery.layer.outcomes")}</div>
          <FacetChecklist facet="outcomes" options={facets.outcomes} query={query} rel={rel} basePath={basePath} formatValue={(v) => formatOpt("status", v)} />
        </div>
        <div className="facet-subgroup">
          <div className="facet-subhead">{t("discovery.layer.gaps")}</div>
          <FacetChecklist facet="gaps" options={facets.gaps} query={query} rel={rel} basePath={basePath} formatValue={(v) => formatOpt("gap", v)} />
        </div>
      </details>

      {/* Layer 6: Year, Paper Type & Trust */}
      <details className="facet-group" open={query.years.length > 0 || query.exYears.length > 0 || query.types.length > 0 || query.exTypes.length > 0 || Boolean(query.trust) || query.matrix}>
        <summary>{t("discovery.layer.meta")}</summary>
        <div className="facet-subgroup">
          <div className="facet-subhead">{t("filters.years")}</div>
          <FacetChecklist facet="years" options={facets.years} query={query} rel={rel} basePath={basePath} formatValue={(v) => formatOpt("raw", v)} />
        </div>
        <div className="facet-subgroup">
          <div className="facet-subhead">{t("filters.types")}</div>
          <FacetChecklist facet="types" options={facets.types} query={query} rel={rel} basePath={basePath} formatValue={(v) => formatOpt("ptype", v)} />
        </div>
        <label className="facet-select-label">
          <span>{t("filters.trust.label")}</span>
          <select value={query.trust} onChange={(e) => pushQuery({ ...query, trust: e.target.value as DiscoveryQuery["trust"] })}>
            <option value="">{t("filters.trust.all")}</option>
            <option value="high">{t("filters.trust.high")}</option>
            <option value="mid">{t("filters.trust.mid")}</option>
          </select>
        </label>
        <label className="facet-matrix-check">
          <input type="checkbox" checked={query.matrix} onChange={(e) => pushQuery({ ...query, matrix: e.target.checked })} />
          <span>{t("filters.matrix")}</span>
        </label>
      </details>
    </aside>
  );
}
