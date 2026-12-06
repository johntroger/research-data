/**
 * Multi-sheet Excel export of the Matrix Studio (step M.4):
 * GET /matrix/excel?q=...&design=...
 */
import { getLatestRelease, listConcepts, listDiscoveryItems, listMatrixData, listPathRows } from "@/lib/data";
import { filterDiscovery, parseDiscoveryQuery } from "@/lib/discovery";
import { makeT } from "@/lib/i18n";
import { getLang } from "@/lib/i18n-server";
import { buildMatrix, filterMatrixByRelation } from "@/lib/matrix";
import { buildMatrixWorkbook } from "@/lib/matrix-excel";
import { hasQuestion, parseQuery } from "@/lib/relations";
import { provenanceNote } from "@/lib/release";
import { countUse } from "@/lib/usage";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const params: Record<string, string | string[]> = {};
  for (const key of new Set(url.searchParams.keys())) {
    const values = url.searchParams.getAll(key);
    params[key] = values.length === 1 ? values[0]! : values;
  }
  const query = parseDiscoveryQuery(params);
  const relQuery = parseQuery(params);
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
  const bytes = await buildMatrixWorkbook({
    papers,
    rows,
    exportedAt: now,
    filters,
    provenance: provenanceNote(release, now, url.origin, lang),
    lang,
    origin: url.origin,
  });

  await countUse("export_excel");
  return new Response(bytes, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="ma-tran-${now.toISOString().slice(0, 10)}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
