/**
 * CSV of canonical correlation pairs with Fisher's z and sampling variance (vi_z)
 * for R (`metafor` / `metaSEM`) and JASP (step E.4, Mục 8.7).
 * GET /map/csv[?iv=<id>&dv=<id>&rollup=1]
 */
import { toCsv } from "@/lib/csv";
import { getLatestRelease, listMapStudioData } from "@/lib/data";
import { buildMetaforCsvRows, METAFOR_CSV_COLUMNS } from "@/lib/evidence-map";
import { countUse } from "@/lib/usage";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const ivId = url.searchParams.get("iv");
  const dvId = url.searchParams.get("dv");
  const rollupChildren = url.searchParams.get("rollup") === "1";

  const [{ concepts, correlations }, release] = await Promise.all([listMapStudioData(), getLatestRelease()]);
  const releaseId = release?.id ?? "chua-co-ban";
  const rows = buildMetaforCsvRows({
    concepts,
    correlations,
    releaseId,
    ivId,
    dvId,
    rollupChildren,
  });
  const body = toCsv(METAFOR_CSV_COLUMNS, rows);
  await countUse("export_csv");

  const pairSuffix = ivId && dvId ? `_${ivId}-${dvId}` : "";
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="evidence-map-metafor${pairSuffix}_ban-${releaseId}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
