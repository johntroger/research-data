import type { Metadata } from "next";
import { Be_Vietnam_Pro, JetBrains_Mono, Lora } from "next/font/google";
import Link from "next/link";
import type { ReactNode } from "react";
import { getLatestRelease } from "@/lib/data";
import { clientMessages } from "@/lib/i18n";
import { getT } from "@/lib/i18n-server";
import { releaseDate, releaseLabel } from "@/lib/release";
import { getOwner } from "@/lib/supabase-server";
import { indexingAllowed } from "@/lib/seo";
import { I18nProvider } from "./i18n-provider";
import { LangSwitch } from "./lang-switch";
import { SiteNav } from "./site-nav";
import "./globals.css";

const lora = Lora({
  subsets: ["latin", "vietnamese"],
  weight: ["500", "600", "700"],
  variable: "--font-serif",
  display: "swap",
});

const beVietnam = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return {
    robots: indexingAllowed() ? { index: true, follow: true } : { index: false, follow: false },
    title: "Research Data",
    description: t("app.description"),
  };
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const [owner, release, { lang, t }] = await Promise.all([getOwner(), getLatestRelease(), getT()]);
  const navItems = [
    { href: "/", label: t("nav.search") },
    { href: "/library", label: t("nav.library") },
    { href: "/matrix", label: t("nav.matrix") },
    { href: "/concepts", label: t("nav.concepts") },
    { href: "/map", label: t("nav.map") },
    { href: "/about", label: t("nav.about") },
  ];
  return (
    <html lang={lang} className={`${lora.variable} ${beVietnam.variable} ${jetbrainsMono.variable}`}>
      <body>
        <a href="#main-content" className="skip-link">
          {lang === "vi" ? "Chuyển tới nội dung chính" : "Skip to main content"}
        </a>
        <I18nProvider lang={lang} messages={clientMessages(lang)}>
          <header className="site-header">
            <div className="header-inner">
              <Link href="/" className="brand">
                <span className="brand-mark" aria-hidden="true">
                  <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
                    <rect x="2.5" y="3" width="6.5" height="14" rx="1.5" stroke="currentColor" strokeWidth="1.7" />
                    <rect x="11" y="3" width="6.5" height="14" rx="1.5" stroke="currentColor" strokeWidth="1.7" />
                    <path d="M5 7h1.5M5 10h1.5M13.5 7H15M13.5 10H15" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                  </svg>
                </span>
                <span>Research Data</span>
              </Link>
              <SiteNav items={navItems} ariaLabel={lang === "vi" ? "Điều hướng chính" : "Primary navigation"} />
              <div className="header-right">
                <LangSwitch lang={lang} />
                {owner ? (
                  <Link href="/admin/quality" className="admin-link">
                    {t("header.admin")}
                  </Link>
                ) : null}
                {owner?.via === "session" ? (
                  <form method="post" action="/auth/logout" className="session-box" data-testid="session-box">
                    <span className="muted" data-testid="session-email">
                      {owner.email}
                    </span>
                    <button type="submit" data-testid="logout">
                      {t("header.logout")}
                    </button>
                  </form>
                ) : null}
              </div>
            </div>
          </header>
          <main id="main-content">{children}</main>
          <footer className="site-footer">
            <div className="footer-inner">
              <span>{t("footer.disclaimer")}</span>
              {release ? (
                <span data-testid="data-release" className="footer-release">
                  {t("footer.release", { label: releaseLabel(release, lang), date: releaseDate(release, lang) })}{" "}
                  <Link href="/about#cach-trich-dan">{t("footer.cite")}</Link>.
                </span>
              ) : null}
              {!owner ? (
                <Link href="/login" className="login-link" data-testid="login-link">
                  {t("footer.login")}
                </Link>
              ) : null}
            </div>
          </footer>
        </I18nProvider>
        {/* Page views without cookies, only when a Cloudflare Web Analytics token is configured, and not for the owner's own visits. */}
        {!owner && process.env.NEXT_PUBLIC_CF_BEACON_TOKEN ? (
          <script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon={JSON.stringify({ token: process.env.NEXT_PUBLIC_CF_BEACON_TOKEN })} />
        ) : null}
      </body>
    </html>
  );
}
