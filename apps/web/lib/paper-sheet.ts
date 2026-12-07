/**
 * The summary sheet at the top of a paper page: what the paper contributes, how each study was run, how every hypothesis came out, and
 * what the authors say about limits and next steps. It answers "what does this paper say and can I trust it" in one screen; the fields,
 * the checks and the PDF stay below for whoever wants to verify a number. Pure, no I/O.
 */
import { groupRepeats, isVerified, type PathRow } from "./relations";
import { pathLine, type MatrixPath, type SampleRow, type TheoryRow, type StudyInfo, type TheoryChip } from "./matrix";
import { canonicalizeTheory } from "./theory-taxonomy";

export interface SheetStudy extends StudyInfo {
  naturalKey?: string | null;
  timeDesign?: string | null;
  analysisMethods?: string[];
  software?: string | null;
  cmbProcedural?: string[];
  cmbStatistical?: string[];
  cmbWeakOnly?: boolean | null;
  endogeneityMethods?: string[];
  experimentalDesign?: string | null;
  manipulationCheck?: string | null;
  attentionCheck?: boolean | null;
  preregistered?: boolean | null;
  openData?: boolean | null;
  marketType?: string | null;
  dataCollectionPeriod?: string | null;
  unitOfAnalysis?: string | null;
  evidencePage?: number | null;
  printedPage?: string | null;
}

export interface SheetHypothesis {
  id: string;
  code: string | null;
  relation: string;
  statistic: string;
  status: PathRow["status"];
  effectType?: PathRow["effect_type"];
  ivLabel?: string;
  dvLabel?: string;
  verified: boolean;
  naturalKey: string;
  table: string | null;
  printedPage: string | null;
  /** 1-based PDF page if known. */
  pdfPage?: number | null;
  /** Other statements of the same relationship in the paper (another table or model). */
  repeats: number;
}

export interface SheetStudyResults {
  studyId: string;
  label: string;
  rows: SheetHypothesis[];
}

export interface Statements {
  theoretical: string[];
  practical: string[];
  limitations: string[];
  future: string[];
}

export interface StatementWithMeta {
  text: string;
  naturalKey: string;
  pdfPage: number | null;
  printedPage: string | null;
}

export interface StatementDetails {
  theoretical: StatementWithMeta[];
  practical: StatementWithMeta[];
  limitations: StatementWithMeta[];
  future: StatementWithMeta[];
}

export interface ConstructRoleMap {
  ivs: string[];
  mediators: string[];
  moderators: string[];
  dvs: string[];
}

export interface SheetMeasure {
  id: string;
  studyId: string;
  studyLabel: string;
  naturalKey: string;
  constructOriginal: string;
  canonicalConstructId?: string | null;
  canonicalName: string | null;
  definition: string | null;
  scaleSource: string | null;
  adapted: boolean | null;
  nItems: number | null;
  items: string[];
  scaleType: string | null;
  constructOrder: string | null;
  alpha: number | null;
  cr: number | null;
  ave: number | null;
  htmtMax: number | null;
  verified: boolean;
  printedPage: string | null;
  pdfPage: number | null;
}

export interface SheetMatrix {
  id: string;
  studyId: string;
  studyLabel: string;
  naturalKey: string;
  sourceTable: string;
  n: number | null;
  diagonalType: string;
  correlationType: string;
  variables: string[];
  descriptives: { mean: number | null; sd: number | null; alpha: number | null; cr: number | null; ave: number | null }[];
  cells: Record<string, number>;
  printedPage: string | null;
  pdfPage: number | null;
}

export interface StudyDetailInput {
  study_id: string;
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
  market_type: string | null;
  data_collection_period: string | null;
  unit_of_analysis: string | null;
  evidence_page: number | null;
  printed_page: string | null;
}

export interface MeasureInput {
  id: string;
  study_id: string;
  natural_key: string;
  construct_label_original: string;
  canonical_construct_id?: string | null;
  canonical_name: string | null;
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
  printed_page: string | null;
  pdf_page_index: number | null;
}

export interface MatrixInput {
  id: string;
  study_id: string;
  natural_key: string;
  source_table: string;
  n: number | null;
  diagonal_type: string;
  correlation_type: string;
  variables: { name: string }[];
  descriptives: { variable_index: number; mean: number | null; sd: number | null; alpha: number | null; cr: number | null; ave: number | null }[];
  cells: { i: number; j: number; r: number }[];
  printed_page: string | null;
  pdf_page_index: number | null;
}

export interface VitalSigns {
  totalN: number;
  studyCount: number;
  supportedCount: number;
  testedCount: number;
  verifiedFields: number;
  checkableFields: number;
}

