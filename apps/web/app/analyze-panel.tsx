import Link from "next/link";
import { buildDiscoveryUrl, type RelationUrlState } from "@/app/discovery-sidebar";
import type { DiscoveryItem, DiscoveryQuery } from "@/lib/discovery";
import type { Translate } from "@/lib/i18n";
import { label } from "@/lib/labels";
import { decadeOf } from "@/lib/library";

function tally(items: DiscoveryItem[], pick: (p: DiscoveryItem) => string[], limit = 5): { key: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const p of items) {
    for (const v of new Set(pick(p))) {
      if (!v || v === "unknown") continue;
      counts.set(v, (counts.get(v) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([key, count]) => ({ key, count }))
    .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key))
    .slice(0, limit);
}

function BarGroup({
  title,
  rows,
  total,
  renderLabel,
  hrefFor,
}: {
  title: string;
  rows: { key: string; count: number }[];
  total: number;
  renderLabel: (k: string) => string;
  hrefFor: (k: string) => string;
}) {
  if (rows.length === 0) return null;
  return (
    <div className="analyze-card">
      <h3>{title}</h3>
      <ul className="analyze-bars">
        {rows.map((r) => {
          const pct = Math.max(6, Math.round((r.count / Math.max(1, total)) * 100));
          return (
            <li key={r.key}>
              <Link href={hrefFor(r.key)} className="analyze-row">
                <span className="analyze-label">{renderLabel(r.key)}</span>
                <span className="analyze-track">
                  <span className="analyze-fill" style={{ width: `${pct}%` }} />
                </span>
                <span className="analyze-count">{r.count}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function AnalyzePanel({
  papers,
  query,
  rel,
  basePath,
  t,
  lang,
}: {
  papers: DiscoveryItem[];
  query: DiscoveryQuery;
  rel: RelationUrlState;
  basePath: string;
  t: Translate;
  lang: "vi" | "en";
}) {
  if (papers.length === 0) return null;
  const byDecade = tally(papers, (p) => [decadeOf(p.year)], 5);
  const byTheory = tally(papers, (p) => p.theories.map((th) => th.name), 5);
  const byMethod = tally(papers, (p) => p.analysisMethods, 5);
  const byOutcome = tally(papers, (p) => p.outcomes, 5);

  return (
    <details className="analyze-panel" data-testid="analyze-panel">
      <summary>
        {lang === "vi"
          ? `Phân tích nhanh tập kết quả (Analyze Results — ${papers.length} bài)`
          : `Analyze Results (${papers.length} papers)`}
      </summary>
      <div className="analyze-grid">
        <BarGroup
          title={t("filters.years")}
          rows={byDecade}
          total={papers.length}
          renderLabel={(k) => k}
          hrefFor={(k) => buildDiscoveryUrl(basePath, { ...query, years: [k] }, rel)}
        />
        <BarGroup
          title={t("matrix.col.theory")}
          rows={byTheory}
          total={papers.length}
          renderLabel={(k) => k}
          hrefFor={(k) => buildDiscoveryUrl(basePath, { ...query, theories: [k] }, rel)}
        />
        <BarGroup
          title={t("discovery.layer.analysis")}
          rows={byMethod}
          total={papers.length}
          renderLabel={(k) => label(t, "method", k)}
          hrefFor={(k) => buildDiscoveryUrl(basePath, { ...query, methods: [k] }, rel)}
        />
        <BarGroup
          title={t("discovery.layer.outcomes")}
          rows={byOutcome}
          total={papers.length}
          renderLabel={(k) => label(t, "status", k)}
          hrefFor={(k) => buildDiscoveryUrl(basePath, { ...query, outcomes: [k] }, rel)}
        />
      </div>
    </details>
  );
}
