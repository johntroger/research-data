/**
 * Server-side data access through Supabase's REST API with the public (anon) key,
 * so the web sees exactly what visitors are allowed to see (RLS: no hidden fields, no runs).
 */
import {
  buildEvidenceStudio,
  type PaperGapRecord,
  type StudioCorrelationInput,
} from "./evidence-map";
import type { Badge } from "@research-data/schema";
import {
  buildConceptDossier,
  type ConceptConditionRow,
  type ConceptDetail,
  type ConceptDossier,
  type DossierCorrelationInput,
} from "./concepts";
import type { DataRelease } from "./release";
import { canonicalizeTheory, theoryFamilyOf } from "./theory-taxonomy";
import type { DiscoveryItem, ScaleRow } from "./discovery";
import type { LibraryItem } from "./library";
import { buildSheet, type MatrixInput, type MeasureInput, type Sheet, type StudyDetailInput, type SummaryRow } from "./paper-sheet";
import {
  buildMatrix,
  type MatrixMeasurementInput,
  type MatrixPath,
  type MatrixStatementFieldInput,
  type MatrixSummaryInput,
  type PathLine,
  type SampleRow,
  type TheoryRow,
} from "./matrix";
import type { Concept, PaperInfo, PathRow } from "./relations";

export interface Paper {
  id: string;
  doi: string | null;
  title: string | null;
  pdf_path: string | null;
  page_count: number | null;
  oa_status: string | null;
  license_source: string | null;
  authors: { given?: string | null; family?: string | null }[];
  year: number | null;
  journal: string | null;
  volume?: string | null;
  issue?: string | null;
  pages?: string | null;
  paper_type?: string | null;
  gap_type?: string | null;
  problematization_hint?: string | null;
  journal_quartile?: string | null;
  abs_rating?: string | null;
  abdc_rating?: string | null;
  retraction_status?: string | null;
  file_hash?: string | null;
  oa_url?: string | null;
  oa_license?: string | null;
}

export interface CheckResult {
  name: string;
  passed: boolean;
  detail: string;
}

export interface ExtractedField {
  id: string;
  natural_key: string;
  field_name: string;
  tier: "T1" | "T2" | "T3";
  value: unknown;
  evidence_quote: string | null;
  pdf_page_index: number | null;
  printed_page: string | null;
  badge: Badge;
  check_results: { checks?: CheckResult[] };
  /** Where the quote sits on its PDF page, in PDF points (step 3a.3); null when it could not be placed. */
  highlight: { page: number; rects: [number, number, number, number][] } | null;
}

function config() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY in apps/web/.env.local");
  }
  return { url, key };
}

/**
 * Every read here uses the visitor's rights (the anon key), so what comes back is the same for everyone and can be remembered. In production
 * a function instance keeps each answer for DATA_CACHE_SECONDS (default 60) instead of asking the database again on every page; new data
 * therefore shows up within a minute. In development and tests nothing is kept (0), so a change shows at once.
 */
const CACHE_MS = Number(process.env.DATA_CACHE_SECONDS ?? (process.env.NODE_ENV === "production" ? 60 : 0)) * 1000;
const CACHE_MAX_ENTRIES = 300;
const remembered = new Map<string, { at: number; value: Promise<unknown> }>();

function memoised<T>(key: string, load: () => Promise<T>): Promise<T> {
  if (CACHE_MS <= 0) return load();
  const now = Date.now();
  const hit = remembered.get(key);
  if (hit && now - hit.at < CACHE_MS) return hit.value as Promise<T>;
  const value = load();
  remembered.set(key, { at: now, value });
  value.catch(() => remembered.delete(key)); // never remember a failure
  for (const k of remembered.keys()) {
    if (remembered.size <= CACHE_MAX_ENTRIES) break;
    remembered.delete(k);
  }
  return value;
}

function rest<T>(pathAndQuery: string): Promise<T> {
  return memoised(`rest:${pathAndQuery}`, () => fetchRest<T>(pathAndQuery));
}

