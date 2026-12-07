import type { CSSProperties } from "react";
import { getLatestRelease, getOverview } from "@/lib/data";
import { CopyButton } from "@/app/library/copy-button";
import { getT } from "@/lib/i18n-server";
import { releaseDate, releaseLabel, toolCitation } from "@/lib/release";

export const dynamic = "force-dynamic";
/** The public address for takedown and correction requests (step 4.8). */
const TAKEDOWN_EMAIL = "tranthanhtung37@gmail.com";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("about.title") };
}

export default async function AboutPage() {
  const { lang, t, tn } = await getT();
  const [o, release] = await Promise.all([getOverview(), getLatestRelease()]);
  const citation = toolCitation(release, new Date());
  const numbers = new Intl.NumberFormat(lang === "vi" ? "vi-VN" : "en-US");
  const releaseNote = release?.note?.trim();
  const formattedReleaseNote = releaseNote
    ? /[.!?…]$/.test(releaseNote)
      ? ` ${releaseNote}`
      : ` ${releaseNote}.`
    : "";
  const badges = [
    { mark: "✓", name: t("about.badge.verified.name"), cls: "badge-auto_verified", text: t("about.badge.verified.text") },
    { mark: "⚠", name: t("about.badge.attention.name"), cls: "badge-needs_attention", text: t("about.badge.attention.text") },
    { mark: "◇", name: t("about.badge.ai.name"), cls: "badge-ai_interpreted", text: t("about.badge.ai.text") },
    { mark: "★", name: t("about.badge.edited.name"), cls: "badge-human_reviewed", text: t("about.badge.edited.text") },
  ];
  const audits = [1, 2, 3].map((n) => [
    t(`about.audit.${n}.round` as "about.audit.1.round"),
    t(`about.audit.${n}.sample` as "about.audit.1.sample"),
    t(`about.audit.${n}.result` as "about.audit.1.result"),
    t(`about.audit.${n}.marker` as "about.audit.1.marker"),
  ]);
  const tocItems = [
    { href: "#kho-hien-co", label: t("about.repo.h") },
    { href: "#cach-hoat-dong", label: t("about.how.h") },
    { href: "#huy-hieu", label: t("about.badges.h") },
    { href: "#do-chinh-xac", label: t("about.audit.h") },
    { href: "#gioi-han", label: t("about.limits.h") },
    { href: "#tep-xuat", label: t("about.files.h") },
    { href: "#cach-trich-dan", label: t("about.cite.h") },
    { href: "#ban-quyen", label: t("about.content.h") },
  ];

  return (
    <article className="about about-page" data-testid="about">
      <header className="about-hero">
        <div className="about-hero-eyebrow">{t("about.what.h")}</div>
        <h1>{t("about.title")}</h1>
        <p className="about-hero-lead">
          <strong>{t("about.what.reference")}</strong>
          {t("about.what.1")}
          <strong>{t("about.what.responsibility")}</strong>
          {t("about.what.2")}
        </p>
        <nav className="about-toc" aria-label={lang === "vi" ? "Mục lục trang giới thiệu" : "About page sections"}>
          {tocItems.map((item) => (
            <a key={item.href} href={item.href} className="about-toc-link">
              {item.label}
            </a>
          ))}
        </nav>
      </header>

      <section className="about-bento-2" aria-label={t("about.what.h")}>
        <div className="about-card">
          <h2>{t("about.open.lead")}</h2>
          <p data-testid="about-open">
            <strong>{t("about.open.lead")}</strong>
            {t("about.open.rest")}
          </p>
        </div>
        <div className="about-card">
          <h2>{t("about.privacy.h")}</h2>
          <p data-testid="about-privacy">
            {t("about.privacy.lead")}
            <strong>{t("about.privacy.strong")}</strong>
            {t("about.privacy.rest")}
          </p>
        </div>
      </section>

      <section id="kho-hien-co" className="about-section">
        <h2>{t("about.repo.h")}</h2>
        <div className="about-kpis">
          <div className="about-kpi">
            <span className="about-kpi-val">{numbers.format(o.papers)}</span>
            <span className="about-kpi-label">{tn("n.papers", o.papers)}</span>
          </div>
          <div className="about-kpi">
            <span className="about-kpi-val">{numbers.format(o.fields)}</span>
            <span className="about-kpi-label">{lang === "vi" ? "giá trị đang hiển thị" : "values shown"}</span>
          </div>
          <div className="about-kpi about-kpi-ok">
            <span className="about-kpi-val">✓ {numbers.format(o.verified)}</span>
            <span className="about-kpi-label">{t("about.badge.verified.name")}</span>
          </div>
          <div className="about-kpi about-kpi-warn">
            <span className="about-kpi-val">
              ⚠ {numbers.format(o.attention)} · ◇ {numbers.format(o.interpreted)}
            </span>
            <span className="about-kpi-label">
              {t("about.badge.attention.name")} · {t("about.badge.ai.name")}
            </span>
          </div>
        </div>

        <p data-testid="about-overview" className="about-overview-line">
          {t("about.repo.lead", { papers: tn("n.papers", o.papers), fields: numbers.format(o.fields) })}
          <span className="badge badge-auto_verified">✓ {numbers.format(o.verified)}</span> ·{" "}
          <span className="badge badge-needs_attention">⚠ {numbers.format(o.attention)}</span> ·{" "}
          <span className="badge badge-ai_interpreted">◇ {numbers.format(o.interpreted)}</span>. {t("about.repo.rest")}
        </p>

        {release && (
          <div className="about-callout" data-testid="about-release">
            <strong>{t("about.release.lead")}</strong>{" "}
            {t("about.release.rest", {
              label: releaseLabel(release, lang),
              date: releaseDate(release, lang),
              version: release.canonical_version,
            })}
            {formattedReleaseNote}
            {t("about.release.more")}
          </div>
        )}
      </section>

      <section id="cach-hoat-dong" className="about-section">
        <h2>{t("about.how.h")}</h2>
        <ol className="about-steps">
          <li className="about-step-card">
            <span className="about-step-num" aria-hidden="true">01</span>
            <p>{t("about.how.1")}</p>
          </li>
          <li className="about-step-card">
            <span className="about-step-num" aria-hidden="true">02</span>
            <p>
              {t("about.how.2.before")}
              <em>{t("about.how.2.quote")}</em>
              {t("about.how.2.after")}
            </p>
          </li>
          <li className="about-step-card">
            <span className="about-step-num" aria-hidden="true">03</span>
            <p>{t("about.how.3")}</p>
          </li>
          <li className="about-step-card">
            <span className="about-step-num" aria-hidden="true">04</span>
            <p>{t("about.how.4")}</p>
          </li>
        </ol>
        <p className="about-note-box">{t("about.how.note")}</p>
      </section>

      <section id="huy-hieu" className="about-section">
        <h2>{t("about.badges.h")}</h2>
        <div className="about-badges-grid">
          {badges.map((b) => (
            <div key={b.mark} className="about-badge-card">
              <div className="about-badge-head">
                <span className={`badge ${b.cls}`}>{b.mark}</span>
                <strong>{b.name}</strong>
              </div>
              <p>{b.text}</p>
            </div>
          ))}
        </div>
        <p className="about-note-box">{t("about.badges.note")}</p>
      </section>

      <section id="do-chinh-xac" className="about-section">
        <h2 id="about-audit-heading">{t("about.audit.h")}</h2>
        <p>{t("about.audit.intro")}</p>
        <div
          className="about-table-wrap"
          tabIndex={0}
          role="region"
          aria-labelledby="about-audit-heading"
          style={
            {
              "--col-2": `"${t("about.audit.col.sample")}"`,
              "--col-3": `"${t("about.audit.col.result")}"`,
              "--col-4": `"${t("about.audit.col.marker")}"`,
            } as CSSProperties
          }
        >
          <table className="about-table about-audit-table" data-testid="about-audits">
            <thead>
              <tr>
                <th>{t("about.audit.col.round")}</th>
                <th>{t("about.audit.col.sample")}</th>
                <th>{t("about.audit.col.result")}</th>
                <th>{t("about.audit.col.marker")}</th>
              </tr>
            </thead>
            <tbody>
              {audits.map((a) => (
                <tr key={a[0]}>
                  {a.map((c, i) => (i === 0 ? <th scope="row" key={i}>{c}</th> : <td key={i}>{c}</td>))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="about-note-muted">{t("about.audit.note")}</p>
      </section>

      <section id="gioi-han" className="about-section">
        <h2>{t("about.limits.h")}</h2>
        <ul className="about-limits-list">
          <li>{t("about.limits.1")}</li>
          <li>{t("about.limits.2")}</li>
          <li>{t("about.limits.3")}</li>
          <li>{t("about.limits.4")}</li>
          <li>{t("about.limits.5")}</li>
        </ul>
      </section>

      <section id="tep-xuat" className="about-section">
        <h2>{t("about.files.h")}</h2>
        <p>{t("about.files.intro")}</p>
        <ul className="about-fields-grid">
          <li>
            <code>estimate</code>
            <span>{t("about.files.estimate")}</span>
          </li>
          <li>
            <code>estimate_type</code>
            <span>{t("about.files.estimateType")}</span>
          </li>
          <li>
            <span className="about-code-group">
              <code>se</code> <code>ci_low</code> <code>ci_high</code>
            </span>
            <span>{t("about.files.interval")}</span>
          </li>
          <li>
            <code>n</code>
            <span>{t("about.files.n")}</span>
          </li>
          <li>
            <code>result</code>
            <span>
              {t("about.files.result")} (<code>supported</code>, <code>not_supported</code>, <code>partially_supported</code>,{" "}
              <code>not_hypothesized</code>)
            </span>
          </li>
          <li>
            <code>effect_direction</code>
            <span>
              {t("about.files.direction")} (<code>positive</code>, <code>negative</code>, <code>none</code>, <code>unknown</code>)
            </span>
          </li>
          <li>
            <code>badge</code>
            <span>
              {t("about.files.badge")} (<code>auto_verified</code>, <code>needs_attention</code>, <code>ai_interpreted</code>,{" "}
              <code>human_reviewed</code>)
            </span>
          </li>
          <li>
            <span className="about-code-group">
              <code>printed_page</code> <code>pdf_page</code>
            </span>
            <span>{t("about.files.pages")}</span>
          </li>
        </ul>
      </section>

      <section className="about-bento-2 about-footer-grid">
        <div id="cach-trich-dan" className="about-card">
          <h2>{t("about.cite.h")}</h2>
          <p>{t("about.cite.p")}</p>
          <blockquote className="about-citation-box" data-testid="tool-citation">
            {citation}
          </blockquote>
          <div className="about-citation-actions">
            <CopyButton text={citation} label={t("about.cite.copy")} testId="copy-tool-citation" />
          </div>
        </div>

        <div id="ban-quyen" className="about-card">
          <h2>{t("about.content.h")}</h2>
          <p>
            {t("about.content.p")}
            <a
              href={`mailto:${TAKEDOWN_EMAIL}?subject=${encodeURIComponent(t("about.content.subject"))}`}
              data-testid="takedown-contact"
              className="about-email-link"
            >
              {TAKEDOWN_EMAIL}
            </a>
            {t("about.content.after")}
          </p>
        </div>
      </section>
    </article>
  );
}
