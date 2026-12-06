"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { useT } from "@/app/i18n-provider";

const STORAGE_KEY = "rd_marked_papers_v1";
const CHANGE_EVENT = "rd-marked-change";
const EMPTY: string[] = [];

let cachedRaw: string | null = null;
let cachedList: string[] = EMPTY;

function readMarked(): string[] {
  if (typeof window === "undefined") return EMPTY;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) return cachedList;
    cachedRaw = raw;
    const parsed = raw ? (JSON.parse(raw) as unknown) : EMPTY;
    cachedList = Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : EMPTY;
    return cachedList;
  } catch {
    return EMPTY;
  }
}

function writeMarked(ids: string[]) {
  if (typeof window === "undefined") return;
  try {
    const uniq = [...new Set(ids)];
    const raw = JSON.stringify(uniq);
    cachedRaw = raw;
    cachedList = uniq;
    window.localStorage.setItem(STORAGE_KEY, raw);
    window.dispatchEvent(new Event(CHANGE_EVENT));
  } catch {
    // Ignore storage errors (private mode / quota).
  }
}

function subscribe(cb: () => void) {
  if (typeof window === "undefined") return () => {};
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) cb();
  };
  window.addEventListener(CHANGE_EVENT, cb);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, cb);
    window.removeEventListener("storage", onStorage);
  };
}

export function useMarkedIds(): string[] {
  return useSyncExternalStore(subscribe, readMarked, () => EMPTY);
}

export function MarkedToggle({ paperId }: { paperId: string }) {
  const { lang } = useT();
  const ids = useMarkedIds();
  const checked = ids.includes(paperId);
  const toggle = () => {
    writeMarked(checked ? ids.filter((x) => x !== paperId) : [...ids, paperId]);
  };
  return (
    <button
      type="button"
      className={`marked-toggle${checked ? " active" : ""}`}
      aria-pressed={checked}
      onClick={toggle}
      data-testid={`mark-${paperId}`}
    >
      {checked ? (lang === "vi" ? "✓ Trong giỏ" : "✓ Marked") : lang === "vi" ? "+ Chọn vào giỏ" : "+ Mark"}
    </button>
  );
}

export function MarkedBar({ basePath = "/" }: { basePath?: string }) {
  const { lang } = useT();
  const ids = useMarkedIds();
  if (ids.length === 0) return null;
  const qs = encodeURIComponent(ids.join(","));
  return (
    <div className="marked-bar" data-testid="marked-bar">
      <div className="marked-bar-info">
        <strong>
          {lang === "vi" ? `Giỏ nghiên cứu: ${ids.length} bài đã chọn` : `Marked list: ${ids.length} selected`}
        </strong>
      </div>
      <div className="marked-bar-actions">
        <Link href={`${basePath}?ids=${qs}`} className="export-chip">
          {lang === "vi" ? "Chỉ xem giỏ này" : "Filter to marked"}
        </Link>
        <a href={`/matrix/word?ids=${qs}`} download className="export-chip">
          {lang === "vi" ? "Xuất Word APA 7" : "Word APA 7"}
        </a>
        <a href={`/export/refs?format=ris&ids=${qs}`} download className="export-chip">
          RIS
        </a>
        <a href={`/export/refs?format=bibtex&ids=${qs}`} download className="export-chip">
          BibTeX
        </a>
        <button type="button" className="sidebar-clear" onClick={() => writeMarked([])}>
          {lang === "vi" ? "Xóa giỏ" : "Clear"}
        </button>
      </div>
    </div>
  );
}
