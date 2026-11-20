/**
 * Core extraction v2 (docs/extraction-v2.md, PILOT): what a researcher needs to grasp a paper, plus the minimum the relationship
 * search, the matrix and the evidence map need. Two answer files: `paper.json` (CorePaper) and one `study_<i>.json` (CoreStudy) per study.
 * Fields that are often empty are optional (an agent leaves them out instead of writing null); fields a machine can derive
 * (significant, observed sign, exact p) are not asked for. The worker turns a core answer into the full shape (manual/core.ts), so the
 * machine checks run unchanged.
 */
import { z } from "zod";
import { APPLICATION_ROLES, EFFECT_SIZE_TYPES, GAP_TYPES, ORIGINALITY, PAPER_TYPES, UTILITY } from "./enums.js";
import { Evidence, QuotedStatement } from "./evidence.js";
import { StudyOutline, TableOutline } from "./paper.js";
import { BiasControl, ConditionCell, CorrelationMatrix, Measurement, PathResult, StudyDesign, StudySample } from "./study.js";

export const CORE_SCHEMA_VERSION = "2.0.0-pilot";

/** A sentence the AI writes in its own words (◇), tied to the passage it rests on. */
export const ReworderStatement = z.object({
  text: z.string().min(1).max(400).describe("Your own words, one sentence, in English."),
  evidence: Evidence.describe("The passage of the paper the sentence rests on (copied word for word)."),
});

/** Roles a theory must play to be listed: a name only mentioned is left out. */
export const CORE_THEORY_ROLES = APPLICATION_ROLES.filter((r) => r !== "mentioned") as Exclude<(typeof APPLICATION_ROLES)[number], "mentioned">[];

export const CoreTheory = z.object({
  theory_name_original: z.string().describe("Theory name exactly as the authors write it."),
  application_role: z.enum(CORE_THEORY_ROLES as [string, ...string[]]).describe("Strongest role: extended > tested > hypothesis_derivation > framing. Do not list theories only mentioned."),
  evidence: Evidence,
});

export const CorePaper = z.object({
  paper_type: z.enum(PAPER_TYPES),
  paper_type_evidence: Evidence,
  one_line_summary: ReworderStatement.nullable().describe('One sentence: what affects what, through what, in which context, with which sample (e.g. "Perceived brand ethicality raises loyalty through trust among 412 Vietnamese Instagram users").'),
  research_question: ReworderStatement.nullable().describe("The research question or aim, in your own words."),
  gap_type: z.enum(GAP_TYPES).nullable(),
  gap_evidence: Evidence.nullable().describe("The passage where the authors state the gap they address."),
  contribution_type: z.object({ originality: z.enum(ORIGINALITY), utility: z.enum(UTILITY) }).describe("Corley & Gioia (2011). 'revelatory' only for a genuinely new construct or mechanism."),
  studies: z.array(StudyOutline).describe("Every study with its own sample. Empty for conceptual, qualitative and review papers."),
  hypothesis_codes: z.array(z.string()).describe('Every hypothesis code stated in the paper, as printed ("H1", "H2a"…), in order of appearance.'),
  tables: z.array(TableOutline).describe("Every table in the paper."),
  theories: z.array(CoreTheory).describe("Theories the paper uses to frame, derive, test or extend its model."),
  key_findings: z.array(ReworderStatement).max(5).describe("At most 5 findings worth knowing, in your own words. Always include every hypothesis that was NOT supported."),
  theoretical_contributions: z.array(QuotedStatement).max(3).describe("At most 3, the ones the authors state most explicitly."),
  practical_implications: z.array(QuotedStatement).max(2),
  limitations: z.array(QuotedStatement).max(3),
  future_directions: z.array(QuotedStatement).max(3),
});

export type CorePaper = z.infer<typeof CorePaper>;

/** A test statistic as printed, for tests reported without a coefficient (experiments: F, t, χ²). */
export const CoreTestStat = z.object({
  type: z.enum(["F", "t", "z", "chi2"]),
  value: z.number(),
  df: z.array(z.number()).describe("Degrees of freedom as printed, e.g. [1, 418]; [] when not printed."),
});

export const CoreEffectSize = z.object({ type: z.enum(EFFECT_SIZE_TYPES), value: z.number() });

const optionalNumber = (description?: string) => (description ? z.number().nullable().optional().describe(description) : z.number().nullable().optional());

export const CorePath = PathResult.pick({
  hypothesis_code: true,
  iv_label_original: true,
  dv_label_original: true,
  effect_type: true,
  estimate_type: true,
  estimate: true,
  status: true,
  evidence: true,
}).extend({
  p_reported_as: PathResult.shape.p_reported_as.optional().describe("p exactly as printed: '< .001', '= .03', 'n.s.', or the star with its threshold; leave out (or null) when the paper prints none."),
  mediator_labels: z.array(z.string()).optional().describe("Mediators, only for effect_type = indirect; leave out otherwise."),
  moderator_labels: z.array(z.string()).optional().describe("Moderators, only for effect_type = interaction; leave out otherwise."),
  se: optionalNumber(),
  ci_low: optionalNumber(),
  ci_high: optionalNumber(),
  ci_method: PathResult.shape.ci_method.optional(),
  t_or_z: optionalNumber("t or z as printed (PLS and SEM print a bootstrap t)."),
  r2_dv: optionalNumber("R² of the dependent variable in this model."),
  indirect_effect: optionalNumber("For effect_type = indirect."),
  boot_ci: PathResult.shape.boot_ci.optional(),
  test_stat: CoreTestStat.nullable().optional().describe("The test of this hypothesis when it is an F, t, z or χ² (typical in experiments)."),
  effect_size: CoreEffectSize.nullable().optional().describe("η², partial η², ω² or d as printed for this test."),
});

export type CorePath = z.infer<typeof CorePath>;

export const CoreStudy = z.object({
  study_label: z.string(),
  design: StudyDesign.pick({ time_design: true, experimental_design: true, analysis_method: true, software: true, evidence: true }),
  sample: StudySample.pick({ n: true, n_evidence: true, unit_of_analysis: true, sample_type: true, country_iso: true, industry_code: true, market_type: true, evidence: true }).extend({
    platform: z.string().nullable().describe('Social media platform or channel studied, as printed ("Instagram", "TikTok", "brand websites"); null when none.'),
  }),
  cmb: BiasControl.pick({ cmb_procedural: true, cmb_statistical: true, evidence: true }).describe("Common method bias control."),
  measurements: z.array(Measurement.omit({ items: true, HTMT_max: true })).describe("Every construct of the research model."),
  paths: z.array(CorePath).describe("Every tested relationship of the study, hypothesised or not. Leave out control variables."),
  correlation_matrices: z.array(CorrelationMatrix),
  condition_cells: z.array(ConditionCell).describe("Experimental cells (M, SD, n) only for the dependent variables that have a hypothesis."),
});

export type CoreStudy = z.infer<typeof CoreStudy>;

export const CORE_SCHEMAS = { paper: CorePaper, study: CoreStudy } as const;
export type CoreSchemaName = keyof typeof CORE_SCHEMAS;
