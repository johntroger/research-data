import Link from "next/link";
import { Fragment } from "react";
import { AnalyzePanel } from "@/app/analyze-panel";
import { CorpusBlock } from "@/app/corpus-block";
import { DiscoveryShell } from "@/app/discovery-shell";
import { DiscoverySidebar, type FacetBuckets, type SidebarStrings } from "@/app/discovery-sidebar";
import { ForestPlot } from "@/app/forest-plot";
import { CopyButton } from "@/app/library/copy-button";
import { MarkedBar, MarkedToggle } from "@/app/marked-list";
import { MatrixStudio, type MatrixStudioLabels } from "@/app/matrix/matrix-studio";
import { PermalinkButton } from "@/app/permalink-button";
import { filterScalesByRelation } from "@/lib/concepts";
import { apaReference } from "@/lib/apa";
import { describeCorpus } from "@/lib/corpus";
import {
  listConceptDetails,
  listDiscoveryItems,
  listMatrixData,
  listPathRows,
  listScaleRows,
  listTableCaptions,
  getLatestRelease,
  paperLabel as dataPaperLabel,
} from "@/lib/data";
import {
  buildDiscoveryUrl,
  discoveryFacetOptions,
  discoveryQueryString,
  filterDiscovery,
  hasActiveDiscoveryFilters,
  parseDiscoveryQuery,
  type DiscoveryFacetName,
  type DiscoveryItem,
  type DiscoveryQuery,
  type DiscoveryView,
  type RelationUrlState,
} from "@/lib/discovery";
import { buildForest } from "@/lib/forest";
import type { Translate } from "@/lib/i18n";
import { getT } from "@/lib/i18n-server";
import { countryLabel, label, tk } from "@/lib/labels";
import { buildMatrix, filterMatrixByRelation, pathLine, type MatrixRow, type PathLine } from "@/lib/matrix";
import {
  DEFAULT_QUERY,
  ESTIMATES,
  SAMPLE_QUERIES,
  covariateDiff,
  formatCi,
  formatEstimate,
  formatP,
  formatSe,
  formatStats,
  groupRepeats,
  hasQuestion,
  isSingleConcept,
  isVerified,
  matchedConcepts,
  paperLabel,
  parseQuery,
  queryToSearch,
  rolesInTest,
  sampleSize,
  searchRelations,
  singleTerm,
  suggestions,
  type PathRow,
  type RelationQuery,
} from "@/lib/relations";
import { staleWarning } from "@/lib/release";
import { academicSentence } from "@/lib/sentence";
import { countUse } from "@/lib/usage";

const OUTCOME = ["supported", "not_supported", "mixed", "not_hypothesized"] as const;
const outcomeLabel = (t: Translate, key: (typeof OUTCOME)[number]) => (key === "mixed" ? t("status.mixedForm") : label(t, "status", key));
const captionOf = (captions: Map<string, string>, r: PathRow) =>
  r.evidence?.table_or_figure ? captions.get(`${r.paper_id}|${r.evidence.table_or_figure}`) : undefined;

function TestLine({
  row,
  concepts,
  roles = [],
  t,
  captions,
}: {
  row: PathRow;
  concepts: Map<string, string>;
  roles?: string[];
  t: Translate;
  captions: Map<string, string>;
}) {
  const iv = concepts.get(row.iv_construct_id ?? "");
  const dv = concepts.get(row.dv_construct_id ?? "");
  const stats = formatStats(row);
  const sentence = academicSentence(row);
  return (
    <li data-testid={`test-${row.id}`} className="relation-row">
      <Link href={`/papers/${row.paper_id}?focus=${encodeURIComponent(row.natural_key)}`}>
        {row.studies?.study_label ?? "?"} {row.hypothesis_code ? `· ${row.hypothesis_code} ` : ""}· {row.iv_label_original} → {row.dv_label_original}
      </Link>{" "}
      <span className="stats">{stats}</span> <span>{label(t, "status", row.status)}</span>{" "}
      <span className={`badge badge-${row.badge}`}>{label(t, "badge", row.badge)}</span>
      {sentence && (
        <>
          {" "}
          <CopyButton text={sentence} label={t("test.copySentence")} testId="copy-sentence" track="copy_sentence" />
        </>
      )}
      <div className="muted">
        {roles.length ? `${t("test.roleOf", { roles: roles.map((r) => label(t, "role", r)).join(", ") })} · ` : ""}
        {label(t, "effect", row.effect_type)}
        {row.mediator_labels.length ? t("test.viaMediator", { list: row.mediator_labels.join(", ") }) : ""}
        {row.moderator_labels.length ? t("test.moderatedBy", { list: row.moderator_labels.join(", ") }) : ""}
        {iv && iv !== row.iv_label_original ? t("test.canonicalIv", { name: iv }) : ""}
        {dv && dv !== row.dv_label_original ? t("test.canonicalDv", { name: dv }) : ""}
        {row.evidence?.table_or_figure
          ? captionOf(captions, row)
            ? t("test.tableCaption", { table: row.evidence.table_or_figure, caption: captionOf(captions, row)! })
            : t("test.table", { table: row.evidence.table_or_figure })
          : ""}
        {row.evidence ? t("test.page", { printed: row.evidence.printed_page ?? "?", pdf: row.evidence.pdf_page_index + 1 }) : ""}
      </div>
    </li>
  );
}