/** A row of paper_summaries as the REST API returns it. */
export interface SummaryRow {
  research_question: string | null;
  question_quote: string | null;
  question_page_index: number | null;
  question_match: string | null;
  findings: { text: string; quote: string; pdf_page_index: number; match: string }[] | null;
}

/** An AI statement with the PDF page where its quote was found; only statements whose quote the machine found are kept. */
export interface SummaryStatement {
  text: string;
  /** 1-based PDF page. */
  page: number;
}

export interface Sheet {
  /** The research question and the authors' main conclusions, reworded by AI, each tied to a quote found on a PDF page. */
  question: SummaryStatement | null;
  conclusions: SummaryStatement[];
  /** The publisher's abstract (Crossref), shown folded. */
  abstract: { text: string; source: string } | null;
  studies: SheetStudy[];
  hypotheses: SheetStudyResults[];
  otherPathsByStudy: SheetStudyResults[];
  /** Hypothesis tests in the sheet, and the other paths (controls, no hypothesis, indirect effects) left to the Results tab. */
  hypothesisCount: number;
  otherPaths: number;
  theories: TheoryChip[];
  coreTheories: TheoryChip[];
  mentionedTheories: TheoryChip[];
  roles: ConstructRoleMap;
  measures: SheetMeasure[];
  matrices: SheetMatrix[];
  vitalSigns: VitalSigns;
  contribution: { utility: string | null; originality: string | null } | null;
  gap: string | null;
  statements: Statements;
  statementDetails: StatementDetails;
}

const HYPOTHESIS_STATUS = new Set<PathRow["status"]>(["supported", "not_supported", "partially_supported", "mixed"]);

/** Text copied out of a PDF: ligatures turned into letters (ﬁ → fi) and the "eth- icality" breaks at the end of a line joined again. */
export function cleanQuote(text: string): string {
  return text.normalize("NFKC").replace(/([a-z])- ([a-z])/g, "$1$2").replace(/\s+/g, " ").trim();
}

const ROLE_RANK: Record<string, number> = { tested: 0, extended: 1, hypothesis_derivation: 2, framing: 3, mentioned: 4 };

interface FieldLike {
  natural_key: string;
  field_name: string;
  value: unknown;
  pdf_page_index?: number | null;
  printed_page?: string | null;
  badge?: string;
}

const asText = (v: unknown): string | null => (typeof v === "string" && v.trim() ? cleanQuote(v) : null);

function statementDetailsOf(fields: FieldLike[]): StatementDetails {
  const pick = (prefix: string): StatementWithMeta[] =>
    fields
      .filter((f) => f.natural_key.startsWith(`${prefix}:`))
      .sort((a, b) => Number(a.natural_key.split(":")[1]) - Number(b.natural_key.split(":")[1]))
      .map((f) => {
        const text = asText(f.value);
        if (!text) return null;
        return {
          text,
          naturalKey: f.natural_key,
          pdfPage: f.pdf_page_index != null ? f.pdf_page_index + 1 : null,
          printedPage: f.printed_page ?? null,
        };
      })
      .filter((x): x is StatementWithMeta => x !== null);
  return {
    theoretical: pick("theoretical_contribution"),
    practical: pick("practical_implication"),
    limitations: pick("limitation"),
    future: pick("future_direction"),
  };
}

const FOUND = new Set(["exact", "fuzzy", "neighbour_page"]);

function summaryOf(row: SummaryRow | null): { question: SummaryStatement | null; conclusions: SummaryStatement[] } {
  if (!row) return { question: null, conclusions: [] };
  const question = row.research_question && row.question_match && FOUND.has(row.question_match) && row.question_page_index !== null ? { text: row.research_question, page: row.question_page_index + 1 } : null;
  const conclusions = (row.findings ?? []).filter((f) => FOUND.has(f.match)).map((f) => ({ text: f.text, page: f.pdf_page_index + 1 }));
  return { question, conclusions };
}

