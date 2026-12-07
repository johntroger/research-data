import Link from "next/link";
import { summariseConcepts, summariseUnmappedVariables } from "@/lib/concepts";
import { listConceptDetails, listPathRows, listScaleRows } from "@/lib/data";
import { getT } from "@/lib/i18n-server";
import { label } from "@/lib/labels";
import { ConceptsDirectory, type ConceptsDirectoryLabels } from "./concepts-directory";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("concepts.title") };
}

export default async function ConceptsPage() {
  const { lang, t } = await getT();
  const [concepts, rows, scales] = await Promise.all([listConceptDetails(), listPathRows(), listScaleRows()]);
  const list = summariseConcepts(concepts, rows, scales);
  const unmapped = summariseUnmappedVariables(concepts, rows, scales);
  const used = list.filter((c) => c.tests > 0 || c.scales.count > 0).length;
  const empty = list.length - used;

  const labels: ConceptsDirectoryLabels = {
    tabCanonical: t("concepts.tab.canonical", { n: list.length }),
    tabUnmapped: t("concepts.tab.unmapped", { n: unmapped.length }),
    kpiWithEvidence: t("concepts.kpi.withEvidence"),
    kpiAwaiting: t("concepts.kpi.awaiting"),
    kpiScales: t("concepts.kpi.scales"),
    kpiUnmapped: t("concepts.kpi.unmapped"),
    searchPlaceholder: t("concepts.search.placeholder"),
    allDomains: t("concepts.filter.allDomains"),
    allStatus: t("concepts.filter.allStatus", { n: list.length }),
    activeOnly: t("concepts.filter.activeOnly", { n: used }),
    emptyOnly: t("concepts.filter.emptyOnly", { n: empty }),
    sortTests: t("concepts.sort.tests"),
    sortPapers: t("concepts.sort.papers"),
    sortScales: t("concepts.sort.scales"),
    sortName: t("concepts.sort.name"),
    groupByDomain: t("concepts.group.byDomain"),
    groupFlat: t("concepts.group.flat"),
    colConcept: t("concepts.col.concept"),
    colAliases: t("concepts.col.aliases"),
    colRoles: t("concepts.col.roles"),
    colEvidence: t("concepts.col.evidence"),
    colVariants: t("concepts.col.variants"),
    colRelated: t("concepts.col.related"),
    none: t("concepts.none"),
    noneYet: t("concepts.noneYet"),
    noPapers: t("concepts.badge.noPapers"),
    higherOrder: t("concepts.badge.higherOrder"),
    subDimension: t("concepts.badge.subDimension"),
    openDossier: t("concepts.action.dossier"),
    findTests: t("concepts.action.findTests"),
    unmappedIntro: t("concepts.unmapped.intro"),
    noMatch: t("concepts.noMatch"),
    testsLabel: t("concepts.col.tests").toLowerCase(),
    papersLabel: t("concepts.col.papers").toLowerCase(),
    domainLabels: {
      social_media: label(t, "domain", "social_media"),
      branding: label(t, "domain", "branding"),
      ethics: label(t, "domain", "ethics"),
      consumer_behavior: label(t, "domain", "consumer_behavior"),
      unknown: label(t, "domain", "unknown"),
    },
  };

  return (
    <article className="about" data-testid="concepts">
      <h1>{t("concepts.title")}</h1>
      <p>
        {t("concepts.intro.before")}
        <Link href="/about">{t("concepts.intro.link")}</Link>
        {t("concepts.intro.after")}
      </p>
      <p className="muted" data-testid="concepts-total">
        {t("concepts.total", { n: list.length, used })}
      </p>
      <ConceptsDirectory concepts={list} unmapped={unmapped} lang={lang} labels={labels} />
    </article>
  );
}