function RepeatsTable({ main, repeats, t, captions }: { main: PathRow; repeats: PathRow[]; t: Translate; captions: Map<string, string> }) {
  const sameAsMain = (r: PathRow) => r.estimate === main.estimate && formatP(r) === formatP(main) && (r.se ?? null) === (main.se ?? null);
  return (
    <table className="repeats-table" data-testid="repeats-table">
      <thead>
        <tr>
          <th>{t("repeats.col.where")}</th>
          <th>{t("repeats.col.estimate")}</th>
          <th>{t("repeats.col.p")}</th>
          <th>{t("repeats.col.n")}</th>
          <th>{t("repeats.col.model")}</th>
        </tr>
      </thead>
      <tbody>
        {[main, ...repeats].map((r, i) => {
          const diff = i === 0 ? null : covariateDiff(main, r);
          return (
            <tr key={r.id}>
              <td>
                <Link href={`/papers/${r.paper_id}?focus=${encodeURIComponent(r.natural_key)}`}>
                  {[r.evidence?.table_or_figure, r.evidence ? t("repeats.page", { p: r.evidence.printed_page ?? r.evidence.pdf_page_index + 1 }) : null]
                    .filter(Boolean)
                    .join(" · ") || t("repeats.open")}
                </Link>
                {i === 0 && <span className="muted"> ({t("repeats.main")})</span>}
                {captionOf(captions, r) && <div className="muted">{captionOf(captions, r)}</div>}
              </td>
              <td>{[formatEstimate(r), formatSe(r), formatCi(r)].filter(Boolean).join(", ")}</td>
              <td>{formatP(r)}</td>
              <td>{sampleSize(r)?.toLocaleString("en-US") ?? ""}</td>
              <td>
                {i === 0 ? (
                  <span className="muted">{(main.model_covariates ?? []).join(", ") || t("repeats.noVars")}</span>
                ) : (
                  <>
                    {sameAsMain(r) && <span className="muted">{t("repeats.sameNumber")} </span>}
                    {diff && diff.added.length + diff.missing.length === 0 ? (
                      <span className="muted">{t("repeats.sameVars")}</span>
                    ) : (
                      <span>
                        {diff?.added.map((x) => `+ ${x}`).join(", ")}
                        {diff && diff.added.length > 0 && diff.missing.length > 0 ? "; " : ""}
                        {diff?.missing.map((x) => `− ${x}`).join(", ")}
                      </span>
                    )}
                  </>
                )}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function ActiveFilterChips({
  query,
  rel,
  basePath,
  t,
  lang,
}: {
  query: DiscoveryQuery;
  rel: RelationUrlState;
  basePath: string;
  t: Translate;
  lang: "vi" | "en";
}) {
  const chips: { key: string; label: string; href: string; excluded?: boolean }[] = [];
  const pushChip = (key: string, text: string, next: DiscoveryQuery, excluded = false) =>
    chips.push({ key, label: text, href: buildDiscoveryUrl(basePath, next, rel), excluded });

  if (query.ids.length > 0) pushChip("ids", `${lang === "vi" ? "Giỏ chọn" : "Marked"} (${query.ids.length})`, { ...query, ids: [] });
  if (query.q) pushChip("q", `“${query.q}”`, { ...query, q: "" });
  for (const v of query.domains) pushChip(`dom:${v}`, label(t, "domain", v), { ...query, domains: query.domains.filter((x) => x !== v) });
  for (const v of query.exDomains) pushChip(`exdom:${v}`, `${t("discovery.excludedPrefix")}: ${label(t, "domain", v)}`, { ...query, exDomains: query.exDomains.filter((x) => x !== v) }, true);
  for (const v of query.theoryFamilies) pushChip(`tf:${v}`, label(t, "tfamily", v), { ...query, theoryFamilies: query.theoryFamilies.filter((x) => x !== v) });
  for (const v of query.exTheoryFamilies) pushChip(`extf:${v}`, `${t("discovery.excludedPrefix")}: ${label(t, "tfamily", v)}`, { ...query, exTheoryFamilies: query.exTheoryFamilies.filter((x) => x !== v) }, true);
  for (const v of query.theories) pushChip(`th:${v}`, v, { ...query, theories: query.theories.filter((x) => x !== v) });
  for (const v of query.exTheories) pushChip(`exth:${v}`, `${t("discovery.excludedPrefix")}: ${v}`, { ...query, exTheories: query.exTheories.filter((x) => x !== v) }, true);
  if (query.theoryRole) pushChip("throle", t(`theoryRole.${query.theoryRole}` as Parameters<Translate>[0]), { ...query, theoryRole: "" });
  for (const v of query.methods) pushChip(`m:${v}`, label(t, "method", v), { ...query, methods: query.methods.filter((x) => x !== v) });
  for (const v of query.exMethods) pushChip(`exm:${v}`, `${t("discovery.excludedPrefix")}: ${label(t, "method", v)}`, { ...query, exMethods: query.exMethods.filter((x) => x !== v) }, true);
  for (const v of query.designs) pushChip(`d:${v}`, label(t, "design", v), { ...query, designs: query.designs.filter((x) => x !== v) });
  for (const v of query.exDesigns) pushChip(`exd:${v}`, `${t("discovery.excludedPrefix")}: ${label(t, "design", v)}`, { ...query, exDesigns: query.exDesigns.filter((x) => x !== v) }, true);
  for (const v of query.timeDesigns) pushChip(`tm:${v}`, label(t, "time", v), { ...query, timeDesigns: query.timeDesigns.filter((x) => x !== v) });
  if (query.cmb) pushChip("cmb", query.cmb === "strict" ? t("discovery.layer.cmbStrict") : t("discovery.layer.cmbAny"), { ...query, cmb: "" });
  for (const v of query.samples) pushChip(`s:${v}`, label(t, "sample", v), { ...query, samples: query.samples.filter((x) => x !== v) });
  for (const v of query.exSamples) pushChip(`exs:${v}`, `${t("discovery.excludedPrefix")}: ${label(t, "sample", v)}`, { ...query, exSamples: query.exSamples.filter((x) => x !== v) }, true);
  for (const v of query.countries) pushChip(`c:${v}`, countryLabel(v, lang), { ...query, countries: query.countries.filter((x) => x !== v) });
  for (const v of query.exCountries) pushChip(`exc:${v}`, `${t("discovery.excludedPrefix")}: ${countryLabel(v, lang)}`, { ...query, exCountries: query.exCountries.filter((x) => x !== v) }, true);
  if (query.minN !== null || query.maxN !== null) pushChip("n", `N: ${query.minN ?? "0"}–${query.maxN ?? "∞"}`, { ...query, minN: null, maxN: null });
  for (const v of query.outcomes) pushChip(`out:${v}`, label(t, "status", v), { ...query, outcomes: query.outcomes.filter((x) => x !== v) });
  for (const v of query.gaps) pushChip(`gap:${v}`, label(t, "gap", v), { ...query, gaps: query.gaps.filter((x) => x !== v) });
  for (const v of query.years) pushChip(`y:${v}`, v, { ...query, years: query.years.filter((x) => x !== v) });
  for (const v of query.exYears) pushChip(`exy:${v}`, `${t("discovery.excludedPrefix")}: ${v}`, { ...query, exYears: query.exYears.filter((x) => x !== v) }, true);
  for (const v of query.types) pushChip(`tp:${v}`, label(t, "ptype", v), { ...query, types: query.types.filter((x) => x !== v) });
  for (const v of query.exTypes) pushChip(`extp:${v}`, `${t("discovery.excludedPrefix")}: ${label(t, "ptype", v)}`, { ...query, exTypes: query.exTypes.filter((x) => x !== v) }, true);
  if (query.trust) pushChip("tr", `${t("filters.trust.label")}: ${t(`filters.trust.${query.trust}`)}`, { ...query, trust: "" });
  if (query.matrix) pushChip("mx", t("filters.matrix"), { ...query, matrix: false });

  if (chips.length === 0) return null;
  return (
    <div className="active-chips" data-testid="active-chips">
      {chips.map((c) => (
        <Link key={c.key} href={c.href} className={`active-chip${c.excluded ? " active-chip-excluded" : ""}`}>
          <span>{c.label}</span>
          <span aria-hidden="true">×</span>
        </Link>
      ))}
    </div>
  );
}

export async function DiscoveryWorkspace({
  rawParams,
  defaultView = "papers",
  basePath = "/",
}: {
  rawParams: Record<string, string | string[] | undefined>;
  defaultView?: DiscoveryView;
  basePath?: string;
}) {
  const { lang, t, tn } = await getT();
  const query = parseDiscoveryQuery(rawParams, defaultView);
  const relQuery = parseQuery(rawParams);
  const relState: RelationUrlState = {
    a: relQuery.a,
    b: relQuery.b,
    dir: relQuery.dir,
    role: relQuery.role,
    status: relQuery.status,
    est: relQuery.est,
    sign: relQuery.sign,
    equiv: relQuery.equiv,
    sort: relQuery.sort,
    includeWarn: relQuery.includeWarn,
  };
  const linkedRelease = (Array.isArray(rawParams.v) ? rawParams.v[0] : rawParams.v)?.trim().slice(0, 20) || null;

  const [allItems, allPaths, concepts, release, captions, matrixData, allScales] = await Promise.all([
    listDiscoveryItems(),
    listPathRows(),
    listConceptDetails(),
    getLatestRelease(),
    listTableCaptions(),
    listMatrixData(),
    listScaleRows(),
  ]);

  const papers = filterDiscovery(allItems, query);
  const filtered = papers.length !== allItems.length || hasActiveDiscoveryFilters(query);
  const paperIds = new Set(papers.map((p) => p.id));
  const paperById = new Map<string, DiscoveryItem>(allItems.map((p) => [p.id, p]));

  const formatFacetValue = (facet: DiscoveryFacetName, v: string): string => {
    if (v === "unknown") return t("filters.unknown");
    switch (facet) {
      case "domains":
        return label(t, "domain", v);
      case "theoryFamilies":
        return label(t, "tfamily", v);
      case "methods":
        return label(t, "method", v);
      case "designs":
        return label(t, "design", v);
      case "timeDesigns":
        return label(t, "time", v);
      case "samples":
        return label(t, "sample", v);
      case "countries":
        return `${countryLabel(v, lang)} (${v})`;
      case "outcomes":
        return label(t, "status", v);
      case "gaps":
        return label(t, "gap", v);
      case "types":
        return label(t, "ptype", v);
      case "theories":
      case "years":
        return v;
    }
  };

  const facetList = (facet: DiscoveryFacetName) =>
    discoveryFacetOptions(allItems, query, facet).map((o) => ({ ...o, label: formatFacetValue(facet, o.value) }));

  const facets: FacetBuckets = {
    domains: facetList("domains"),
    theoryFamilies: facetList("theoryFamilies"),
    theories: facetList("theories"),
    designs: facetList("designs"),
    methods: facetList("methods"),
    timeDesigns: facetList("timeDesigns"),
    samples: facetList("samples"),
    countries: facetList("countries"),
    years: facetList("years"),
    types: facetList("types"),
    gaps: facetList("gaps"),
    outcomes: facetList("outcomes"),
  };

  const sidebarStrings: SidebarStrings = {
    title: t("discovery.sidebar.title"),
    clear: t("discovery.sidebar.clear"),
    excludeTitle: t("discovery.sidebar.excludeTitle"),
    undoExclude: t("discovery.sidebar.undoExclude"),
    layerDomains: t("discovery.layer.domains"),
    layerTheories: t("discovery.layer.theories"),
    theoryFamilies: t("discovery.layer.theoryFamilies"),
    specificTheory: t("discovery.layer.specificTheory"),
    searchTheory: t("discovery.layer.searchTheory"),
    theoryRole: t("discovery.layer.theoryRole"),
    theoryRoleAll: t("discovery.layer.theoryRoleAll"),
    theoryRoles: (["hypothesis_derivation", "tested", "extended", "framing", "mentioned"] as const).map((r) => ({
      value: r,
      label: t(`theoryRole.${r}`),
    })),
    layerMethods: t("discovery.layer.methods"),
    analysis: t("discovery.layer.analysis"),
    design: t("discovery.layer.design"),
    time: t("discovery.layer.time"),
    cmb: t("discovery.layer.cmb"),
    cmbAll: t("discovery.layer.cmbAll"),
    cmbStrict: t("discovery.layer.cmbStrict"),
    cmbAny: t("discovery.layer.cmbAny"),
    layerSample: t("discovery.layer.sample"),
    sampleSize: t("discovery.layer.sampleSize"),
    minN: t("discovery.layer.minN"),
    maxN: t("discovery.layer.maxN"),
    applyN: t("discovery.layer.applyN"),
    samples: t("filters.samples"),
    countries: t("filters.countries"),
    layerFindings: t("discovery.layer.findings"),
    outcomes: t("discovery.layer.outcomes"),
    gaps: t("discovery.layer.gaps"),
    layerMeta: t("discovery.layer.meta"),
    years: t("filters.years"),
    types: t("filters.types"),
    trustLabel: t("filters.trust.label"),
    trustAll: t("filters.trust.all"),
    trustHigh: t("filters.trust.high"),
    trustMid: t("filters.trust.mid"),
    matrix: t("filters.matrix"),
  };

  const scopedPaths = allPaths.filter((r) => paperIds.has(r.paper_id));
  const relationResult = hasQuestion(relQuery) ? searchRelations(scopedPaths, concepts, relQuery) : null;
  if (relationResult) await countUse("relation_search");
  const s = relationResult?.summary;
  const merged = relationResult ? matchedConcepts(relQuery, concepts) : [];
  const forest = relationResult ? buildForest(relationResult.rows.filter((r) => relQuery.includeWarn || isVerified(r))) : null;
  const conceptName = new Map(concepts.map((c) => [c.id, c.canonical_name]));
  const names = suggestions(allPaths, concepts);
  const corpus = describeCorpus(allItems);
  const stale = staleWarning(linkedRelease, release, lang);

  const baseScopedScales = allScales.filter((sc) => paperIds.has(sc.paperId));
  const scopedScales = hasQuestion(relQuery) ? filterScalesByRelation(baseScopedScales, concepts, relQuery) : baseScopedScales;
  const matrixRelationFilter = query.view === "matrix" ? filterMatrixByRelation(papers, allPaths, concepts, relQuery) : null;
  const matrixPapers = matrixRelationFilter ? matrixRelationFilter.papers : papers;
  const matrixRows = buildMatrix(
    matrixPapers.map((p) => p.id),
    matrixData.theories,
    matrixData.samples,
    matrixData.paths,
    t("role.mod"),
    {
      measurements: matrixData.measurements,
      summaries: matrixData.summaries,
      statementFields: matrixData.statementFields,
    },
  );
  const matrixRowsRecord: Record<string, MatrixRow> = Object.fromEntries(matrixRows.entries());
  const matrixMatchedPaths: Record<string, PathLine[]> = {};
  if (matrixRelationFilter) {
    for (const [pid, list] of matrixRelationFilter.matchedPathsByPaper.entries()) {
      matrixMatchedPaths[pid] = list.map((r) => pathLine(r, t("role.mod")));
    }
  }

  const legacyQs = discoveryQueryString(query, true);
  const refsFilter = legacyQs ? `&${legacyQs}` : "";
  const linkRel = (nextRel: RelationQuery) => {
    const sp = new URLSearchParams(discoveryQueryString({ ...query, view: "paths" }));
    const rqs = queryToSearch(nextRel);
    for (const [k, v] of new URLSearchParams(rqs).entries()) sp.append(k, v);
    return `${basePath}?${sp.toString()}`;
  };

  const tabHref = (v: DiscoveryView) => buildDiscoveryUrl(basePath, { ...query, view: v }, relState);

  return (
    <div className="discovery-page">
      <div className="discovery-hero">
        <div className="discovery-hero-text">
          <h1>{t("discovery.title")}</h1>
          <p className="muted discovery-subtitle">{t("discovery.subtitle")}</p>
        </div>
        <form method="get" action={basePath} className="discovery-querybar" data-testid="relation-form">
          {query.view !== "papers" && <input type="hidden" name="view" value={query.view} />}
          <div className="querybar-grid">
            <label className="querybar-keyword">
              <span>{t("filters.aria")}</span>
              <input type="search" name="q" defaultValue={query.q} placeholder={t("discovery.queryPlaceholder")} />
            </label>
            <label>
              <span>{t("search.varA")}</span>
              <input name="a" list="variable-names" defaultValue={relQuery.a} placeholder={t("search.placeholderA")} />
            </label>
            <label>
              <span>{t("search.direction")}</span>
              <select name="dir" defaultValue={relQuery.dir}>
                <option value="ab">{t("search.dir.ab")}</option>
                <option value="ba">{t("search.dir.ba")}</option>
                <option value="both">{t("search.dir.both")}</option>
              </select>
            </label>
            <label>
              <span>{t("search.varB")}</span>
              <input name="b" list="variable-names" defaultValue={relQuery.b} placeholder={t("search.placeholderB")} />
            </label>
            <button type="submit">{t("search.submit")}</button>
          </div>
          <datalist id="variable-names">
            {names.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
          <div className="querybar-subrow">
            <div className="querybar-roles">
              <span className="muted">{t("search.role.legend")}:</span>
              {(["direct", "mediated", "moderated", "all"] as const).map((value) => (
                <label key={value}>
                  <input type="radio" name="role" value={value} defaultChecked={relQuery.role === value} /> {tk(t, `search.role.${value}`)}
                </label>
              ))}
            </div>
            <div className="querybar-samples">
              {SAMPLE_QUERIES.map((x) => (
                <Link key={`${x.a}-${x.b}`} href={linkRel({ ...DEFAULT_QUERY, ...x })} className="sample-pill">
                  {x.a} → {x.b}
                </Link>
              ))}
            </div>
          </div>
        </form>
        <ActiveFilterChips query={query} rel={relState} basePath={basePath} t={t} lang={lang} />
      </div>

      <DiscoveryShell defaultCollapsed={query.view === "matrix"}>
        <DiscoverySidebar query={query} rel={relState} facets={facets} strings={sidebarStrings} basePath={basePath} />

        <div className="discovery-main">
          <div className="discovery-tabs" role="tablist" aria-label={t("discovery.title")}>
            <Link href={tabHref("papers")} role="tab" aria-selected={query.view === "papers"} className="discovery-tab" data-testid="view-papers">
              {t("discovery.view.papers")} <span className="tab-count">{papers.length}</span>
            </Link>
            <Link href={tabHref("paths")} role="tab" aria-selected={query.view === "paths"} className="discovery-tab" data-testid="view-paths">
              {t("discovery.view.paths")} <span className="tab-count">{relationResult ? relationResult.rows.length : scopedPaths.length}</span>
            </Link>
            <Link href={tabHref("scales")} role="tab" aria-selected={query.view === "scales"} className="discovery-tab" data-testid="view-scales">
              {t("discovery.view.scales")} <span className="tab-count">{scopedScales.length}</span>
            </Link>
            <Link href={tabHref("matrix")} role="tab" aria-selected={query.view === "matrix"} className="discovery-tab" data-testid="view-matrix">
              {t("discovery.view.matrix")} <span className="tab-count">{query.view === "matrix" ? matrixPapers.length : papers.length}</span>
            </Link>
          </div>

          <MarkedBar basePath={basePath} />
          <AnalyzePanel papers={papers} query={query} rel={relState} basePath={basePath} t={t} lang={lang} />

          {query.view === "papers" && (
            <section data-testid="papers-view">
              <div className="library-toolbar">
                <p className="library-total" data-testid="library-total">
                  {filtered ? t("library.totalFiltered", { shown: papers.length, all: allItems.length }) : tn("library.total", allItems.length)}
                </p>
                {papers.length > 0 && (
                  <p className="muted library-export" data-testid="library-export">
                    <span>{t("library.export.text", { which: filtered ? t("library.export.filtered") : t("library.export.all") })}</span>{" "}
                    <a href={`/export/refs?format=ris${refsFilter}`} download className="export-chip" data-testid="export-ris">
                      {t("library.export.ris")}
                    </a>{" "}
                    <a href={`/export/refs?format=bibtex${refsFilter}`} download className="export-chip" data-testid="export-bibtex">
                      {t("library.export.bibtex")}
                    </a>
                  </p>
                )}
              </div>
              {papers.length === 0 ? (
                <p className="empty-state muted">{t("library.noMatch")}</p>
              ) : (
                <ul className="paper-list">
                  {papers.map((paper) => {
                    const who = paper.title
                      ? paperLabel({ title: paper.title, authors: paper.authors, year: paper.year, journal: paper.journal, citekey: null, apa_citation: null })
                      : null;
                    const pTitle = dataPaperLabel({
                      id: paper.id,
                      doi: paper.doi,
                      title: paper.title,
                      pdf_path: null,
                      page_count: paper.pageCount,
                      oa_status: null,
                      license_source: null,
                      authors: paper.authors,
                      year: paper.year,
                      journal: paper.journal,
                    });
                    const details = [who !== paper.title ? who : null, paper.journal, t("library.pages", { n: paper.pageCount ?? "?" })]
                      .filter(Boolean)
                      .join(" · ");
                    return (
                      <li key={paper.id} className="paper-card" data-testid={`library-${paper.id}`}>
                        <Link href={`/papers/${paper.id}`} className="paper-card-title">
                          {pTitle}
                        </Link>
                        <div className="muted paper-card-meta">{details}</div>
                        <div className="paper-anatomy">
                          {paper.theories.filter((th) => th.role !== "mentioned").slice(0, 3).map((th, idx) => (
                            <Link key={`${th.name}-${idx}`} href={buildDiscoveryUrl(basePath, { ...query, theories: [th.name] }, relState)} className="anatomy-pill anatomy-theory">
                              {th.name}
                            </Link>
                          ))}
                          {paper.analysisMethods.map((m) => (
                            <Link key={m} href={buildDiscoveryUrl(basePath, { ...query, methods: [m] }, relState)} className="anatomy-pill">
                              {label(t, "method", m)}
                            </Link>
                          ))}
                          {paper.designs.map((d) => (
                            <span key={d} className="anatomy-pill">
                              {label(t, "design", d)}
                            </span>
                          ))}
                          {paper.maxN !== null && (
                            <span className="anatomy-pill anatomy-n">N = {paper.minN === paper.maxN ? paper.maxN.toLocaleString("en-US") : `${paper.minN}–${paper.maxN}`}</span>
                          )}
                          {paper.gapType && <span className="anatomy-pill anatomy-gap">{label(t, "gap", paper.gapType)}</span>}
                        </div>
                        <div className="paper-card-foot">
                          <div className="library-counts" data-testid="library-counts">
                            <span className="badge badge-auto_verified">✓ {paper.verified}</span>
                            <span className="badge badge-needs_attention">⚠ {paper.attention}</span>
                            <span className="badge badge-ai_interpreted">◇ {paper.interpreted}</span>
                            {paper.hasMatrix && <span className="matrix-tag">{t("library.hasMatrix").replace(/^\s*·\s*/, "")}</span>}
                          </div>
                          <div className="library-actions">
                            <MarkedToggle paperId={paper.id} />
                            <CopyButton text={apaReference(paper)} label={t("library.copyApa")} testId="copy-apa" track="copy_apa" />
                            {paper.doi && (
                              <a href={`https://doi.org/${paper.doi}`} target="_blank" rel="noreferrer" className="doi-link">
                                {t("library.doi")} ↗
                              </a>
                            )}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          )}

          {query.view === "paths" && (
            <section id="results" data-testid="paths-view">
              {!relationResult && (
                <section data-testid="samples">
                  <div className="empty-state">
                    <p>{t("discovery.paths.needQuery", { n: papers.length })}</p>
                    <ul className="sample-list">
                      {SAMPLE_QUERIES.map((x) => (
                        <li key={`${x.a}-${x.b}`}>
                          <Link href={linkRel({ ...DEFAULT_QUERY, ...x })}>
                            {x.a} → {x.b}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <details className="quick-guide" data-testid="quick-guide">
                    <summary>{t("guide.summary")}</summary>
                    <ol>
                      <li>
                        <strong>{t("guide.1.lead")}</strong>
                        {t("guide.1.rest")}
                      </li>
                      <li>
                        <strong>{t("guide.2.lead")}</strong>
                        {t("guide.2.rest")}
                      </li>
                      <li>
                        <strong>{t("guide.3.lead")}</strong>
                        {t("guide.3.rest")}
                      </li>
                    </ol>
                  </details>
                  <CorpusBlock corpus={corpus} t={t} tn={tn} open />
                </section>
              )}

              {relationResult && s && (
                <>
                  <section className="summary" data-testid="summary">
                    {stale && (
                      <p data-testid="stale-release" role="alert">
                        <strong>{t("result.stale")}</strong>
                        {stale}
                      </p>
                    )}
                    <p data-testid="summary-coverage">
                      {t("result.coverage.before")}
                      <strong>{t("result.coverage.strong", { tests: tn("n.tests", s.matchedTests), papers: tn("n.papers", s.matchedPapers) })}</strong>
                      {t("result.coverage.after", { corpus: s.corpusPapers })}
                    </p>
                    {s.tests === 0 && s.notCounted > 0 ? (
                      <p data-testid="summary-counts">
                        <strong>{t("result.noneVerified")}</strong>
                      </p>
                    ) : (
                      <>
                        <p data-testid="summary-counts">
                          <strong>{t("result.counts", { papers: tn("n.papers", s.papers), studies: tn("n.studies", s.studies), tests: tn("n.tests", s.tests) })}</strong>
                        </p>
                        <p data-testid="summary-outcome">{t("result.outcome", { list: OUTCOME.map((key) => `${outcomeLabel(t, key)} ${s.outcome[key]}`).join(" · ") })}</p>
                        <p data-testid="summary-direction">
                          {t("result.direction", {
                            list: `${label(t, "sign", "positive")} ${s.direction.positive} · ${label(t, "sign", "negative")} ${s.direction.negative} · ${label(t, "sign", "none")} ${s.direction.none}${s.direction.unknown ? ` · ${label(t, "sign", "unknown")} ${s.direction.unknown}` : ""}`,
                          })}
                        </p>
                      </>
                    )}
                    {s.notCounted > 0 && (
                      <p data-testid="summary-not-counted">
                        {tn("result.notCounted", s.notCounted)}.{" "}
                        <Link href={linkRel({ ...relQuery, includeWarn: true })}>{t("result.notCounted.link")}</Link>
                      </p>
                    )}
                    <details className="summary-more" data-testid="summary-more">
                      <summary>{t("result.more.summary")}</summary>
                      {isSingleConcept(relQuery) && (
                        <p data-testid="single-note">
                          <strong>{t("result.single.lead")}</strong>
                          {t("result.single.rest", { term: singleTerm(relQuery) })}
                        </p>
                      )}
                      {merged.length > 0 && (
                        <p data-testid="summary-merged" className="muted">
                          {t("result.merged.lead")}{" "}
                          {merged
                            .map((m) =>
                              t("result.merged.item", {
                                term: m.term,
                                concepts: m.concepts
                                  .map((c) => t("result.merged.alias", { name: c.canonical_name, aliases: c.aliases.join(", ") || t("result.merged.noAlias") }))
                                  .join("; "),
                              }),
                            )
                            .join(" · ")}
                        </p>
                      )}
                      {!(s.tests === 0 && s.notCounted > 0) && (
                        <p data-testid="summary-estimates">
                          {t("result.estimates", {
                            list: ESTIMATES.filter((e) => s.estimates[e] > 0)
                              .map((e) => `${label(t, "estimate", e)} ${s.estimates[e]}`)
                              .join(" · "),
                          })}
                        </p>
                      )}
                    </details>
                  </section>

                  {relationResult.rows.length === 0 ? (
                    <section className="empty-state" data-testid="empty">
                      <p>
                        <strong>{t("result.empty.lead")}</strong>
                        {t("result.empty.rest")}
                      </p>
                      <ul>
                        {!isSingleConcept(relQuery) && relQuery.dir !== "both" && (
                          <li>
                            <Link href={linkRel({ ...relQuery, dir: "both" })}>{t("result.empty.bothDirections")}</Link>
                          </li>
                        )}
                        {!relQuery.equiv && (
                          <li>
                            <Link href={linkRel({ ...relQuery, equiv: true })}>{t("result.empty.equiv")}</Link>
                          </li>
                        )}
                        {!isSingleConcept(relQuery) && relQuery.role !== "all" && (
                          <li>
                            <Link href={linkRel({ ...relQuery, role: "all" })}>{t("result.empty.allRoles")}</Link>
                          </li>
                        )}
                      </ul>
                    </section>
                  ) : (
                    <section data-testid="results">
                      <div className="export-bar">
                        <a href={`/export?${queryToSearch(relQuery)}`} download className="export-chip" data-testid="export-excel">
                          {tn("result.export.excel", relationResult.rows.length)}
                        </a>
                        <a href={`/export/word?${queryToSearch(relQuery)}`} download className="export-chip" data-testid="export-word">
                          {t("result.export.word")}
                        </a>
                        <a href={`/export/csv?${queryToSearch(relQuery)}`} download className="export-chip" data-testid="export-csv">
                          {t("result.export.csv")}
                        </a>
                        {(() => {
                          const matched = matchedConcepts(relQuery, concepts);
                          const ivId = matched.find((m) => m.term === relQuery.a)?.concepts[0]?.id;
                          const dvId = matched.find((m) => m.term === relQuery.b)?.concepts[0]?.id;
                          const mapHref = ivId && dvId ? `/map?iv=${encodeURIComponent(ivId)}&dv=${encodeURIComponent(dvId)}` : ivId || dvId ? `/map?focus=${encodeURIComponent((ivId ?? dvId)!)}` : "/map";
                          return (
                            <Link href={mapHref} className="export-chip" data-testid="discover-open-map">
                              {t("map.link.openMap")}
                            </Link>
                          );
                        })()}
                        <PermalinkButton path={`/?${queryToSearch(relQuery)}${release ? `&v=${encodeURIComponent(release.id)}` : ""}`} testId="permalink" />
                      </div>
                      {forest && <ForestPlot forest={forest} t={t} />}
                      {relationResult.groups.map((g) => (
                        <div key={g.paperId} className="relation-paper" data-testid={`paper-${g.paperId}`}>
                          <h3>
                            <Link href={`/papers/${g.paperId}`}>{paperLabel(g.paper)}</Link>
                            <span className="muted">
                              {g.paper?.journal ? ` · ${g.paper.journal}` : ""}
                              {g.differs ? t("result.paper.differs") : ""}
                            </span>
                          </h3>
                          {g.rows.some(isVerified) && (
                            <ul>
                              {groupRepeats(g.rows.filter(isVerified)).map(({ main, repeats }) => (
                                <Fragment key={main.id}>
                                  <TestLine row={main} concepts={conceptName} roles={rolesInTest(main, concepts, relQuery)} t={t} captions={captions} />
                                  {repeats.length > 0 && (
                                    <li className="repeats-item">
                                      <details className="repeats" data-testid={`repeats-${main.id}`}>
                                        <summary>{tn("result.repeats", repeats.length)}</summary>
                                        <RepeatsTable main={main} repeats={repeats} t={t} captions={captions} />
                                      </details>
                                    </li>
                                  )}
                                </Fragment>
                              ))}
                            </ul>
                          )}
                          {g.rows.some((r) => !isVerified(r)) && (
                            <details className="unverified" data-testid={`unverified-${g.paperId}`}>
                              <summary>{tn("result.unverified", g.rows.filter((r) => !isVerified(r)).length)}</summary>
                              <ul>
                                {g.rows.filter((r) => !isVerified(r)).map((r) => (
                                  <TestLine key={r.id} row={r} concepts={conceptName} roles={rolesInTest(r, concepts, relQuery)} t={t} captions={captions} />
                                ))}
                              </ul>
                            </details>
                          )}
                        </div>
                      ))}
                    </section>
                  )}
                </>
              )}
            </section>
          )}

          {query.view === "scales" && (
            <section id="results" data-testid="scales-view">
              <div className="library-toolbar">
                <p className="library-total">{t("discovery.scales.preview", { n: scopedScales.length, papers: papers.length })}</p>
              </div>
              {scopedScales.length === 0 ? (
                <p className="empty-state muted">{t("library.noMatch")}</p>
              ) : (
                <div className="matrix-scroll">
                  <table className="about-table scales-table">
                    <thead>
                      <tr>
                        <th>{t("discovery.scales.col.construct")}</th>
                        <th>{t("discovery.scales.col.source")}</th>
                        <th>{t("discovery.scales.col.reliability")}</th>
                        <th>{t("discovery.scales.col.paper")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {scopedScales.slice(0, 150).map((sc) => {
                        const p = paperById.get(sc.paperId);
                        const pTitle = p ? paperLabel({ title: p.title, authors: p.authors, year: p.year, journal: p.journal, citekey: null, apa_citation: null }) : sc.paperId;
                        const relMetrics = [
                          sc.alpha !== null ? `α = ${sc.alpha}` : null,
                          sc.cr !== null ? `CR = ${sc.cr}` : null,
                          sc.ave !== null ? `AVE = ${sc.ave}` : null,
                          sc.htmtMax !== null ? `HTMT = ${sc.htmtMax}` : null,
                        ].filter((x): x is string => Boolean(x));
                        return (
                          <tr key={sc.id}>
                            <td>
                              <div>
                                <strong>{sc.constructOriginal}</strong>
                                {sc.domain && <span className="anatomy-pill scale-domain">{label(t, "domain", sc.domain)}</span>}
                              </div>
                              {sc.canonicalName && sc.canonicalName !== sc.constructOriginal && (
                                <div className="muted">
                                  <Link
                                    href={
                                      sc.canonicalConstructId
                                        ? `/concepts/${sc.canonicalConstructId}`
                                        : buildDiscoveryUrl(basePath, { ...query, view: "scales", q: sc.canonicalName }, relState)
                                    }
                                  >
                                    {sc.canonicalName}
                                  </Link>
                                </div>
                              )}
                              {sc.definition && (
                                <details className="scale-def">
                                  <summary>{lang === "vi" ? "Định nghĩa gốc" : "Definition"}</summary>
                                  <p>{sc.definition}</p>
                                </details>
                              )}
                            </td>
                            <td>
                              <div>{sc.scaleSource ?? <span className="muted">—</span>}</div>
                              <div className="scale-meta-pills">
                                {sc.nItems !== null && <span className="anatomy-pill anatomy-n">{sc.nItems} items</span>}
                                {sc.scaleType && <span className="anatomy-pill">{sc.scaleType}</span>}
                                {sc.adapted !== null && <span className="anatomy-pill">{sc.adapted ? "Adapted" : "Adopted"}</span>}
                                {sc.order === "higher" && <span className="anatomy-pill">Higher-order</span>}
                              </div>
                            </td>
                            <td className="stats-mono">
                              {relMetrics.length > 0 ? (
                                <div className="scale-metrics">
                                  {relMetrics.map((m) => (
                                    <span key={m} className="scale-metric-chip">
                                      {m}
                                    </span>
                                  ))}
                                </div>
                              ) : (
                                <span className="muted">—</span>
                              )}
                            </td>
                            <td>
                              <Link href={`/papers/${sc.paperId}?focus=${encodeURIComponent(sc.naturalKey)}`}>{pTitle}</Link>
                              <div className="scale-paper-foot">
                                {sc.pdfPageIndex !== null && (
                                  <Link href={`/papers/${sc.paperId}?focus=${encodeURIComponent(sc.naturalKey)}`} className="muted">
                                    tr. {sc.printedPage ?? sc.pdfPageIndex + 1}
                                  </Link>
                                )}
                                <span className={`badge badge-${sc.badge}`}>{label(t, "badge", sc.badge)}</span>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {query.view === "matrix" &&
            (() => {
              const allDesigns = new Set(matrixPapers.flatMap((p) => p.designs));
              const allSamples = new Set(matrixPapers.flatMap((p) => p.sampleTypes));
              const allTimes = new Set(matrixPapers.flatMap((p) => p.timeDesigns));
              const allMethods = new Set(matrixPapers.flatMap((p) => p.analysisMethods));
              const allGaps = new Set(matrixPapers.map((p) => p.gapType).filter((x): x is string => Boolean(x)));
              const allDomains = new Set(matrixPapers.flatMap((p) => p.domains));
              const allCountries = new Set(matrixPapers.flatMap((p) => p.countries));
              const roles = ["tested", "extended", "hypothesis_derivation", "framing", "mentioned"] as const;
              const statuses = ["supported", "not_supported", "partially_supported", "mixed", "not_hypothesized"] as const;
              const activeFilterCount =
                query.domains.length +
                query.exDomains.length +
                query.theoryFamilies.length +
                query.exTheoryFamilies.length +
                query.theories.length +
                query.exTheories.length +
                query.designs.length +
                query.exDesigns.length +
                query.methods.length +
                query.exMethods.length +
                query.timeDesigns.length +
                query.samples.length +
                query.exSamples.length +
                query.countries.length +
                query.exCountries.length +
                query.gaps.length +
                query.outcomes.length +
                query.years.length +
                query.exYears.length +
                query.types.length +
                query.exTypes.length +
                (query.theoryRole ? 1 : 0) +
                (query.cmb ? 1 : 0) +
                (query.minN !== null || query.maxN !== null ? 1 : 0) +
                (query.trust ? 1 : 0) +
                (query.matrix ? 1 : 0);

              const matrixExportQs = (() => {
                const sp = new URLSearchParams(legacyQs);
                if (hasQuestion(relQuery)) {
                  for (const [k, v] of new URLSearchParams(queryToSearch(relQuery)).entries()) sp.set(k, v);
                }
                return sp.toString();
              })();

              const studioLabels: MatrixStudioLabels = {
                totalText:
                  filtered || matrixRelationFilter
                    ? t("library.totalFiltered", { shown: matrixPapers.length, all: allItems.length })
                    : tn("library.total", allItems.length),
                wordHref: `/matrix/word?${matrixExportQs}`,
                wordLabel: t("matrix.wordLink"),
                excelHref: `/matrix/excel?${matrixExportQs}`,
                excelLabel: lang === "vi" ? "Tải Excel (5 sheets)" : "Download Excel (5 sheets)",
                emptyText: t("library.noMatch"),
                unknown: t("filters.unknown"),
                activeFilterCount,
                relationFilterNote:
                  matrixRelationFilter && hasQuestion(relQuery)
                    ? lang === "vi"
                      ? `Đang lọc Ma trận theo quan hệ “${relQuery.a || "*"} → ${relQuery.b || "*"}”: ${matrixPapers.length} bài`
                      : `Matrix filtered by relation “${relQuery.a || "*"} → ${relQuery.b || "*"}”: ${matrixPapers.length} papers`
                    : null,
                clearRelationHref: matrixRelationFilter && hasQuestion(relQuery) ? buildDiscoveryUrl(basePath, query) : null,
                designLabels: Object.fromEntries([...allDesigns].map((d) => [d, label(t, "design", d)])),
                sampleLabels: Object.fromEntries([...allSamples].map((x) => [x, label(t, "sample", x)])),
                timeLabels: Object.fromEntries([...allTimes].map((x) => [x, label(t, "time", x)])),
                methodLabels: Object.fromEntries([...allMethods].map((x) => [x, label(t, "method", x)])),
                gapLabels: Object.fromEntries([...allGaps].map((x) => [x, label(t, "gap", x)])),
                domainLabels: Object.fromEntries([...allDomains].map((x) => [x, label(t, "domain", x)])),
                countryLabels: Object.fromEntries([...allCountries].map((c) => [c, countryLabel(c, lang)])),
                theoryRoleLabels: Object.fromEntries(roles.map((r) => [r, t(`theoryRole.${r}`)])),
                statusLabels: Object.fromEntries(statuses.map((st) => [st, t(`c.status.${st}`)])),
              };

              return <MatrixStudio papers={matrixPapers} rows={matrixRowsRecord} matchedPaths={matrixMatchedPaths} labels={studioLabels} />;
            })()}
        </div>
      </DiscoveryShell>
    </div>
  );
}