export function buildSheet(
  paths: MatrixPath[],
  samples: SampleRow[],
  theories: TheoryRow[],
  fields: FieldLike[],
  moderatorWord = "moderator",
  extra: {
    summary?: SummaryRow | null;
    abstract?: { text: string; source: string } | null;
    studyDetails?: StudyDetailInput[];
    measures?: MeasureInput[];
    matrices?: MatrixInput[];
  } = {},
): Sheet {
  const detailByStudy = new Map((extra.studyDetails ?? []).map((d) => [d.study_id, d]));
  const studies: SheetStudy[] = samples
    .map((s) => {
      const d = detailByStudy.get(s.study_id);
      return {
        studyId: s.study_id,
        label: s.studies?.study_label ?? "Study",
        position: s.studies?.position ?? 0,
        design: s.studies?.research_design ?? null,
        n: s.n,
        countries: s.country_iso,
        sampleType: s.sample_type,
        ...(d
          ? {
              naturalKey: d.natural_key,
              timeDesign: d.time_design,
              analysisMethods: d.analysis_method,
              software: d.software,
              cmbProcedural: d.cmb_procedural,
              cmbStatistical: d.cmb_statistical,
              cmbWeakOnly: d.cmb_weak_only,
              endogeneityMethods: d.endogeneity_method,
              experimentalDesign: d.experimental_design,
              manipulationCheck: d.manipulation_check,
              attentionCheck: d.attention_check,
              preregistered: d.preregistered,
              openData: d.open_data,
              marketType: d.market_type,
              dataCollectionPeriod: d.data_collection_period,
              unitOfAnalysis: d.unit_of_analysis,
              evidencePage: d.evidence_page != null ? d.evidence_page + 1 : null,
              printedPage: d.printed_page,
            }
          : {}),
      };
    })
    .sort((a, b) => a.position - b.position || a.label.localeCompare(b.label));
  const order = new Map(studies.map((s, i) => [s.studyId, i]));
  const studyLabelMap = new Map(studies.map((s) => [s.studyId, s.label]));

  const toHypothesisGroups = (listInput: MatrixPath[]): SheetStudyResults[] => {
    const byStudy = new Map<string, MatrixPath[]>();
    for (const p of listInput) byStudy.set(p.study_id, [...(byStudy.get(p.study_id) ?? []), p]);
    return [...byStudy.entries()]
      .map(([studyId, list]) => ({
        studyId,
        label: list[0]!.studies?.study_label ?? studyLabelMap.get(studyId) ?? "Study",
        rows: groupRepeats(list).map(({ main, repeats }) => {
          const line = pathLine(main, moderatorWord);
          return {
            id: main.id,
            code: main.hypothesis_code,
            relation: line.relation,
            statistic: line.statistic,
            status: main.status,
            effectType: main.effect_type,
            ivLabel: main.iv_label_original,
            dvLabel: main.dv_label_original,
            verified: isVerified(main),
            naturalKey: main.natural_key,
            table: main.evidence?.table_or_figure ?? null,
            printedPage: main.evidence?.printed_page ?? null,
            pdfPage: main.evidence?.pdf_page_index != null ? main.evidence.pdf_page_index + 1 : null,
            repeats: repeats.length,
          };
        }),
      }))
      .sort((a, b) => (order.get(a.studyId) ?? 99) - (order.get(b.studyId) ?? 99) || a.label.localeCompare(b.label));
  };

  const real = paths.filter((p) => p.effect_type !== "control");
  const tested = real.filter((p) => HYPOTHESIS_STATUS.has(p.status));
  const otherPathRows = paths.filter((p) => !HYPOTHESIS_STATUS.has(p.status) || p.effect_type === "control");
  const hypotheses = toHypothesisGroups(tested);
  const otherPathsByStudy = toHypothesisGroups(otherPathRows);

  const uniqOrder = (xs: string[]) => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const raw of xs) {
      const clean = raw.trim();
      if (!clean) continue;
      const k = clean.toLowerCase();
      if (!seen.has(k)) {
        seen.add(k);
        out.push(clean);
      }
    }
    return out;
  };
  const roleSource = tested.length > 0 ? tested : real;
  const roles: ConstructRoleMap = {
    ivs: uniqOrder(roleSource.map((p) => p.iv_label_original)),
    mediators: uniqOrder(roleSource.flatMap((p) => p.mediator_labels ?? [])),
    moderators: uniqOrder(roleSource.flatMap((p) => p.moderator_labels ?? [])),
    dvs: uniqOrder(roleSource.map((p) => p.dv_label_original)),
  };

  const chips = new Map<string, TheoryChip>();
  const coreMap = new Map<string, TheoryChip>();
  const mentionedMap = new Map<string, TheoryChip>();
  for (const th of [...theories].sort((a, b) => (ROLE_RANK[a.application_role] ?? 9) - (ROLE_RANK[b.application_role] ?? 9))) {
    const name = th.theory_name_original.trim();
    if (!name) continue;
    if (!chips.has(name.toLowerCase())) chips.set(name.toLowerCase(), { name, role: th.application_role });
    const canon = canonicalizeTheory(name);
    const target = th.application_role === "mentioned" ? mentionedMap : coreMap;
    if (!target.has(canon.toLowerCase())) target.set(canon.toLowerCase(), { name: canon, role: th.application_role });
  }

  const measures: SheetMeasure[] = (extra.measures ?? [])
    .map((m) => ({
      id: m.id,
      studyId: m.study_id,
      studyLabel: studyLabelMap.get(m.study_id) ?? "Study",
      naturalKey: m.natural_key,
      constructOriginal: m.construct_label_original,
      canonicalConstructId: m.canonical_construct_id ?? null,
      canonicalName: m.canonical_name,
      definition: m.definition ? cleanQuote(m.definition) : null,
      scaleSource: m.scale_source ? cleanQuote(m.scale_source) : null,
      adapted: m.adapted,
      nItems: m.n_items,
      items: (m.items ?? []).map(cleanQuote),
      scaleType: m.scale_type,
      constructOrder: m.construct_order,
      alpha: m.alpha,
      cr: m.cr,
      ave: m.ave,
      htmtMax: m.htmt_max,
      verified: m.badge === "auto_verified" || m.badge === "human_reviewed",
      printedPage: m.printed_page,
      pdfPage: m.pdf_page_index != null ? m.pdf_page_index + 1 : null,
    }))
    .sort((a, b) => (order.get(a.studyId) ?? 99) - (order.get(b.studyId) ?? 99) || a.constructOriginal.localeCompare(b.constructOriginal));

  const matrices: SheetMatrix[] = (extra.matrices ?? [])
    .map((mx) => {
      const cells: Record<string, number> = {};
      for (const c of mx.cells) cells[`${c.i},${c.j}`] = c.r;
      const desc = [...mx.descriptives].sort((a, b) => a.variable_index - b.variable_index);
      return {
        id: mx.id,
        studyId: mx.study_id,
        studyLabel: studyLabelMap.get(mx.study_id) ?? "Study",
        naturalKey: mx.natural_key,
        sourceTable: mx.source_table,
        n: mx.n,
        diagonalType: mx.diagonal_type,
        correlationType: mx.correlation_type,
        variables: mx.variables.map((v) => v.name),
        descriptives: mx.variables.map((_, idx) => {
          const d = desc.find((x) => x.variable_index === idx);
          return { mean: d?.mean ?? null, sd: d?.sd ?? null, alpha: d?.alpha ?? null, cr: d?.cr ?? null, ave: d?.ave ?? null };
        }),
        cells,
        printedPage: mx.printed_page,
        pdfPage: mx.pdf_page_index != null ? mx.pdf_page_index + 1 : null,
      };
    })
    .sort((a, b) => (order.get(a.studyId) ?? 99) - (order.get(b.studyId) ?? 99));

  const testedRows = hypotheses.flatMap((s) => s.rows);
  const checkableFields = fields.filter((f) => f.badge && f.badge !== "ai_interpreted").length;
  const verifiedFields = fields.filter((f) => f.badge === "auto_verified" || f.badge === "human_reviewed").length;
  const vitalSigns: VitalSigns = {
    totalN: studies.reduce((sum, s) => sum + (s.n ?? 0), 0),
    studyCount: studies.length,
    supportedCount: testedRows.filter((r) => r.status === "supported").length,
    testedCount: testedRows.length,
    verifiedFields,
    checkableFields,
  };

  const statementDetails = statementDetailsOf(fields);
  const statements: Statements = {
    theoretical: statementDetails.theoretical.map((s) => s.text),
    practical: statementDetails.practical.map((s) => s.text),
    limitations: statementDetails.limitations.map((s) => s.text),
    future: statementDetails.future.map((s) => s.text),
  };

  const contribution = fields.find((f) => f.field_name === "contribution_type")?.value;
  const c = contribution && typeof contribution === "object" ? (contribution as { utility?: unknown; originality?: unknown }) : null;
  return {
    ...summaryOf(extra.summary ?? null),
    abstract: extra.abstract ?? null,
    studies,
    hypotheses,
    otherPathsByStudy,
    hypothesisCount: testedRows.length,
    otherPaths: real.length - tested.length,
    theories: [...chips.values()],
    coreTheories: [...coreMap.values()],
    mentionedTheories: [...mentionedMap.values()].filter((m) => !coreMap.has(m.name.toLowerCase())),
    roles,
    measures,
    matrices,
    vitalSigns,
    contribution: c ? { utility: typeof c.utility === "string" ? c.utility : null, originality: typeof c.originality === "string" ? c.originality : null } : null,
    gap: asText(fields.find((f) => f.field_name === "gap_type")?.value),
    statements,
    statementDetails,
  };
}
