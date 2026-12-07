import { listMapStudioData } from "@/lib/data";
import { getT } from "@/lib/i18n-server";
import { countryLabel, label, labelKeys } from "@/lib/labels";
import { MapStudio, type MapStudioLabels } from "./map-studio";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("map.title") };
}

export default async function EvidenceMapPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ lang, t }, sp, data] = await Promise.all([getT(), searchParams, listMapStudioData()]);
  const initialIv = typeof sp.iv === "string" ? sp.iv : null;
  const initialDv = typeof sp.dv === "string" ? sp.dv : null;
  const initialFocus = typeof sp.focus === "string" ? sp.focus : null;

  const mapGroup = (group: Parameters<typeof label>[1]) =>
    Object.fromEntries(labelKeys(group).map((k) => [k, label(t, group, k)]));

  const countries = new Set<string>();
  for (const r of data.paths) {
    const raw = r.studies?.samples;
    const list = Array.isArray(raw) ? raw : raw ? [raw] : [];
    for (const s of list) for (const c of s.country_iso ?? []) countries.add(c);
  }
  const countryLabels = Object.fromEntries([...countries].map((c) => [c, countryLabel(c, lang)]));

  const labels: MapStudioLabels = {
    title: t("map.title"),
    subtitle: t("map.studio.subtitle"),
    summaryBefore: t("map.summary.before"),
    summaryLink: t("map.summary.link"),
    summaryAfter: t("map.summary.after"),
    corner: t("map.corner"),
    emptyMap: t("map.none"),
    emptyCellLabel: t("map.emptyCell"),
    cellTitle: t("map.cellTitle"),
    papersSg: t("map.papers.sg"),
    papersPl: t("map.papers.pl"),
    testsSg: t("n.tests.sg"),
    testsPl: t("n.tests.pl"),
    kpiPairs: t("map.kpi.pairs"),
    kpiPlaced: t("map.kpi.placed"),
    kpiCorrelations: t("map.kpi.correlations"),
    kpiContested: t("map.kpi.contested"),
    searchPlaceholder: t("map.filter.search"),
    ivDomainLabel: t("map.filter.ivDomain"),
    dvDomainLabel: t("map.filter.dvDomain"),
    allDomains: t("map.filter.allDomains"),
    layerLabel: t("map.filter.layer"),
    layerDirect: t("map.layer.direct"),
    layerMediated: t("map.layer.mediated"),
    layerModerated: t("map.layer.moderated"),
    layerAll: t("map.layer.all"),
    layerCorrelation: t("map.layer.correlation"),
    colorByLabel: t("map.filter.colorBy"),
    colorSupport: t("map.color.support"),
    colorSign: t("map.color.sign"),
    colorDensity: t("map.color.density"),
    toggleRollup: t("map.toggle.rollup"),
    toggleEmpty: t("map.toggle.empty"),
    toggleWarn: t("map.toggle.warn"),
    legendSupported: t("map.legend.supported"),
    legendMixed: t("map.legend.mixed"),
    legendRejected: t("map.legend.rejected"),
    legendUnverified: t("map.legend.unverified"),
    legendGap: t("map.legend.gap"),
    legendSelf: t("map.legend.self"),
    mobilePickIv: t("map.mobile.pickIv"),
    mobilePickDv: t("map.mobile.pickDv"),
    mobileAll: t("map.mobile.all"),
    viewHeatmap: t("map.view.heatmap"),
    viewNetwork: t("map.view.network"),
    viewGaps: t("map.view.gaps"),
    exportCsvAll: t("map.export.csvAll"),
    domainLabels: mapGroup("domain"),
    inspector: {
      placeholder: t("map.inspector.placeholder"),
      close: t("map.inspector.close"),
      openDiscover: t("map.inspector.openDiscover"),
      openMatrix: t("map.inspector.openMatrix"),
      warnBias: t("map.inspector.warnBias"),
      corrTitle: t("map.inspector.corrTitle"),
      corrNote: t("map.inspector.corrNote"),
      corrFewStudies: t("map.inspector.corrFewStudies"),
      corrEmpty: t("map.inspector.corrEmpty"),
      pathsTitle: t("map.inspector.pathsTitle"),
      covariates: t("map.inspector.covariates"),
      noCovariates: t("map.inspector.noCovariates"),
      expTitle: t("map.inspector.expTitle"),
      contextTitle: t("map.inspector.contextTitle"),
      contextNote: t("map.inspector.contextNote"),
      medModTitle: t("map.inspector.medModTitle"),
      openPdf: t("map.inspector.openPdf"),
      copySentence: t("map.inspector.copySentence"),
      copied: t("map.inspector.copied"),
      exportCsvPair: t("map.export.csvPair"),
      estimateLabels: mapGroup("estimate"),
      designLabels: mapGroup("design"),
      sampleLabels: mapGroup("sample"),
      statusLabels: mapGroup("status"),
      countryLabels,
    },
    network: {
      focusLabel: t("map.net.focusLabel"),
      allNodes: t("map.net.allNodes"),
      hopsLabel: t("map.net.hopsLabel"),
      hop1: t("map.net.hop1"),
      hop2: t("map.net.hop2"),
      minTestsLabel: t("map.net.minTestsLabel"),
      tierAntecedent: t("map.net.tierAntecedent"),
      tierMediator: t("map.net.tierMediator"),
      tierConsequent: t("map.net.tierConsequent"),
      empty: t("map.net.empty"),
      domainLabels: mapGroup("domain"),
    },
    gaps: {
      disclaimer: t("map.gaps.disclaimer"),
      all: t("map.gaps.all"),
      coMeasured: t("map.gaps.coMeasured"),
      contested: t("map.gaps.contested"),
      missingMech: t("map.gaps.missingMech"),
      inspectPair: t("map.gaps.inspectPair"),
      empty: t("map.gaps.empty"),
      probTitle: t("map.gaps.probTitle"),
      probEmpty: t("map.gaps.probEmpty"),
      openPaper: t("map.gaps.openPaper"),
    },
  };

  return (
    <MapStudio
      concepts={data.concepts}
      paths={data.paths}
      correlations={data.correlations}
      conditionCells={data.conditionCells}
      paperGaps={data.paperGaps}
      initialIv={initialIv}
      initialDv={initialDv}
      initialFocus={initialFocus}
      lang={lang}
      labels={labels}
    />
  );
}
