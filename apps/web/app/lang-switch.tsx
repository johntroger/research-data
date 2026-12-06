"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { LANGS, type Lang } from "@/lib/i18n";

function Links({ lang }: { lang: Lang }) {
  const path = usePathname();
  const params = useSearchParams();
  const hrefFor = (target: Lang) => {
    const next = new URLSearchParams(params.toString());
    next.set("lang", target);
    return `${path}?${next.toString()}`;
  };
  return (
    <span className="lang-switch" data-testid="lang-switch" role="group" aria-label="Language">
      {LANGS.map((l) =>
        l === lang ? (
          <strong key={l} className="lang-pill lang-active" aria-current="true">
            {l.toUpperCase()}
          </strong>
        ) : (
          <a key={l} href={hrefFor(l)} hrefLang={l} className="lang-pill" data-testid={`lang-${l}`}>
            {l.toUpperCase()}
          </a>
        ),
      )}
    </span>
  );
}

/** VI | EN: links to the same page with ?lang=…; the proxy stores the choice and removes the parameter again. */
export function LangSwitch({ lang }: { lang: Lang }) {
  return (
    <Suspense fallback={null}>
      <Links lang={lang} />
    </Suspense>
  );
}
