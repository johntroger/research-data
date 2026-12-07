"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { ConceptSummary, UnmappedVariableSummary } from "@/lib/concepts";
import { DEFAULT_QUERY, normalise, queryToSearch } from "@/lib/relations";

export interface ConceptsDirectoryLabels {
  tabCanonical: string;
  tabUnmapped: string;
  kpiWithEvidence: string;
  kpiAwaiting: string;
  kpiScales: string;
  kpiUnmapped: string;
  searchPlaceholder: string;
  allDomains: string;
  allStatus: string;
  activeOnly: string;
  emptyOnly: string;
  sortTests: string;
  sortPapers: string;
  sortScales: string;
  sortName: string;
  groupByDomain: string;
  groupFlat: string;
  colConcept: string;
  colAliases: string;
  colRoles: string;
  colEvidence: string;
  colVariants: string;
  colRelated: string;
  none: string;
  noneYet: string;
  noPapers: string;
  higherOrder: string;
  subDimension: string;
  openDossier: string;
  findTests: string;
  unmappedIntro: string;
  noMatch: string;
  testsLabel: string;
  papersLabel: string;
  domainLabels: Record<string, string>;
}

type TabKey = "canonical" | "unmapped";
type StatusFilter = "all" | "active" | "empty";
type SortKey = "tests" | "papers" | "scales" | "name";
type GroupMode = "domain" | "flat";

const DOMAIN_ORDER = ["social_media", "branding", "ethics", "consumer_behavior", "unknown"] as const;

function RolePills({ roles }: { roles: { iv: number; dv: number; med: number; mod: number } }) {
  const items = [
    { key: "IV", n: roles.iv, cls: "role-pill-iv" },
    { key: "Med", n: roles.med, cls: "role-pill-med" },
    { key: "Mod", n: roles.mod, cls: "role-pill-mod" },
    { key: "DV", n: roles.dv, cls: "role-pill-dv" },
  ].filter((x) => x.n > 0);
  if (items.length === 0) return <span className="muted">—</span>;
  return (
    <div className="role-pills">
      {items.map((x) => (
        <span key={x.key} className={`role-pill ${x.cls}`}>
          {x.key} {x.n}
        </span>
      ))}
    </div>
  );
}

function orderHierarchically(items: ConceptSummary[], sortKey: SortKey): { item: ConceptSummary; isChild: boolean }[] {
  const cmp = (a: ConceptSummary, b: ConceptSummary) => {
    if (sortKey === "papers") return b.papers - a.papers || b.tests - a.tests || a.canonical_name.localeCompare(b.canonical_name);
    if (sortKey === "scales") return b.scales.count - a.scales.count || b.tests - a.tests || a.canonical_name.localeCompare(b.canonical_name);
    if (sortKey === "name") return a.canonical_name.localeCompare(b.canonical_name);
    return b.tests - a.tests || b.scales.count - a.scales.count || a.canonical_name.localeCompare(b.canonical_name);
  };

  const ids = new Set(items.map((c) => c.id));
  const childrenByParent = new Map<string, ConceptSummary[]>();
  const roots: ConceptSummary[] = [];

  for (const c of items) {
    if (c.parent_construct_id && ids.has(c.parent_construct_id)) {
      childrenByParent.set(c.parent_construct_id, [...(childrenByParent.get(c.parent_construct_id) ?? []), c]);
    } else {
      roots.push(c);
    }
  }

  roots.sort(cmp);
  const out: { item: ConceptSummary; isChild: boolean }[] = [];
  for (const r of roots) {
    out.push({ item: r, isChild: false });
    const kids = (childrenByParent.get(r.id) ?? []).sort(cmp);
    for (const k of kids) out.push({ item: k, isChild: true });
  }
  return out;
}

