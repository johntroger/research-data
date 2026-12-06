import Link from "next/link";
import { notFound } from "next/navigation";
import { MarkedToggle } from "@/app/marked-list";
import { getPaper, getPaperSheet, listFields, paperLabel } from "@/lib/data";
import { getT } from "@/lib/i18n-server";
import { countryLabel, label, labelKeys, tk } from "@/lib/labels";
import { getOwner } from "@/lib/supabase-server";
import { canDownloadPdf, canViewPdf, pdfLinks } from "@/lib/pdf-access";
import { authorLine, paperFacts, sourceLine } from "@/lib/paper-header";
import { defaultTab, summariseSections } from "@/lib/workspace";
import { EvidenceWorkspace } from "./evidence-workspace";
import { type BriefStrings, PaperBrief } from "./paper-brief";

export const dynamic = "force-dynamic";

export default async function PaperPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { lang, t, tn } = await getT();
  const { id } = await params;
  const paper = await getPaper(id);
  if (!paper) notFound();
  const isOwner = (await getOwner()) !== null;
  const fields = await listFields(paper.id);
  const facts = paperFacts(fields);
  const sheet = await getPaperSheet(paper.id, fields, t("role.mod"));
  const openTab = defaultTab(summariseSections(fields));
  // A link from the search results names the test (its natural key); its estimate is selected first.
  const raw = (await searchParams).focus;
  const focusKey = (Array.isArray(raw) ? raw[0] : raw) || undefined;

  const mapLabels = (group: Parameters<typeof label>[1]) =>
    Object.fromEntries(labelKeys(group).map((k) => [k, label(t, group, k)]));

  const briefStrings: BriefStrings | null = sheet
    ? {
        sheetTitle: t("sheet.title"),
        questionH: t("sheet.question.h"),
        conclusionsH: t("sheet.conclusions.h"),
        abstractH: sheet.abstract ? t("sheet.abstract.h", { source: sheet.abstract.source }) : null,
        whatH: t("sheet.what.h"),
        gapText: sheet.gap ? t("sheet.what.gap", { gap: tk(t, `gap.${sheet.gap}`) }) : null,
        theoriesH: t("sheet.theories.h"),
        designH: t("sheet.design.h"),
        hypH: t("sheet.hyp.h"),
        hypEmpty: t("sheet.hyp.empty"),
        limitsH: t("sheet.limits.h"),
        futureH: t("sheet.future.h"),
        practicalH: t("sheet.practical.h"),
        noteText: t("sheet.note"),
        colStudy: t("sheet.design.col.study"),
        colDesign: t("sheet.design.col.design"),
        colN: t("sheet.design.col.n"),
        colSample: t("sheet.design.col.sample"),
        colCountry: t("sheet.design.col.country"),
        colH: t("sheet.hyp.col.h"),
        colRelation: t("sheet.hyp.col.relation"),
        colStat: t("sheet.hyp.col.stat"),
        colResult: t("sheet.hyp.col.result"),
        colEvidence: t("sheet.hyp.col.evidence"),
        unverifiedText: t("sheet.hyp.unverified"),
        moreLabel: t("sheet.more", { n: "{n}" }),
        designLabels: mapLabels("design"),
        sampleLabels: mapLabels("sample"),
        methodLabels: mapLabels("method"),
        timeLabels: mapLabels("time"),
        statusLabels: mapLabels("status"),
        theoryRoleLabels: {
          tested: tk(t, "theoryRole.tested"),
          extended: tk(t, "theoryRole.extended"),
          hypothesis_derivation: tk(t, "theoryRole.hypothesis_derivation"),
          framing: tk(t, "theoryRole.framing"),
          mentioned: tk(t, "theoryRole.mentioned"),
        },
        countryNames: Object.fromEntries(
          [...new Set(sheet.studies.flatMap((s) => s.countries))].map((c) => [c, countryLabel(c, lang)]),
        ),
      }
    : null;

  return (
    <>
      <div className="paper-topbar">
        <Link href="/" className="back-link">
          ← {t("nav.discover")}
        </Link>
        <div className="paper-topbar-actions">
          <MarkedToggle paperId={paper.id} />
          <a href={`/export/refs?format=ris&paper=${paper.id}`} download className="export-chip">
            RIS
          </a>
          <a href={`/export/refs?format=bibtex&paper=${paper.id}`} download className="export-chip">
            BibTeX
          </a>
          {paper.doi && (
            <a href={`https://doi.org/${paper.doi}`} target="_blank" rel="noreferrer" className="export-chip">
              DOI ↗
            </a>
          )}
        </div>
      </div>

      <header className="paper-head" data-testid="paper-head">
        <h1>{paperLabel(paper)}</h1>
        {paper.authors.length > 0 && (
          <p className="paper-authors" data-testid="paper-authors">
            {authorLine(paper.authors)}
          </p>
        )}
        <p className="muted" data-testid="paper-source">
          {sourceLine(paper) || t("paper.noSource")}
          {paper.doi && (
            <>
              {" · "}
              <a href={`https://doi.org/${paper.doi}`} target="_blank" rel="noreferrer">
                {t("paper.doi", { doi: paper.doi })}
              </a>
            </>
          )}
        </p>
        <div className="paper-pivot-row" data-testid="paper-facts">
          {paper.journal_quartile && <span className="anatomy-pill anatomy-quartile">{paper.journal_quartile}</span>}
          {paper.abdc_rating && <span className="anatomy-pill">ABDC {paper.abdc_rating}</span>}
          {paper.abs_rating && <span className="anatomy-pill">ABS {paper.abs_rating}</span>}
          {paper.retraction_status === "retracted" && <span className="badge badge-disputed">RETRACTED</span>}
          {facts.type && (
            <Link href={`/?type=${encodeURIComponent(facts.type)}`} className="anatomy-pill">
              {label(t, "ptype", facts.type)}
            </Link>
          )}
          {facts.tests > 0 && <span className="anatomy-pill anatomy-n">{tn("paper.facts.tests", facts.tests)}</span>}
          {paper.gap_type && (
            <Link href={`/?gap=${encodeURIComponent(paper.gap_type)}`} className="anatomy-pill anatomy-gap">
              {tk(t, `gap.${paper.gap_type}`)}
            </Link>
          )}
        </div>
      </header>

      {sheet && briefStrings && (
        <PaperBrief
          paperId={paper.id}
          sheet={sheet}
          fields={fields}
          access={{ canView: canViewPdf(), ...pdfLinks(paper) }}
          canDownload={Boolean(paper.pdf_path) && canDownloadPdf(isOwner, paper)}
          lang={lang}
          strings={briefStrings}
          {...(focusKey ? { initialFocusKey: focusKey } : {})}
        />
      )}

      <details id="details" className="audit-drawer" open={Boolean(focusKey)}>
        <summary className="audit-drawer-summary">
          <span>{t("c.brief.audit.h", { n: fields.length })}</span>
        </summary>
        <p className="muted" data-testid="paper-hint">
          {focusKey ? "" : t("paper.hint.tab", { tab: tk(t, `c.tab.${openTab}`) })}
          {t("paper.hint")}
        </p>
        <EvidenceWorkspace
          paperId={paper.id}
          fields={fields}
          canDownload={Boolean(paper.pdf_path) && canDownloadPdf(isOwner, paper)}
          access={{ canView: canViewPdf(), ...pdfLinks(paper) }}
          {...(focusKey ? { focusKey } : {})}
        />
      </details>
    </>
  );
}
