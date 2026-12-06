import Link from "next/link";
import { notFound } from "next/navigation";
import { getPaper, getPaperSheet, listFields, paperLabel } from "@/lib/data";
import { getT } from "@/lib/i18n-server";
import { label, tk } from "@/lib/labels";
import { getOwner } from "@/lib/supabase-server";
import { canDownloadPdf, canViewPdf, pdfLinks } from "@/lib/pdf-access";
import { authorLine, paperFacts, sourceLine } from "@/lib/paper-header";
import { defaultTab, summariseSections } from "@/lib/workspace";
import { EvidenceWorkspace } from "./evidence-workspace";
import { PaperSheet } from "./paper-sheet";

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

  return (
    <>
      <div className="paper-back">
        <Link href="/" className="back-link">
          ← {t("nav.discover")}
        </Link>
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
          {facts.type && (
            <Link href={`/?type=${encodeURIComponent(facts.type)}`} className="anatomy-pill">
              {label(t, "ptype", facts.type)}
            </Link>
          )}
          {facts.designs.map((d) => (
            <Link key={d} href={`/?design=${encodeURIComponent(d)}`} className="anatomy-pill">
              {label(t, "design", d)}
            </Link>
          ))}
          {facts.tests > 0 && <span className="anatomy-pill anatomy-n">{tn("paper.facts.tests", facts.tests)}</span>}
          {paper.gap_type && (
            <Link href={`/?gap=${encodeURIComponent(paper.gap_type)}`} className="anatomy-pill anatomy-gap">
              {tk(t, `gap.${paper.gap_type}`)}
            </Link>
          )}
        </div>
        <p className="muted paper-refs" data-testid="paper-refs">
          <span>{t("paper.refs")}</span>{" "}
          <a href={`/export/refs?format=ris&paper=${paper.id}`} download className="export-chip">
            RIS
          </a>{" "}
          <a href={`/export/refs?format=bibtex&paper=${paper.id}`} download className="export-chip">
            BibTeX
          </a>
        </p>
      </header>
      {sheet && <PaperSheet sheet={sheet} paperId={paper.id} t={t} tn={tn} lang={lang} canView={canViewPdf() && Boolean(paper.pdf_path)} />}
      <h2 id="details" className="details-h">
        {t("sheet.details.h")}
      </h2>
      <p className="muted" data-testid="paper-hint">
        {focusKey ? "" : t("paper.hint.tab", { tab: tk(t, `c.tab.${openTab}`) })}
        {t("paper.hint")}
      </p>
      <EvidenceWorkspace paperId={paper.id} fields={fields} canDownload={Boolean(paper.pdf_path) && canDownloadPdf(isOwner, paper)} access={{ canView: canViewPdf(), ...pdfLinks(paper) }} {...(focusKey ? { focusKey } : {})} />
    </>
  );
}