export function ConceptsDirectory({
  concepts,
  unmapped,
  lang,
  labels,
}: {
  concepts: ConceptSummary[];
  unmapped: UnmappedVariableSummary[];
  lang: "vi" | "en";
  labels: ConceptsDirectoryLabels;
}) {
  const [tab, setTab] = useState<TabKey>("canonical");
  const [search, setSearch] = useState("");
  const [domain, setDomain] = useState<string>("all");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [sort, setSort] = useState<SortKey>("tests");
  const [groupMode, setGroupMode] = useState<GroupMode>("domain");

  const activeCount = useMemo(() => concepts.filter((c) => c.tests > 0 || c.scales.count > 0).length, [concepts]);
  const emptyCount = concepts.length - activeCount;
  const totalMappedScales = useMemo(() => concepts.reduce((acc, c) => acc + c.scales.count, 0), [concepts]);
  const parentIds = useMemo(
    () => new Set(concepts.map((c) => c.parent_construct_id).filter((id): id is string => Boolean(id))),
    [concepts],
  );

  const filteredConcepts = useMemo(() => {
    const q = normalise(search);
    return concepts.filter((c) => {
      if (domain !== "all" && c.domain !== domain) return false;
      const hasEvidence = c.tests > 0 || c.scales.count > 0;
      if (status === "active" && !hasEvidence) return false;
      if (status === "empty" && hasEvidence) return false;
      if (!q) return true;
      const hay = normalise(
        [
          c.canonical_name,
          c.viSubtitle ?? "",
          c.definition,
          c.source,
          ...c.aliases,
          ...c.usedNames.map((u) => u.label),
        ].join(" "),
      );
      return q.split(" ").every((tok) => hay.includes(tok));
    });
  }, [concepts, domain, search, status]);

  const groupedSections = useMemo(() => {
    if (groupMode === "flat") {
      return [{ domain: "all", rows: orderHierarchically(filteredConcepts, sort) }];
    }
    const byDomain = new Map<string, ConceptSummary[]>();
    for (const c of filteredConcepts) {
      byDomain.set(c.domain, [...(byDomain.get(c.domain) ?? []), c]);
    }
    return DOMAIN_ORDER.filter((d) => byDomain.has(d)).map((d) => ({
      domain: d,
      rows: orderHierarchically(byDomain.get(d)!, sort),
    }));
  }, [filteredConcepts, groupMode, sort]);

  const filteredUnmapped = useMemo(() => {
    const q = normalise(search);
    const list = unmapped.filter((u) => {
      if (!q) return true;
      const hay = normalise([u.displayLabel, ...u.variants, ...u.relatedConcepts.map((r) => r.canonical_name)].join(" "));
      return q.split(" ").every((tok) => hay.includes(tok));
    });
    return [...list].sort((a, b) => {
      if (sort === "tests") return b.tests - a.tests || b.papers - a.papers || a.displayLabel.localeCompare(b.displayLabel);
      if (sort === "scales") return b.scaleCount - a.scaleCount || b.tests - a.tests || a.displayLabel.localeCompare(b.displayLabel);
      if (sort === "name") return a.displayLabel.localeCompare(b.displayLabel);
      return b.papers - a.papers || b.tests + b.scaleCount - (a.tests + a.scaleCount) || a.displayLabel.localeCompare(b.displayLabel);
    });
  }, [search, sort, unmapped]);

  return (
    <div className="concepts-studio">
      <div className="concepts-kpis">
        <div className="concepts-kpi">
          <span className="concepts-kpi-val">{activeCount}</span>
          <span className="concepts-kpi-label">{labels.kpiWithEvidence}</span>
        </div>
        <div className="concepts-kpi">
          <span className="concepts-kpi-val">{emptyCount}</span>
          <span className="concepts-kpi-label">{labels.kpiAwaiting}</span>
        </div>
        <div className="concepts-kpi">
          <span className="concepts-kpi-val">{totalMappedScales}</span>
          <span className="concepts-kpi-label">{labels.kpiScales}</span>
        </div>
        <div className="concepts-kpi">
          <span className="concepts-kpi-val">{unmapped.length}</span>
          <span className="concepts-kpi-label">{labels.kpiUnmapped}</span>
        </div>
      </div>

      <div className="concepts-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "canonical"}
          className={`concepts-tab${tab === "canonical" ? " is-active" : ""}`}
          onClick={() => setTab("canonical")}
          data-testid="tab-canonical"
        >
          {labels.tabCanonical}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "unmapped"}
          className={`concepts-tab${tab === "unmapped" ? " is-active" : ""}`}
          onClick={() => setTab("unmapped")}
          data-testid="tab-unmapped"
        >
          {labels.tabUnmapped}
        </button>
      </div>

      <div className="concepts-toolbar">
        <input
          type="search"
          className="concepts-search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={labels.searchPlaceholder}
          aria-label={labels.searchPlaceholder}
          data-testid="concepts-search"
        />
        <div className="concepts-controls">
          <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as SortKey)} data-testid="concepts-sort">
            <option value="tests">{labels.sortTests}</option>
            <option value="papers">{labels.sortPapers}</option>
            <option value="scales">{labels.sortScales}</option>
            <option value="name">{labels.sortName}</option>
          </select>
          {tab === "canonical" && (
            <button
              type="button"
              className="concepts-toggle-btn"
              onClick={() => setGroupMode((m) => (m === "domain" ? "flat" : "domain"))}
              data-testid="concepts-group-toggle"
            >
              {groupMode === "domain" ? labels.groupByDomain : labels.groupFlat}
            </button>
          )}
        </div>
      </div>

      {tab === "canonical" && (
        <div className="concepts-filter-bar">
          <div className="concepts-chip-row">
            <button
              type="button"
              className={`filter-chip${domain === "all" ? " is-active" : ""}`}
              onClick={() => setDomain("all")}
            >
              {labels.allDomains}
            </button>
            {DOMAIN_ORDER.filter((d) => concepts.some((c) => c.domain === d)).map((d) => (
              <button
                key={d}
                type="button"
                className={`filter-chip${domain === d ? " is-active" : ""}`}
                onClick={() => setDomain(d)}
                data-testid={`domain-chip-${d}`}
              >
                {labels.domainLabels[d] ?? d}
              </button>
            ))}
          </div>
          <div className="concepts-chip-row">
            <button
              type="button"
              className={`filter-chip${status === "all" ? " is-active" : ""}`}
              onClick={() => setStatus("all")}
            >
              {labels.allStatus}
            </button>
            <button
              type="button"
              className={`filter-chip${status === "active" ? " is-active" : ""}`}
              onClick={() => setStatus("active")}
            >
              {labels.activeOnly}
            </button>
            <button
              type="button"
              className={`filter-chip${status === "empty" ? " is-active" : ""}`}
              onClick={() => setStatus("empty")}
            >
              {labels.emptyOnly}
            </button>
          </div>
        </div>
      )}

      {tab === "canonical" ? (
        filteredConcepts.length === 0 ? (
          <p className="empty-state muted">{labels.noMatch}</p>
        ) : (
          <div className="concepts-sections">
            {groupedSections.map((sec) => (
              <section key={sec.domain} className="concepts-domain-group">
                {sec.domain !== "all" && (
                  <h2 className="concepts-domain-heading">
                    <span>{labels.domainLabels[sec.domain] ?? sec.domain}</span>
                    <span className="concepts-domain-count">{sec.rows.length}</span>
                  </h2>
                )}
                <table className="about-table concepts-table">
                  <thead>
                    <tr>
                      <th>{labels.colConcept}</th>
                      <th>{labels.colAliases}</th>
                      <th>{labels.colRoles}</th>
                      <th>{labels.colEvidence}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sec.rows.map(({ item: c, isChild }) => {
                      const others = c.aliases.filter((a) => normalise(a) !== normalise(c.canonical_name));
                      const isParent = parentIds.has(c.id);
                      const hasEvidence = c.tests > 0 || c.scales.count > 0;
                      const discoverHref = `/?${queryToSearch({ ...DEFAULT_QUERY, a: c.canonical_name })}#results`;
                      return (
                        <tr
                          key={c.id}
                          data-testid={`concept-${c.id}`}
                          className={`${isChild ? "concept-row-child" : ""}${!hasEvidence ? " concept-row-empty" : ""}`}
                        >
                          <th scope="row" className="concept-cell-main">
                            <div className="concept-title-line">
                              {isChild && (
                                <span className="concept-tree-branch" aria-hidden="true">
                                  ↳
                                </span>
                              )}
                              <Link href={`/concepts/${c.id}`} className="concept-title-link">
                                {c.canonical_name}
                              </Link>
                              {isParent && <span className="anatomy-pill">{labels.higherOrder}</span>}
                              {isChild && <span className="anatomy-pill">{labels.subDimension}</span>}
                              {!hasEvidence && <span className="anatomy-pill concept-pill-empty">{labels.noPapers}</span>}
                            </div>
                            {lang === "vi" && c.viSubtitle && <div className="concept-vi-sub">{c.viSubtitle}</div>}
                            <div className="concept-def">{c.definition}</div>
                            <div className="concept-source muted">{c.source}</div>
                          </th>
                          <td data-label={labels.colAliases}>
                            <div className="concept-aliases-block">
                              {others.length > 0 ? (
                                <div className="concept-alias-list">{others.join("; ")}</div>
                              ) : (
                                <span className="muted">{labels.none}</span>
                              )}
                              {c.usedNames.length > 0 && (
                                <div className="concept-used-list muted">
                                  {c.usedNames.slice(0, 4).map((u) => `${u.label} (${u.n})`).join("; ")}
                                  {c.usedNames.length > 4 ? ` +${c.usedNames.length - 4}` : ""}
                                </div>
                              )}
                            </div>
                          </td>
                          <td data-label={labels.colRoles}>
                            <RolePills roles={c.roles} />
                          </td>
                          <td data-label={labels.colEvidence} className="concept-cell-evidence">
                            <div className="concept-stat-line">
                              <strong>{c.papers}</strong> {labels.papersLabel} · <strong>{c.tests}</strong> {labels.testsLabel}
                            </div>
                            {c.tests > 0 && (
                              <div className="muted">
                                {c.verifiedTests} ✓ / {c.tests}
                              </div>
                            )}
                            {c.scales.count > 0 && (
                              <div className="concept-scale-line muted">
                                {c.scales.count} scales
                                {c.scales.alphaMin !== null && c.scales.alphaMax !== null
                                  ? ` · α ${c.scales.alphaMin.toFixed(2)}–${c.scales.alphaMax.toFixed(2)}`
                                  : ""}
                              </div>
                            )}
                            <div className="concept-row-actions">
                              <Link href={`/concepts/${c.id}`} className="concept-action-link">
                                {labels.openDossier} →
                              </Link>
                              {c.tests > 0 && (
                                <Link href={discoverHref} className="concept-action-link muted">
                                  {labels.findTests} ↗
                                </Link>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </section>
            ))}
          </div>
        )
      ) : (
        <section className="concepts-unmapped-section" data-testid="unmapped-view">
          <p className="muted concepts-unmapped-intro">{labels.unmappedIntro}</p>
          {filteredUnmapped.length === 0 ? (
            <p className="empty-state muted">{labels.noMatch}</p>
          ) : (
            <table className="about-table concepts-table">
              <thead>
                <tr>
                  <th>{labels.colVariants}</th>
                  <th>{labels.colRelated}</th>
                  <th>{labels.colRoles}</th>
                  <th>{labels.colEvidence}</th>
                </tr>
              </thead>
              <tbody>
                {filteredUnmapped.map((u) => {
                  const discoverHref = `/?${queryToSearch({ ...DEFAULT_QUERY, a: u.displayLabel })}#results`;
                  return (
                    <tr key={u.key}>
                      <th scope="row" className="concept-cell-main">
                        <div className="concept-title-line">
                          <Link href={discoverHref} className="concept-title-link">
                            {u.displayLabel}
                          </Link>
                        </div>
                        {u.variants.length > 1 && <div className="muted">{u.variants.slice(1).join("; ")}</div>}
                      </th>
                      <td data-label={labels.colRelated}>
                        {u.relatedConcepts.length > 0 ? (
                          <div className="concept-related-chips">
                            {u.relatedConcepts.map((rc) => (
                              <Link key={rc.id} href={`/concepts/${rc.id}`} className="anatomy-pill">
                                {rc.canonical_name}
                              </Link>
                            ))}
                          </div>
                        ) : (
                          <span className="muted">—</span>
                        )}
                      </td>
                      <td data-label={labels.colRoles}>
                        <RolePills roles={u.roles} />
                      </td>
                      <td data-label={labels.colEvidence} className="concept-cell-evidence">
                        <div className="concept-stat-line">
                          <strong>{u.papers}</strong> {labels.papersLabel} · <strong>{u.tests}</strong> {labels.testsLabel}
                        </div>
                        {u.scaleCount > 0 && <div className="muted">{u.scaleCount} scales</div>}
                        <div className="concept-row-actions">
                          <Link href={discoverHref} className="concept-action-link">
                            {labels.findTests} ↗
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>
      )}
    </div>
  );
}