async function fetchRest<T>(pathAndQuery: string): Promise<T> {
  const { url, key } = config();
  const res = await fetch(`${url}/rest/v1/${pathAndQuery}`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Supabase ${res.status}: ${await res.text()}`);
  return (await res.json()) as T;
}

const PAPER_COLUMNS =
  "id,doi,title,pdf_path,page_count,oa_status,license_source,authors,year,journal,volume,issue,pages,paper_type,gap_type,problematization_hint,journal_quartile,abs_rating,abdc_rating,retraction_status,file_hash,oa_url,oa_license";

export function listPapers(): Promise<Paper[]> {
  return restAll<Paper>(`papers?select=${PAPER_COLUMNS}&order=created_at.desc,id`);
}

/** How many visible fields of each paper are ✓ / ⚠ / ◇ (a view that obeys the visitor's row-level security). */
export interface BadgeCounts {
  paper_id: string;
  verified: number;
  attention: number;
  interpreted: number;
}

export async function listBadgeCounts(): Promise<Map<string, BadgeCounts>> {
  const rows = await restAll<BadgeCounts>("paper_badge_counts?select=paper_id,verified,attention,interpreted&order=paper_id");
  return new Map(rows.map((r) => [r.paper_id, r]));
}

export async function getPaper(id: string): Promise<Paper | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const rows = await rest<Paper[]>(`papers?select=${PAPER_COLUMNS}&id=eq.${id}`);
  return rows[0] ?? null;
}

const FIELD_COLUMNS = "id,natural_key,field_name,tier,value,evidence_quote,pdf_page_index,printed_page,badge,check_results,highlight";

/** Every field of a paper, page by page: the REST API returns at most 1000 rows per request and a long paper has more (it used to lose the end of the list). */
export function listFields(paperId: string): Promise<ExtractedField[]> {
  return restAll<ExtractedField>(`extracted_fields?select=${FIELD_COLUMNS}&paper_id=eq.${paperId}&order=natural_key,id`);
}

/** Short display name for a paper: its title, else the PDF file name (a paper whose metadata has not been found yet). */
export function paperLabel(paper: Paper): string {
  return paper.title ?? paper.pdf_path?.split("/").pop()?.replace(/\.pdf$/i, "") ?? paper.id;
}

/** Papers with the facts the library filters on (step 3b.1), read with the visitor's rights. */
export async function listLibraryItems(): Promise<LibraryItem[]> {
  return listDiscoveryItems();
}

/** Full 6-layer academic discovery records for the Scopus/WoS workspace (step 3c.1). */
export async function listDiscoveryItems(): Promise<DiscoveryItem[]> {
  const [papers, studies, samples, matrices, counts, theories, canonicalTheories, measurements, paths, constructs] = await Promise.all([
    listPapers(),
    restAll<{
      paper_id: string;
      research_design: string | null;
      time_design: string | null;
      analysis_method: string[];
      cmb_statistical: string[];
      cmb_weak_only: boolean | null;
    }>("studies?select=paper_id,research_design,time_design,analysis_method,cmb_statistical,cmb_weak_only&order=id"),
    restAll<{ paper_id: string; n: number | null; sample_type: string | null; country_iso: string[]; market_type: string | null }>(
      "samples?select=paper_id,n,sample_type,country_iso,market_type&order=id",
    ),
    restAll<{ paper_id: string }>("correlation_matrices?select=paper_id&order=id"),
    listBadgeCounts(),
    restAll<{ paper_id: string; theory_name_original: string; theory_id: string | null; application_role: string }>(
      "paper_theories?select=paper_id,theory_name_original,theory_id,application_role&order=id",
    ),
    restAll<{ id: string; canonical_name: string }>("theories?select=id,canonical_name&order=id"),
    restAll<{ paper_id: string; construct_label_original: string; canonical_construct_id: string | null }>(
      "measurements?select=paper_id,construct_label_original,canonical_construct_id&order=id",
    ),
    restAll<{ paper_id: string; status: string; iv_construct_id: string | null; dv_construct_id: string | null }>(
      "path_results?select=paper_id,status,iv_construct_id,dv_construct_id&order=id",
    ),
    restAll<{ id: string; canonical_name: string; domain: string }>("constructs?select=id,canonical_name,domain&order=id"),
  ]);
  const by = <T extends { paper_id: string }>(rows: T[]) => {
    const m = new Map<string, T[]>();
    for (const r of rows) m.set(r.paper_id, [...(m.get(r.paper_id) ?? []), r]);
    return m;
  };
  const uniq = (xs: (string | null | undefined)[]) => [...new Set(xs.filter((x): x is string => !!x))];
  const studiesBy = by(studies);
  const samplesBy = by(samples);
  const theoriesBy = by(theories);
  const measBy = by(measurements);
  const pathsBy = by(paths);
  const matrixIds = new Set(matrices.map((m) => m.paper_id));
  const constructById = new Map(constructs.map((c) => [c.id, c]));
  const theoryById = new Map(canonicalTheories.map((th) => [th.id, th.canonical_name]));

  return papers.map((p) => {
    const c = counts.get(p.id);
    const pStudies = studiesBy.get(p.id) ?? [];
    const pSamples = samplesBy.get(p.id) ?? [];
    const pTheories = theoriesBy.get(p.id) ?? [];
    const pMeas = measBy.get(p.id) ?? [];
    const pPaths = pathsBy.get(p.id) ?? [];
    const ns = pSamples.map((s) => s.n).filter((n): n is number => typeof n === "number" && n > 0);
    const hasStrictCmb = pStudies.some((s) => (s.cmb_statistical ?? []).length > 0 && !s.cmb_weak_only);
    const hasAnyCmb = pStudies.some((s) => (s.cmb_statistical ?? []).length > 0);
    const constructIds = uniq([
      ...pMeas.map((m) => m.canonical_construct_id),
      ...pPaths.flatMap((r) => [r.iv_construct_id, r.dv_construct_id]),
    ]);
    return {
      id: p.id,
      title: p.title,
      authors: p.authors ?? [],
      year: p.year,
      journal: p.journal,
      journalQuartile: p.journal_quartile ?? null,
      absRating: p.abs_rating ?? null,
      abdcRating: p.abdc_rating ?? null,
      doi: p.doi,
      volume: p.volume ?? null,
      issue: p.issue ?? null,
      pages: p.pages ?? null,
      pageCount: p.page_count,
      paperType: p.paper_type ?? null,
      designs: uniq(pStudies.map((s) => s.research_design)),
      sampleTypes: uniq(pSamples.map((s) => s.sample_type)),
      countries: uniq(pSamples.flatMap((s) => s.country_iso)),
      hasMatrix: matrixIds.has(p.id),
      verified: c?.verified ?? 0,
      attention: c?.attention ?? 0,
      interpreted: c?.interpreted ?? 0,
      theories: pTheories.map((t) => {
        const name = canonicalizeTheory(t.theory_name_original, t.theory_id ? theoryById.get(t.theory_id) : null);
        return { name, role: t.application_role, family: theoryFamilyOf(name) };
      }),
      analysisMethods: uniq(pStudies.flatMap((s) => s.analysis_method ?? [])),
      timeDesigns: uniq(pStudies.map((s) => s.time_design)),
      cmbStatus: hasStrictCmb ? "strict" : hasAnyCmb ? "harman_only" : "none",
      minN: ns.length ? Math.min(...ns) : null,
      maxN: ns.length ? Math.max(...ns) : null,
      marketTypes: uniq(pSamples.map((s) => s.market_type)),
      gapType: p.gap_type ?? null,
      domains: uniq(constructIds.map((cid) => constructById.get(cid)?.domain)),
      constructs: uniq([
        ...pMeas.map((m) => m.construct_label_original),
        ...constructIds.map((cid) => constructById.get(cid)?.canonical_name),
      ]),
      outcomes: uniq(pPaths.map((r) => r.status)),
    };
  });
}

/** Measurement scales across the corpus for the Scale Finder view (step 3c.1 / 3c.3). */
export async function listScaleRows(): Promise<ScaleRow[]> {
  const [rows, constructs] = await Promise.all([
    restAll<{
      id: string;
      paper_id: string;
      study_id: string;
      natural_key: string;
      construct_label_original: string;
      canonical_construct_id: string | null;
      definition: string | null;
      scale_source: string | null;
      adapted: boolean | null;
      n_items: number | null;
      items: string[];
      scale_type: string | null;
      construct_order: string | null;
      alpha: number | null;
      cr: number | null;
      ave: number | null;
      htmt_max: number | null;
      badge: string;
      reliability_evidence: { printed_page: string | null; pdf_page_index: number } | null;
      definition_evidence: { printed_page: string | null; pdf_page_index: number } | null;
    }>(
      "measurements?select=id,paper_id,study_id,natural_key,construct_label_original,canonical_construct_id,definition,scale_source,adapted,n_items,items,scale_type,construct_order,alpha,cr,ave,htmt_max,badge,reliability_evidence:evidence!measurements_reliability_evidence_id_fkey(printed_page,pdf_page_index),definition_evidence:evidence!measurements_definition_evidence_id_fkey(printed_page,pdf_page_index)&order=paper_id,natural_key",
    ),
    restAll<{ id: string; canonical_name: string; domain: string }>("constructs?select=id,canonical_name,domain&order=id"),
  ]);
  const byId = new Map(constructs.map((c) => [c.id, c]));
  return rows.map((r) => {
    const c = r.canonical_construct_id ? byId.get(r.canonical_construct_id) : undefined;
    const ev = r.reliability_evidence ?? r.definition_evidence;
    return {
      id: r.id,
      paperId: r.paper_id,
      studyId: r.study_id,
      naturalKey: r.natural_key,
      constructOriginal: r.construct_label_original,
      canonicalConstructId: r.canonical_construct_id,
      canonicalName: c?.canonical_name ?? null,
      domain: c?.domain ?? null,
      definition: r.definition,
      scaleSource: r.scale_source,
      adapted: r.adapted,
      nItems: r.n_items,
      items: r.items ?? [],
      scaleType: r.scale_type,
      order: r.construct_order,
      alpha: r.alpha,
      cr: r.cr,
      ave: r.ave,
      htmtMax: r.htmt_max,
      badge: r.badge,
      printedPage: ev?.printed_page ?? null,
      pdfPageIndex: ev?.pdf_page_index ?? null,
    };
  });
}

// --- Relationship Search (step 3a.1) ---------------------------------------------------------------

/**
 * A paged query must say its order, ending on a unique column (id, or paper_id + natural_key): without one, Postgres may hand
 * the pages back in different orders and rows are lost or repeated at the 1000-row boundaries.
 */
export function hasOrder(pathAndQuery: string): boolean {
  return /[?&]order=[^&]+/.test(pathAndQuery);
}

/** All rows of a query, page by page: the REST API returns at most 1000 rows per request. */
function restAll<T>(pathAndQuery: string): Promise<T[]> {
  if (!hasOrder(pathAndQuery)) throw new Error(`Paged query without an order: ${pathAndQuery.split("?")[0]}`);
  return memoised(`all:${pathAndQuery}`, () => fetchAll<T>(pathAndQuery));
}

async function fetchAll<T>(pathAndQuery: string): Promise<T[]> {
  const { url, key } = config();
  const all: T[] = [];
  const size = 1000;
  for (let from = 0; ; from += size) {
    const res = await fetch(`${url}/rest/v1/${pathAndQuery}`, {
      headers: { apikey: key, Authorization: `Bearer ${key}`, "Range-Unit": "items", Range: `${from}-${from + size - 1}` },
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`Supabase ${res.status}: ${await res.text()}`);
    const rows = (await res.json()) as T[];
    all.push(...rows);
    if (rows.length < size) return all;
  }
}

const PAPER_INFO_COLUMNS = "title,authors,year,journal,citekey,apa_citation,doi";

/** A test with its study and evidence page, without its paper (see attachPapers). */
const PATH_BASE_COLUMNS =
  "id,paper_id,study_id,natural_key,hypothesis_code,iv_label_original,dv_label_original,iv_construct_id,dv_construct_id," +
  "mediator_labels,moderator_labels,mediator_ids,moderator_ids,model_covariates,effect_type,estimate_type,estimate,se,ci_low,ci_high,p_value,p_reported_as,status,observed_sign,significant,badge," +
  "studies(study_label,research_design,samples(n,sample_type,country_iso)),evidence(printed_page,pdf_page_index,table_or_figure)";

/** The same with the paper embedded: for the tests of one paper, where the repetition costs nothing. */
const PATH_COLUMNS = `${PATH_BASE_COLUMNS},papers(${PAPER_INFO_COLUMNS})`;

/**
 * Gives every test of a list over all papers its paper, from one read of the papers table. Embedding the paper in each row
 * repeated its authors and title on every test: a third of the 1.4 MB that the 987 tests weighed (step E, 19/11/2026).
 */
async function attachPapers<T extends { paper_id: string }>(rows: T[]): Promise<(T & { papers: PaperInfo | null })[]> {
  const papers = await restAll<PaperInfo & { id: string }>(`papers?select=id,${PAPER_INFO_COLUMNS}&order=id`);
  const byId = new Map(papers.map(({ id, ...info }) => [id, info]));
  return rows.map((r) => ({ ...r, papers: byId.get(r.paper_id) ?? null }));
}

/** Every test (path) visitors may see, with its study, paper and evidence page. */
export async function listPathRows(): Promise<PathRow[]> {
  return attachPapers(await restAll<Omit<PathRow, "papers">>(`path_results?select=${PATH_BASE_COLUMNS}&order=paper_id,natural_key`));
}

/** What the summary matrix (step 3b.2 + M.1) shows beside each paper: theories, study rigor/samples, tests, scales, summaries and statements. */
export async function listMatrixData(): Promise<{
  theories: TheoryRow[];
  samples: SampleRow[];
  paths: MatrixPath[];
  measurements: MatrixMeasurementInput[];
  summaries: MatrixSummaryInput[];
  statementFields: MatrixStatementFieldInput[];
}> {
  const [theories, samples, paths, measurements, constructs, summaries, statementFields] = await Promise.all([
    restAll<TheoryRow>("paper_theories?select=paper_id,theory_name_original,application_role,theories(canonical_name)&order=id"),
    restAll<SampleRow>(
      "samples?select=paper_id,study_id,n,country_iso,sample_type,market_type,industry_code,studies(study_label,position,research_design,time_design,analysis_method,software,cmb_statistical,cmb_weak_only)&order=id",
    ),
    restAll<Omit<MatrixPath, "papers">>(`path_results?select=${PATH_BASE_COLUMNS},r2_dv&order=paper_id,natural_key`).then(attachPapers),
    restAll<Omit<MatrixMeasurementInput, "canonical_name"> & { canonical_construct_id: string | null }>(
      "measurements?select=paper_id,construct_label_original,canonical_construct_id,scale_source,n_items,alpha,cr,ave&order=paper_id,natural_key",
    ),
    restAll<{ id: string; canonical_name: string }>("constructs?select=id,canonical_name&order=id"),
    restAll<MatrixSummaryInput>("paper_summaries?select=paper_id,research_question,question_page_index,question_match,findings&order=paper_id").catch(() => []),
    restAll<MatrixStatementFieldInput>(
      "extracted_fields?select=paper_id,natural_key,value&or=(natural_key.like.theoretical_contribution:*,natural_key.like.practical_implication:*,natural_key.like.limitation:*,natural_key.like.future_direction:*)&order=paper_id,natural_key",
    ).catch(() => []),
  ]);
  const constructById = new Map(constructs.map((c) => [c.id, c.canonical_name]));
  return {
    theories,
    samples,
    paths: paths as MatrixPath[],
    measurements: measurements.map((m) => ({
      paper_id: m.paper_id,
      construct_label_original: m.construct_label_original,
      canonical_name: m.canonical_construct_id ? (constructById.get(m.canonical_construct_id) ?? null) : null,
      scale_source: m.scale_source,
      n_items: m.n_items,
      alpha: m.alpha,
      cr: m.cr,
      ave: m.ave,
    })),
    summaries,
    statementFields,
  };
}

/** The summary sheet of one paper (what it contributes, each study, each hypothesis, limits), from the tests and samples the visitor may see. */
export async function getPaperSheet(paperId: string, fields: ExtractedField[], moderatorWord: string): Promise<Sheet | null> {
  if (!/^[0-9a-f-]{36}$/i.test(paperId)) return null;
  const [theories, samples, studyDetailsRaw, measurementsRaw, matricesRaw, paths, summaries, papers] = await Promise.all([
    restAll<TheoryRow>(`paper_theories?select=paper_id,theory_name_original,application_role&paper_id=eq.${paperId}&order=id`),
    restAll<
      SampleRow & {
        market_type?: string | null;
        data_collection_period?: string | null;
        unit_of_analysis?: string | null;
      }
    >(
      `samples?select=paper_id,study_id,n,country_iso,sample_type,market_type,data_collection_period,unit_of_analysis,studies(study_label,position,research_design)&paper_id=eq.${paperId}&order=id`,
    ),
    restAll<{
      id: string;
      natural_key: string;
      time_design: string | null;
      analysis_method: string[];
      software: string | null;
      cmb_procedural: string[];
      cmb_statistical: string[];
      cmb_weak_only: boolean | null;
      endogeneity_method: string[];
      experimental_design: string | null;
      manipulation_check: string | null;
      attention_check: boolean | null;
      preregistered: boolean | null;
      open_data: boolean | null;
      method_evidence: { pdf_page_index: number; printed_page: string | null } | null;
    }>(
      `studies?select=id,natural_key,time_design,analysis_method,software,cmb_procedural,cmb_statistical,cmb_weak_only,endogeneity_method,experimental_design,manipulation_check,attention_check,preregistered,open_data,method_evidence:evidence!studies_method_evidence_id_fkey(pdf_page_index,printed_page)&paper_id=eq.${paperId}&order=position,id`,
    ),
    restAll<{
      id: string;
      study_id: string;
      natural_key: string;
      construct_label_original: string;
      canonical_construct_id: string | null;
      definition: string | null;
      scale_source: string | null;
      adapted: boolean | null;
      n_items: number | null;
      items: string[];
      scale_type: string | null;
      construct_order: string | null;
      alpha: number | null;
      cr: number | null;
      ave: number | null;
      htmt_max: number | null;
      badge: string;
      constructs: { canonical_name: string } | null;
      reliability_evidence: { printed_page: string | null; pdf_page_index: number } | null;
      definition_evidence: { printed_page: string | null; pdf_page_index: number } | null;
    }>(
      `measurements?select=id,study_id,natural_key,construct_label_original,canonical_construct_id,definition,scale_source,adapted,n_items,items,scale_type,construct_order,alpha,cr,ave,htmt_max,badge,constructs(canonical_name),reliability_evidence:evidence!measurements_reliability_evidence_id_fkey(printed_page,pdf_page_index),definition_evidence:evidence!measurements_definition_evidence_id_fkey(printed_page,pdf_page_index)&paper_id=eq.${paperId}&order=natural_key,id`,
    ),
    restAll<{
      id: string;
      study_id: string;
      natural_key: string;
      source_table: string;
      n: number | null;
      diagonal_type: string;
      correlation_type: string;
      variables: { name: string }[];
      evidence: { printed_page: string | null; pdf_page_index: number } | null;
    }>(
      `correlation_matrices?select=id,study_id,natural_key,source_table,n,diagonal_type,correlation_type,variables,evidence(printed_page,pdf_page_index)&paper_id=eq.${paperId}&order=natural_key,id`,
    ),
    restAll<MatrixPath>(`path_results?select=${PATH_COLUMNS},r2_dv&paper_id=eq.${paperId}&order=natural_key`),
    rest<SummaryRow[]>(`paper_summaries?select=research_question,question_quote,question_page_index,question_match,findings&paper_id=eq.${paperId}`),
    rest<{ abstract: string | null; abstract_source: string | null }[]>(`papers?select=abstract,abstract_source&id=eq.${paperId}`),
  ]);

  const sampleByStudy = new Map(samples.map((s) => [s.study_id, s]));
  const studyDetails: StudyDetailInput[] = studyDetailsRaw.map((st) => {
    const smp = sampleByStudy.get(st.id);
    return {
      study_id: st.id,
      natural_key: st.natural_key,
      time_design: st.time_design,
      analysis_method: st.analysis_method ?? [],
      software: st.software,
      cmb_procedural: st.cmb_procedural ?? [],
      cmb_statistical: st.cmb_statistical ?? [],
      cmb_weak_only: st.cmb_weak_only,
      endogeneity_method: st.endogeneity_method ?? [],
      experimental_design: st.experimental_design,
      manipulation_check: st.manipulation_check,
      attention_check: st.attention_check,
      preregistered: st.preregistered,
      open_data: st.open_data,
      market_type: smp?.market_type ?? null,
      data_collection_period: smp?.data_collection_period ?? null,
      unit_of_analysis: smp?.unit_of_analysis ?? null,
      evidence_page: st.method_evidence?.pdf_page_index ?? null,
      printed_page: st.method_evidence?.printed_page ?? null,
    };
  });

  const measures: MeasureInput[] = measurementsRaw.map((m) => {
    const ev = m.reliability_evidence ?? m.definition_evidence;
    return {
      id: m.id,
      study_id: m.study_id,
      natural_key: m.natural_key,
      construct_label_original: m.construct_label_original,
      canonical_construct_id: m.canonical_construct_id,
      canonical_name: m.constructs?.canonical_name ?? null,
      definition: m.definition,
      scale_source: m.scale_source,
      adapted: m.adapted,
      n_items: m.n_items,
      items: m.items ?? [],
      scale_type: m.scale_type,
      construct_order: m.construct_order,
      alpha: m.alpha,
      cr: m.cr,
      ave: m.ave,
      htmt_max: m.htmt_max,
      badge: m.badge,
      printed_page: ev?.printed_page ?? null,
      pdf_page_index: ev?.pdf_page_index ?? null,
    };
  });

  let matrices: MatrixInput[] = [];
  if (matricesRaw.length > 0) {
    const idsFilter = `(${matricesRaw.map((m) => m.id).join(",")})`;
    const [cells, descriptives] = await Promise.all([
      rest<{ matrix_id: string; i: number; j: number; r: number }[]>(`matrix_cells?select=matrix_id,i,j,r&matrix_id=in.${idsFilter}&order=i,j`),
      rest<{ matrix_id: string; variable_index: number; mean: number | null; sd: number | null; alpha: number | null; cr: number | null; ave: number | null }[]>(
        `matrix_descriptives?select=matrix_id,variable_index,mean,sd,alpha,cr,ave&matrix_id=in.${idsFilter}&order=variable_index`,
      ),
    ]);
    matrices = matricesRaw.map((mx) => ({
      id: mx.id,
      study_id: mx.study_id,
      natural_key: mx.natural_key,
      source_table: mx.source_table,
      n: mx.n,
      diagonal_type: mx.diagonal_type,
      correlation_type: mx.correlation_type,
      variables: mx.variables ?? [],
      descriptives: descriptives.filter((d) => d.matrix_id === mx.id),
      cells: cells.filter((c) => c.matrix_id === mx.id),
      printed_page: mx.evidence?.printed_page ?? null,
      pdf_page_index: mx.evidence?.pdf_page_index ?? null,
    }));
  }

  return buildSheet(paths, samples, theories, fields, moderatorWord, {
    summary: summaries[0] ?? null,
    abstract: papers[0]?.abstract ? { text: papers[0].abstract, source: papers[0].abstract_source ?? "Crossref" } : null,
    studyDetails,
    measures,
    matrices,
  });
}

/** The tests of one paper, by study, for the matrix row that was opened (step 4.1: the page no longer carries every test of every paper). */
export async function listPaperLines(paperId: string, moderatorWord?: string): Promise<{ studyId: string; label: string; lines: PathLine[] }[] | null> {
  if (!/^[0-9a-f-]{36}$/i.test(paperId)) return null;
  const [samples, paths] = await Promise.all([
    restAll<SampleRow>(`samples?select=paper_id,study_id,n,country_iso,sample_type,studies(study_label,position,research_design)&paper_id=eq.${paperId}&order=id`),
    restAll<MatrixPath>(`path_results?select=${PATH_COLUMNS},r2_dv&paper_id=eq.${paperId}&order=natural_key`),
  ]);
  const row = buildMatrix([paperId], [], samples, paths, moderatorWord).get(paperId);
  return (row?.studies ?? []).filter((s) => s.lines.length > 0).map((s) => ({ studyId: s.studyId, label: s.label, lines: s.lines }));
}

/** What the About page says the repository holds right now, as a visitor sees it (hidden fields are not counted). */
export interface Overview {
  papers: number;
  fields: number;
  verified: number;
  attention: number;
  interpreted: number;
}

export async function getOverview(): Promise<Overview> {
  const [papers, counts] = await Promise.all([listPapers(), listBadgeCounts()]);
  const all = [...counts.values()];
  const sum = (pick: (c: BadgeCounts) => number) => all.reduce((n, c) => n + pick(c), 0);
  const verified = sum((c) => c.verified);
  const attention = sum((c) => c.attention);
  const interpreted = sum((c) => c.interpreted);
  return { papers: papers.length, fields: verified + attention + interpreted, verified, attention, interpreted };
}

/** The captions of the tables ("Table 7. Results: ... parsimonious scale"), by paper and table label; found by machine in the PDF (pnpm worker captions). */
export async function listTableCaptions(): Promise<Map<string, string>> {
  try {
    const rows = await restAll<{ paper_id: string; table_label: string; caption: string | null }>("paper_tables?select=paper_id,table_label,caption&caption=not.is.null&order=id");
    return new Map(rows.map((r) => [`${r.paper_id}|${r.table_label}`, r.caption!]));
  } catch {
    return new Map(); // the column may not be there yet; the page then shows the table label alone
  }
}

/** The latest numbered release of the data, or null when none was cut (or the table is not there yet). */
export async function getLatestRelease(): Promise<DataRelease | null> {
  try {
    const rows = await rest<DataRelease[]>("data_releases?select=id,released_at,papers,tests,canonical_version,note&order=released_at.desc&limit=1");
    return rows[0] ?? null;
  } catch {
    return null;
  }
}

/** The canonical concepts with their definitions, domains, hierarchy and other names. */
export async function listConceptDetails(): Promise<ConceptDetail[]> {
  const rows = await restAll<{
    id: string;
    canonical_name: string;
    canonical_definition: string;
    definition_source: string;
    domain: string;
    parent_construct_id: string | null;
    construct_aliases: { alias: string }[];
  }>("constructs?select=id,canonical_name,canonical_definition,definition_source,domain,parent_construct_id,construct_aliases(alias)&order=id");
  return rows.map((r) => ({
    id: r.id,
    canonical_name: r.canonical_name,
    definition: r.canonical_definition,
    source: r.definition_source,
    domain: r.domain,
    parent_construct_id: r.parent_construct_id,
    aliases: r.construct_aliases.map((a) => a.alias),
  }));
}

/** Correlation matrices with cells and descriptives for Construct Dossier lookups. */
export async function listConceptCorrelations(): Promise<DossierCorrelationInput[]> {
  const matrices = await restAll<{
    id: string;
    paper_id: string;
    study_id: string;
    source_table: string;
    n: number | null;
    variables: { name: string; construct_id?: string | null }[];
    evidence: { printed_page: string | null; pdf_page_index: number } | null;
  }>("correlation_matrices?select=id,paper_id,study_id,source_table,n,variables,evidence(printed_page,pdf_page_index)&order=paper_id,natural_key");
  if (matrices.length === 0) return [];
  const [cells, descriptives] = await Promise.all([
    restAll<{ matrix_id: string; i: number; j: number; r: number }>("matrix_cells?select=matrix_id,i,j,r&order=matrix_id,i,j"),
    restAll<{ matrix_id: string; variable_index: number; mean: number | null; sd: number | null; alpha: number | null; cr: number | null; ave: number | null }>(
      "matrix_descriptives?select=matrix_id,variable_index,mean,sd,alpha,cr,ave&order=matrix_id,variable_index",
    ),
  ]);
  const cellsBy = new Map<string, { i: number; j: number; r: number }[]>();
  for (const c of cells) cellsBy.set(c.matrix_id, [...(cellsBy.get(c.matrix_id) ?? []), c]);
  const descBy = new Map<string, typeof descriptives>();
  for (const d of descriptives) descBy.set(d.matrix_id, [...(descBy.get(d.matrix_id) ?? []), d]);
  return matrices.map((m) => ({
    id: m.id,
    paper_id: m.paper_id,
    study_id: m.study_id,
    source_table: m.source_table,
    n: m.n,
    variables: m.variables ?? [],
    descriptives: descBy.get(m.id) ?? [],
    cells: cellsBy.get(m.id) ?? [],
    printed_page: m.evidence?.printed_page ?? null,
    pdf_page_index: m.evidence?.pdf_page_index ?? null,
  }));
}

/** Experimental condition cells across the corpus for Construct Dossier lookups. */
export async function listConceptConditionCells(): Promise<(ConceptConditionRow & { dvConstructId: string | null })[]> {
  const rows = await restAll<{
    id: string;
    paper_id: string;
    study_id: string;
    natural_key: string;
    condition_label: string;
    dv_label_original: string;
    dv_construct_id: string | null;
    mean: number | null;
    sd: number | null;
    se: number | null;
    n: number | null;
    test_stat_type: string | null;
    test_stat_value: number | null;
    p_value: number | null;
    p_reported_as: string | null;
    effect_size_reported: number | null;
    effect_size_type: string | null;
    badge: string;
    evidence: { printed_page: string | null; pdf_page_index: number } | null;
  }>(
    "condition_cells?select=id,paper_id,study_id,natural_key,condition_label,dv_label_original,dv_construct_id,mean,sd,se,n,test_stat_type,test_stat_value,p_value,p_reported_as,effect_size_reported,effect_size_type,badge,evidence(printed_page,pdf_page_index)&order=paper_id,natural_key",
  );
  return rows.map((r) => ({
    id: r.id,
    paperId: r.paper_id,
    studyId: r.study_id,
    naturalKey: r.natural_key,
    conditionLabel: r.condition_label,
    dvLabelOriginal: r.dv_label_original,
    dvConstructId: r.dv_construct_id,
    mean: r.mean,
    sd: r.sd,
    se: r.se,
    n: r.n,
    testStatType: r.test_stat_type,
    testStatValue: r.test_stat_value,
    pValue: r.p_value,
    pReportedAs: r.p_reported_as,
    effectSizeReported: r.effect_size_reported,
    effectSizeType: r.effect_size_type,
    badge: r.badge,
    printedPage: r.evidence?.printed_page ?? null,
    pdfPageIndex: r.evidence?.pdf_page_index ?? null,
  }));
}

/** Loads and assembles the full Construct Dossier and paper citation map for `/concepts/[id]` and its exports. */
export async function loadConceptDossier(
  conceptId: string,
  opts?: { includeChildren?: boolean; includeWarn?: boolean },
): Promise<{ dossier: ConceptDossier; paperCitations: Map<string, string> } | null> {
  const [concepts, paths, scales, items, correlations, conditionCells] = await Promise.all([
    listConceptDetails(),
    listPathRows(),
    listScaleRows(),
    listDiscoveryItems(),
    listConceptCorrelations(),
    listConceptConditionCells(),
  ]);
  const theories = items.flatMap((p) => p.theories.map((th) => ({ paper_id: p.id, theory_name: th.name, application_role: th.role })));
  const dossier = buildConceptDossier({
    conceptId,
    concepts,
    paths,
    scales,
    theories,
    correlations,
    conditionCells,
    includeChildren: opts?.includeChildren,
    includeWarn: opts?.includeWarn,
  });
  if (!dossier) return null;
  const paperCitations = new Map<string, string>();
  for (const p of items) {
    const names = (p.authors ?? []).map((a) => a.family ?? a.given ?? "").filter(Boolean);
    const who = names.length === 0 ? null : names.length === 1 ? names[0]! : names.length === 2 ? `${names[0]} & ${names[1]}` : `${names[0]} et al.`;
    const cit = who ? (p.year ? `${who} (${p.year})` : who) : (p.title ?? p.id);
    paperCitations.set(p.id, cit);
  }
  return { dossier, paperCitations };
}

/** The canonical concepts with their other names. */
export async function listConcepts(): Promise<Concept[]> {
  const rows = await restAll<{ id: string; canonical_name: string; construct_aliases: { alias: string }[] }>(
    "constructs?select=id,canonical_name,construct_aliases(alias)&order=id",
  );
  return rows.map((r) => ({ id: r.id, canonical_name: r.canonical_name, aliases: r.construct_aliases.map((a) => a.alias) }));
}

/** Loads all datasets needed by the Evidence Map & Nomological Gap Studio (step E.1). */
export async function listMapStudioData(): Promise<{
  concepts: ConceptDetail[];
  paths: PathRow[];
  correlations: StudioCorrelationInput[];
  conditionCells: (ConceptConditionRow & { dvConstructId: string | null })[];
  paperGaps: PaperGapRecord[];
}> {
  const [concepts, paths, matrices, conditionCells, papers, statementFields] = await Promise.all([
    listConceptDetails(),
    listPathRows(),
    restAll<{
      id: string;
      paper_id: string;
      study_id: string;
      source_table: string;
      correlation_type: string;
      n: number | null;
      variables: { name: string; construct_id?: string | null }[];
      studies: { study_label: string } | null;
      evidence: { printed_page: string | null; pdf_page_index: number } | null;
    }>("correlation_matrices?select=id,paper_id,study_id,source_table,correlation_type,n,variables,studies(study_label),evidence(printed_page,pdf_page_index)&order=paper_id,natural_key"),
    listConceptConditionCells(),
    listPapers(),
    restAll<{ paper_id: string; natural_key: string; value: unknown }>(
      "extracted_fields?select=paper_id,natural_key,value&or=(natural_key.like.future_direction:*,natural_key.like.limitation:*)&order=paper_id,natural_key",
    ).catch(() => []),
  ]);

  const cellsByMatrix = new Map<string, { i: number; j: number; r: number }[]>();
  if (matrices.length > 0) {
    const cells = await restAll<{ matrix_id: string; i: number; j: number; r: number }>(
      "matrix_cells?select=matrix_id,i,j,r&order=matrix_id,i,j",
    );
    for (const c of cells) {
      cellsByMatrix.set(c.matrix_id, [...(cellsByMatrix.get(c.matrix_id) ?? []), { i: c.i, j: c.j, r: c.r }]);
    }
  }

  const paperInfoById = new Map(
    papers.map((p) => {
      const names = (p.authors ?? []).map((a) => (a.family ?? a.given ?? "").trim()).filter(Boolean);
      const who = names.length === 0 ? null : names.length === 1 ? names[0]! : names.length === 2 ? `${names[0]} & ${names[1]}` : `${names[0]} et al.`;
      const citation = who ? (p.year ? `${who} (${p.year})` : who) : paperLabel(p);
      return [p.id, { citation, year: p.year, gapType: p.gap_type ?? null, problematizationHint: p.problematization_hint ?? null }];
    }),
  );

  const correlations: StudioCorrelationInput[] = matrices.map((m) => ({
    id: m.id,
    paper_id: m.paper_id,
    study_id: m.study_id,
    source_table: m.source_table,
    correlation_type: m.correlation_type,
    n: m.n,
    variables: m.variables ?? [],
    cells: cellsByMatrix.get(m.id) ?? [],
    printed_page: m.evidence?.printed_page ?? null,
    pdf_page_index: m.evidence?.pdf_page_index ?? null,
    paperLabel: paperInfoById.get(m.paper_id)?.citation ?? m.paper_id,
    studyLabel: m.studies?.study_label ?? "Study 1",
  }));

  const futureByPaper = new Map<string, string[]>();
  const limByPaper = new Map<string, string[]>();
  for (const sf of statementFields) {
    const text =
      typeof sf.value === "string"
        ? sf.value
        : sf.value && typeof sf.value === "object" && "statement" in sf.value && typeof (sf.value as { statement?: unknown }).statement === "string"
          ? (sf.value as { statement: string }).statement
          : null;
    if (!text) continue;
    if (sf.natural_key.startsWith("future_direction:")) {
      futureByPaper.set(sf.paper_id, [...(futureByPaper.get(sf.paper_id) ?? []), text]);
    } else if (sf.natural_key.startsWith("limitation:")) {
      limByPaper.set(sf.paper_id, [...(limByPaper.get(sf.paper_id) ?? []), text]);
    }
  }

  const constructsByPaper = new Map<string, Set<string>>();
  for (const r of paths) {
    const set = constructsByPaper.get(r.paper_id) ?? new Set<string>();
    if (r.iv_construct_id) set.add(r.iv_construct_id);
    if (r.dv_construct_id) set.add(r.dv_construct_id);
    constructsByPaper.set(r.paper_id, set);
  }

  const paperGaps: PaperGapRecord[] = papers.map((p) => {
    const info = paperInfoById.get(p.id)!;
    return {
      paperId: p.id,
      citation: info.citation,
      year: info.year,
      gapType: info.gapType,
      problematizationHint: info.problematizationHint,
      futureDirections: futureByPaper.get(p.id) ?? [],
      limitations: limByPaper.get(p.id) ?? [],
      constructIds: [...(constructsByPaper.get(p.id) ?? [])],
    };
  });

  return { concepts, paths, correlations, conditionCells, paperGaps };
}

export { buildEvidenceStudio };
