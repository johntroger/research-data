import Link from "next/link";
import { notFound } from "next/navigation";
import { CopyButton } from "@/app/library/copy-button";
import type { RelationBranch } from "@/lib/concepts";
import { loadConceptDossier } from "@/lib/data";
import type { Translate } from "@/lib/i18n";
import { getT } from "@/lib/i18n-server";
import { label } from "@/lib/labels";
import { DEFAULT_QUERY, formatP, formatStats, paperLabel, queryToSearch, type PathRow } from "@/lib/relations";
import { academicSentence } from "@/lib/sentence";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const loaded = await loadConceptDossier(id);
  if (!loaded) return { title: "Concept not found" };
  return { title: `${loaded.dossier.concept.canonical_name} — Construct Dossier` };
}

function BranchCard({
  branch,
  t,
  lang,
}: {
  branch: RelationBranch;
  t: Translate;
  lang: "vi" | "en";
}) {
  const targetHref = branch.targetId
    ? `/concepts/${branch.targetId}`
    : `/?${queryToSearch({ ...DEFAULT_QUERY, a: branch.targetLabel })}#results`;
  return (
    <div className="nomo-card">
      <div className="nomo-card-head">
        <Link href={targetHref} className="nomo-target-link">
          {branch.targetLabel}
        </Link>
        {branch.isCanonical && <span className="anatomy-pill">{lang === "vi" ? "Chuẩn" : "Canonical"}</span>}
      </div>
      <div className="nomo-card-counts muted">
        <strong>{branch.papers}</strong> {lang === "vi" ? "bài" : "papers"} · <strong>{branch.tests}</strong>{" "}
        {lang === "vi" ? "kiểm định" : "tests"} ({branch.verifiedTests} ✓)
      </div>
      <div className="nomo-card-badges">
        {branch.supported > 0 && <span className="nomo-stat ok">✓ {branch.supported}</span>}
        {branch.notSupported > 0 && <span className="nomo-stat warn">✗ {branch.notSupported}</span>}
        {branch.mixed > 0 && <span className="nomo-stat">◐ {branch.mixed}</span>}
        {branch.positive > 0 && <span className="nomo-stat">＋ {branch.positive}</span>}
        {branch.negative > 0 && <span className="nomo-stat">－ {branch.negative}</span>}
        {branch.nonSignificant > 0 && <span className="nomo-stat muted">∅ {branch.nonSignificant}</span>}
      </div>
      <details className="nomo-details">
        <summary>{lang === "vi" ? `Xem ${branch.rows.length} kiểm định` : `View ${branch.rows.length} tests`}</summary>
        <ul className="nomo-path-list">
          {branch.rows.map((r) => {
            const sentence = academicSentence(r);
            return (
              <li key={r.id}>
                <div className="nomo-path-top">
                  <Link href={`/papers/${r.paper_id}?focus=${encodeURIComponent(r.natural_key)}`}>
                    {paperLabel(r.papers)} · {r.studies?.study_label ?? "?"}
                    {r.hypothesis_code ? ` · ${r.hypothesis_code}` : ""}
                  </Link>
                  <span className={`badge badge-${r.badge}`}>{label(t, "badge", r.badge)}</span>
                </div>
                <div className="nomo-path-stats">
                  {r.iv_label_original} → {r.dv_label_original} · <span className="stats">{formatStats(r)}</span>{" "}
                  <span>{label(t, "status", r.status)}</span>
                </div>
                <div className="nomo-path-foot">
                  {r.evidence && (
                    <Link href={`/papers/${r.paper_id}?focus=${encodeURIComponent(r.natural_key)}`} className="muted">
                      tr. {r.evidence.printed_page ?? r.evidence.pdf_page_index + 1}
                    </Link>
                  )}
                  {sentence && <CopyButton text={sentence} label={t("test.copySentence")} track="copy_sentence" />}
                </div>
              </li>
            );
          })}
        </ul>
      </details>
    </div>
  );
}

