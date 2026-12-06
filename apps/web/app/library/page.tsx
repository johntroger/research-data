import Link from "next/link";
import { listLibraryItems, paperLabel } from "@/lib/data";
import { apaReference } from "@/lib/apa";
import { getT } from "@/lib/i18n-server";
import { filterLibrary, libraryQueryString, parseLibraryQuery } from "@/lib/library";
import { paperLabel as citation } from "@/lib/relations";
import { CopyButton } from "./copy-button";
import { LibraryFilters } from "./filters";

export const dynamic = "force-dynamic";

export default async function LibraryPage({ searchParams }: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
  const { t, tn } = await getT();
  const query = parseLibraryQuery(await searchParams);
  const all = await listLibraryItems();
  const papers = filterLibrary(all, query);
  const filtered = papers.length !== all.length;
  const filterQs = libraryQueryString(query);
  const refsFilter = filterQs ? `&${filterQs}` : "";

  return (
    <>
      <h1>{t("library.title")}</h1>
      {all.length === 0 ? (
        <p className="muted">{t("library.empty")}</p>
      ) : (
        <>
          <LibraryFilters all={all} query={query} filtered={filtered} action="/library" />
          <div className="library-toolbar">
            <p className="library-total" data-testid="library-total">
              {filtered ? t("library.totalFiltered", { shown: papers.length, all: all.length }) : tn("library.total", all.length)}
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
                const who = paper.title ? citation({ title: paper.title, authors: paper.authors, year: paper.year, journal: paper.journal, citekey: null, apa_citation: null }) : null;
                const label = paperLabel({ ...paper, pdf_path: null, page_count: paper.pageCount, oa_status: null, license_source: null });
                const details = [who !== paper.title ? who : null, paper.journal, t("library.pages", { n: paper.pageCount ?? "?" })].filter(Boolean).join(" · ");
                return (
                  <li key={paper.id} className="paper-card" data-testid={`library-${paper.id}`}>
                    <Link href={`/papers/${paper.id}`} className="paper-card-title">
                      {label}
                    </Link>
                    <div className="muted paper-card-meta">{details}</div>
                    <div className="paper-card-foot">
                      <div className="library-counts" data-testid="library-counts">
                        <span className="badge badge-auto_verified">✓ {paper.verified}</span>
                        <span className="badge badge-needs_attention">⚠ {paper.attention}</span>
                        <span className="badge badge-ai_interpreted">◇ {paper.interpreted}</span>
                        {paper.hasMatrix && <span className="matrix-tag">{t("library.hasMatrix").replace(/^\s*·\s*/, "")}</span>}
                      </div>
                      <div className="library-actions">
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
        </>
      )}
    </>
  );
}
