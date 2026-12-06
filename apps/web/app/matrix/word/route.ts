/**
 * Word file (APA 7 tables) of the summary matrix for the filters in the URL (step 3b.3 + M.4):
 * supports dynamic column selection (`cols=...`) and Variable A <-> Variable B relation scoping.
 * GET /matrix/word?q=…&design=…&cols=paper,theory,constructs,design,outcome
 */
import { getLatestRelease, listConcepts, listDiscoveryItems, listMatrixData, listPathRows, paperLabel } from "@/lib/data";
import { filterDiscovery, parseDiscoveryQuery } from "@/lib/discovery";
import { makeT } from "@/lib/i18n";
import { getLang } from "@/lib/i18n-server";
import { provenanceNote } from "@/lib/release";
import { buildMatrix, filterMatrixByRelation } from "@/lib/matrix";
import { hasQuestion, paperLabel as citation, parseQuery } from "@/lib/relations";
import { apaDocument, matrixWordSpec, type MatrixWordColumn } from "@/lib/word-export";
import { countUse } from "@/lib/usage";

export const dynamic = "force-dynamic";

const ALLOWED_COLS = new Set<MatrixWordColumn>([
  "paper",
  "theory",
  "constructs",
  "question",
  "design",
  "rigor",
  "scales",
  "outcome",
  "findings",
  "gap",
  "contributions",
  "limitations",
]);

export async function GET(request: Request) {
  const url = new URL(request.url);
  const params: Record<string, string | string[]> = {};
  for (const key of new Set(url.searchParams.keys())) {
    const values = url.searchParams.getAll(key);
    params[key] = values.length === 1 ? values[0]! : values;
  }
  const query = parseDiscoveryQuery(params);
  const relQuery = parseQuery(params);
  const colsParam = url.searchParams.get("cols");
  const selectedCols = colsParam
    ? colsParam
        .split(",")
        .map((c) => c.trim())
        .filter((c): c is MatrixWordColumn => ALLOWED_COLS.has(c as MatrixWordColumn))
    : undefined;

  const lang = await getLang();
  const [all, data, release, allPaths, concepts] = await Promise.all([
    listDiscoveryItems(),
    listMatrixData(),
    getLatestRelease(),
    hasQuestion(relQuery) ? listPathRows() : Promise.resolve([]),
    hasQuestion(relQuery) ? listConcepts() : Promise.resolve([]),
  ]);
  const basePapers = filterDiscovery(all, query);
  const papers = hasQuestion(relQuery) ? filterMatrixByRelation(basePapers, allPaths, concepts, relQuery).papers : basePapers;
  const rows = buildMatrix(papers.map((p) => p.id), data.theories, data.samples, data.paths, makeT(lang)("role.mod"), {
    measurements: data.measurements,
    summaries: data.summaries,
    statementFields: data.statementFields,
  });
  const now = new Date();
  const filters = [...url.searchParams.entries()].filter(([k]) => k !== "cols").map(([k, v]) => `${k}=${v}`).join(", ");
  const bytes = await apaDocument(
    matrixWordSpec(
      papers.map((p) => {
        const who = p.title ? citation({ title: p.title, authors: p.authors, year: p.year, journal: p.journal, citekey: null, apa_citation: null }) : null;
        const label = paperLabel({ ...p, pdf_path: null, page_count: p.pageCount, oa_status: null, license_source: null });
        return {
          citation: who && who !== p.title ? who : label,
          title: p.title ?? "",
          journal: p.journal,
          journalQuartile: p.journalQuartile,
          gapType: p.gapType,
          row: rows.get(p.id)!,
        };
      }),
      now,
      filters,
      provenanceNote(release, now, url.origin, lang),
      lang,
      selectedCols && selectedCols.length > 0 ? selectedCols : undefined,
    ),
  );
  await countUse("export_word_matrix");
  return new Response(bytes, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "Content-Disposition": `attachment; filename="ma-tran-${now.toISOString().slice(0, 10)}.docx"`,
      "Cache-Control": "no-store",
    },
  });
}