function MedModCard({ row, t }: { row: PathRow; t: Translate }) {
  const sentence = academicSentence(row);
  return (
    <div className="nomo-card">
      <div className="nomo-card-head">
        <Link href={`/papers/${row.paper_id}?focus=${encodeURIComponent(row.natural_key)}`} className="nomo-target-link">
          {row.iv_label_original} → {row.dv_label_original}
        </Link>
        <span className={`badge badge-${row.badge}`}>{label(t, "badge", row.badge)}</span>
      </div>
      <div className="nomo-card-counts muted">
        {paperLabel(row.papers)} · {row.studies?.study_label ?? "?"}
        {row.mediator_labels.length > 0 ? ` · Med: ${row.mediator_labels.join(", ")}` : ""}
        {row.moderator_labels.length > 0 ? ` · Mod: ${row.moderator_labels.join(", ")}` : ""}
      </div>
      <div className="nomo-path-stats">
        <span className="stats">{formatStats(row)}</span> · {label(t, "status", row.status)}
      </div>
      <div className="nomo-path-foot">
        {row.evidence && (
          <Link href={`/papers/${row.paper_id}?focus=${encodeURIComponent(row.natural_key)}`} className="muted">
            tr. {row.evidence.printed_page ?? row.evidence.pdf_page_index + 1}
          </Link>
        )}
        {sentence && <CopyButton text={sentence} label={t("test.copySentence")} track="copy_sentence" />}
      </div>
    </div>
  );
}

