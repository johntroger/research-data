import { conceptWordSpec } from "@/lib/concept-export";
import { getLatestRelease, loadConceptDossier } from "@/lib/data";
import { getLang } from "@/lib/i18n-server";
import { provenanceNote } from "@/lib/release";
import { countUse } from "@/lib/usage";
import { apaDocument } from "@/lib/word-export";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const url = new URL(request.url);
  const includeChildren = url.searchParams.get("children") === "1";
  const includeWarn = url.searchParams.get("warn") === "1";
  const lang = await getLang();

  const [loaded, release] = await Promise.all([
    loadConceptDossier(id, { includeChildren, includeWarn }),
    getLatestRelease(),
  ]);
  if (!loaded) return new Response("Not found", { status: 404 });

  const now = new Date();
  const bytes = await apaDocument(
    conceptWordSpec(
      loaded.dossier,
      loaded.paperCitations,
      now,
      provenanceNote(release, now, url.origin, lang),
      lang,
    ),
  );

  await countUse("export_word");
  const slug = id.replace(/[^a-z0-9_-]/gi, "-");
  return new Response(bytes, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "Content-Disposition": `attachment; filename="concept-${slug}-${now.toISOString().slice(0, 10)}.docx"`,
      "Cache-Control": "no-store",
    },
  });
}