export default async function ConceptDossierPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const includeChildren = sp.children === "1";
  const includeWarn = sp.warn === "1";
  const { lang, t } = await getT();

  const loaded = await loadConceptDossier(id, { includeChildren, includeWarn });
  if (!loaded) notFound();
  const { dossier, paperCitations } = loaded;
  const c = dossier.concept;

  const qs = new URLSearchParams();
  if (includeChildren) qs.set("children", "1");
  if (includeWarn) qs.set("warn", "1");
  const qsStr = qs.toString() ? `?${qs.toString()}` : "";

  const toggleUrl = (opts: { children?: boolean; warn?: boolean }) => {
    const p = new URLSearchParams();
    if (opts.children) p.set("children", "1");
    if (opts.warn) p.set("warn", "1");
    const q = p.toString();
    return q ? `/concepts/${c.id}?${q}` : `/concepts/${c.id}`;
  };

  const discoverHref = `/?${queryToSearch({ ...DEFAULT_QUERY, a: c.canonical_name })}#results`;
  const hasGuardrails =
    dossier.retiredAliases.length > 0 || dossier.siblingUnmapped.length > 0 || dossier.measurementWarnings.length > 0;

  return (
    <article className="dossier-page" data-testid={`concept-dossier-${c.id}`}>
      <div className="dossier-topbar">
        <Link href="/concepts" className="dossier-back">
          {t("dossier.back")}
        </Link>
        <div className="dossier-actions">
          <a href={`/concepts/${c.id}/word${qsStr}`} download className="export-chip" data-testid="dossier-export-word">
            {t("dossier.exportWord")}
          </a>
          <a href={`/concepts/${c.id}/excel${qsStr}`} download className="export-chip" data-testid="dossier-export-excel">
            {t("dossier.exportExcel")}
          </a>
          <Link href={discoverHref} className="export-chip">
            {t("dossier.openDiscover")}
          </Link>
          <Link href={`/map?focus=${encodeURIComponent(c.id)}`} className="export-chip" data-testid="dossier-open-map">
            {t("map.link.openMap")}
          </Link>
        </div>
      </div>

      <section className="dossier-passport">
        <div className="dossier-passport-badges">
          {c.domain && <span className="anatomy-pill">{label(t, "domain", c.domain)}</span>}
          {dossier.children.length > 0 && <span className="anatomy-pill">{t("concepts.badge.higherOrder")}</span>}
          {dossier.parent && <span className="anatomy-pill">{t("concepts.badge.subDimension")}</span>}
        </div>
        <h1>{c.canonical_name}</h1>
        {lang === "vi" && dossier.viSubtitle && <p className="dossier-vi-sub">{dossier.viSubtitle}</p>}
        <p className="dossier-def">{c.definition}</p>
        <p className="dossier-source muted">{c.source}</p>

        <div className="dossier-meta-grid">
          <div>
            <strong>{t("dossier.passport.aliases")}: </strong>
            {c.aliases.length > 0 ? c.aliases.join("; ") : <span className="muted">{t("concepts.none")}</span>}
          </div>
          {dossier.parent && (
            <div>
              <strong>{t("dossier.passport.parent")}: </strong>
              <Link href={`/concepts/${dossier.parent.id}`}>{dossier.parent.canonical_name}</Link>
            </div>
          )}
          {dossier.children.length > 0 && (
            <div>
              <strong>{t("dossier.passport.children")}: </strong>
              {dossier.children.map((ch, idx) => (
                <span key={ch.id}>
                  {idx > 0 ? "; " : ""}
                  <Link href={`/concepts/${ch.id}`}>{ch.canonical_name}</Link>
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="dossier-toggles">
          {dossier.children.length > 0 && (
            <Link
              href={toggleUrl({ children: !includeChildren, warn: includeWarn })}
              className={`filter-chip${includeChildren ? " is-active" : ""}`}
              data-testid="toggle-children"
            >
              {t("dossier.includeChildren")}
            </Link>
          )}
          <Link
            href={toggleUrl({ children: includeChildren, warn: !includeWarn })}
            className={`filter-chip${includeWarn ? " is-active" : ""}`}
            data-testid="toggle-warn"
          >
            {t("dossier.includeWarn")}
          </Link>
        </div>
      </section>

      {hasGuardrails && (
        <section className="dossier-guardrails" data-testid="dossier-guardrails">
          <h2>{t("dossier.guardrails.title")}</h2>
          {dossier.measurementWarnings.includes("mixed_scale_type") && (
            <p className="guardrail-warn">⚠ {t("dossier.guardrails.mixedScale")}</p>
          )}
          {dossier.measurementWarnings.includes("item_count_spread") && (
            <p className="guardrail-warn">⚠ {t("dossier.guardrails.itemSpread")}</p>
          )}
          {dossier.retiredAliases.length > 0 && (
            <div className="guardrail-block">
              <strong>{t("dossier.guardrails.retired")}</strong>
              <ul>
                {dossier.retiredAliases.map((r) => (
                  <li key={r.alias}>
                    <code>{r.alias}</code> — {r.reason}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {dossier.siblingUnmapped.length > 0 && (
            <div className="guardrail-block">
              <strong>{t("dossier.guardrails.siblings")}</strong>
              <div className="concept-related-chips">
                {dossier.siblingUnmapped.map((u) => (
                  <Link
                    key={u.key}
                    href={`/?${queryToSearch({ ...DEFAULT_QUERY, a: u.displayLabel })}#results`}
                    className="anatomy-pill"
                  >
                    {u.displayLabel} ({u.papers})
                  </Link>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      <section className="dossier-section" data-testid="dossier-nomological">
        <h2>{t("dossier.nomological.title")}</h2>
        <div className="nomological-grid">
          <div className="nomo-col">
            <h3>
              {t("dossier.nomological.antecedents")} <span className="concepts-domain-count">{dossier.antecedents.length}</span>
            </h3>
            {dossier.antecedents.length === 0 ? (
              <p className="muted">{t("dossier.nomological.empty")}</p>
            ) : (
              dossier.antecedents.map((b) => <BranchCard key={`${b.targetId ?? b.targetLabel}`} branch={b} t={t} lang={lang} />)
            )}
          </div>
          <div className="nomo-col">
            <h3>
              {t("dossier.nomological.mediators")}{" "}
              <span className="concepts-domain-count">{dossier.mediatorsAndModerators.length}</span>
            </h3>
            {dossier.mediatorsAndModerators.length === 0 ? (
              <p className="muted">{t("dossier.nomological.empty")}</p>
            ) : (
              dossier.mediatorsAndModerators.map((r) => <MedModCard key={r.id} row={r} t={t} />)
            )}
          </div>
          <div className="nomo-col">
            <h3>
              {t("dossier.nomological.consequents")} <span className="concepts-domain-count">{dossier.consequents.length}</span>
            </h3>
            {dossier.consequents.length === 0 ? (
              <p className="muted">{t("dossier.nomological.empty")}</p>
            ) : (
              dossier.consequents.map((b) => <BranchCard key={`${b.targetId ?? b.targetLabel}`} branch={b} t={t} lang={lang} />)
            )}
          </div>
        </div>

        {dossier.theories.length > 0 && (
          <div className="dossier-theories">
            <h3>{t("dossier.theories.title")}</h3>
            <div className="concept-related-chips">
              {dossier.theories.map((th) => (
                <Link key={th.name} href={`/?theory=${encodeURIComponent(th.name)}`} className="anatomy-pill">
                  {th.name} ({th.papers})
                </Link>
              ))}
            </div>
          </div>
        )}
      </section>

      <section className="dossier-section" data-testid="dossier-scales">
        <h2>
          {t("dossier.scales.title")} <span className="concepts-domain-count">{dossier.scales.length}</span>
        </h2>
        {dossier.scales.length === 0 ? (
          <p className="muted">{t("dossier.scales.empty")}</p>
        ) : (
          <div className="dossier-table-wrap">
            <table className="about-table scales-table">
              <thead>
                <tr>
                  <th>{t("discovery.scales.col.construct")}</th>
                  <th>{t("discovery.scales.col.source")}</th>
                  <th>{t("discovery.scales.col.reliability")}</th>
                  <th>{t("discovery.scales.col.paper")}</th>
                </tr>
              </thead>
              <tbody>
                {dossier.scales.map((sc) => {
                  const pCit = paperCitations.get(sc.paperId) ?? sc.paperId;
                  const relMetrics = [
                    sc.alpha !== null ? `α = ${sc.alpha}` : null,
                    sc.cr !== null ? `CR = ${sc.cr}` : null,
                    sc.ave !== null ? `AVE = ${sc.ave}` : null,
                    sc.htmtMax !== null ? `HTMT = ${sc.htmtMax}` : null,
                  ].filter((x): x is string => Boolean(x));
                  const items = sc.items ?? [];
                  return (
                    <tr key={sc.id}>
                      <td>
                        <strong>{sc.constructOriginal}</strong>
                        {sc.definition && <p className="dossier-scale-def">{sc.definition}</p>}
                        {items.length > 0 && (
                          <details className="scale-def">
                            <summary>{t("dossier.scales.items", { n: items.length })}</summary>
                            <ol className="dossier-items-list">
                              {items.map((it, idx) => (
                                <li key={idx}>{it}</li>
                              ))}
                            </ol>
                          </details>
                        )}
                      </td>
                      <td>
                        <div>{sc.scaleSource ?? <span className="muted">—</span>}</div>
                        <div className="scale-meta-pills">
                          {sc.nItems !== null && <span className="anatomy-pill anatomy-n">{sc.nItems} items</span>}
                          {sc.scaleType && <span className="anatomy-pill">{sc.scaleType}</span>}
                          {sc.adapted !== null && <span className="anatomy-pill">{sc.adapted ? "Adapted" : "Adopted"}</span>}
                          {sc.order === "higher" && <span className="anatomy-pill">Higher-order</span>}
                        </div>
                      </td>
                      <td className="stats-mono">
                        {relMetrics.length > 0 ? (
                          <div className="scale-metrics">
                            {relMetrics.map((m) => (
                              <span key={m} className="scale-metric-chip">
                                {m}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="muted">—</span>
                        )}
                      </td>
                      <td>
                        <Link href={`/papers/${sc.paperId}?focus=${encodeURIComponent(sc.naturalKey)}`}>{pCit}</Link>
                        <div className="scale-paper-foot">
                          {sc.pdfPageIndex !== null && (
                            <Link href={`/papers/${sc.paperId}?focus=${encodeURIComponent(sc.naturalKey)}`} className="muted">
                              tr. {sc.printedPage ?? sc.pdfPageIndex + 1}
                            </Link>
                          )}
                          <span className={`badge badge-${sc.badge}`}>{label(t, "badge", sc.badge)}</span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="dossier-section" data-testid="dossier-correlations">
        <h2>{t("dossier.correlations.title")}</h2>
        {dossier.correlations.length === 0 && dossier.conditionCells.length === 0 ? (
          <p className="muted">{t("dossier.correlations.empty")}</p>
        ) : (
          <div className="dossier-corr-stack">
            {dossier.correlations.length > 0 && (
              <div className="dossier-table-wrap">
                <table className="about-table">
                  <thead>
                    <tr>
                      <th>Paper</th>
                      <th>Table</th>
                      <th>N</th>
                      <th>M / SD / α / CR / AVE</th>
                      <th>Correlations (r)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dossier.correlations.map((corr, idx) => (
                      <tr key={`${corr.matrixId}-${idx}`}>
                        <td>
                          <Link href={`/papers/${corr.paperId}?tab=matrix`}>
                            {paperCitations.get(corr.paperId) ?? corr.paperId}
                          </Link>
                          {corr.pdfPageIndex !== null && (
                            <div className="muted">tr. {corr.printedPage ?? corr.pdfPageIndex + 1}</div>
                          )}
                        </td>
                        <td>{corr.sourceTable}</td>
                        <td className="stats-mono">{corr.n ?? "—"}</td>
                        <td className="stats-mono">
                          {[
                            corr.mean !== null ? `M=${corr.mean}` : null,
                            corr.sd !== null ? `SD=${corr.sd}` : null,
                            corr.alpha !== null ? `α=${corr.alpha}` : null,
                            corr.cr !== null ? `CR=${corr.cr}` : null,
                            corr.ave !== null ? `AVE=${corr.ave}` : null,
                          ]
                            .filter(Boolean)
                            .join(", ") || "—"}
                        </td>
                        <td>
                          <div className="concept-related-chips">
                            {corr.correlations.map((pair, pidx) => (
                              <span key={pidx} className="scale-metric-chip">
                                {pair.withVariable}: r = {pair.r}
                              </span>
                            ))}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {dossier.conditionCells.length > 0 && (
              <div className="dossier-table-wrap">
                <table className="about-table">
                  <thead>
                    <tr>
                      <th>Paper</th>
                      <th>Condition</th>
                      <th>N</th>
                      <th>Mean (SD)</th>
                      <th>Test Stat & p</th>
                      <th>Badge</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dossier.conditionCells.map((cell) => (
                      <tr key={cell.id}>
                        <td>
                          <Link href={`/papers/${cell.paperId}?focus=${encodeURIComponent(cell.naturalKey)}`}>
                            {paperCitations.get(cell.paperId) ?? cell.paperId}
                          </Link>
                        </td>
                        <td>{cell.conditionLabel}</td>
                        <td className="stats-mono">{cell.n ?? "—"}</td>
                        <td className="stats-mono">
                          {cell.mean !== null ? `${cell.mean}${cell.sd !== null ? ` (${cell.sd})` : ""}` : "—"}
                        </td>
                        <td className="stats-mono">
                          {[
                            cell.testStatType && cell.testStatValue !== null ? `${cell.testStatType} = ${cell.testStatValue}` : null,
                            formatP({ p_reported_as: cell.pReportedAs, p_value: cell.pValue }),
                          ]
                            .filter(Boolean)
                            .join(", ") || "—"}
                        </td>
                        <td>
                          <span className={`badge badge-${cell.badge}`}>{label(t, "badge", cell.badge)}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </section>
    </article>
  );
}
