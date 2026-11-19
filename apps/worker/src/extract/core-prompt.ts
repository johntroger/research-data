/**
 * Prompt of the core extraction v2 (docs/extraction-v2.md, PILOT). The evidence, no-guessing, number and study rules are the same as
 * the full extraction (FULL_INSTRUCTIONS rules 1–13); the list rule is replaced by the core rules. Bump CORE_PROMPT_VERSION on any change.
 */
import { CODEBOOK_VERSION } from "@research-data/schema";
import { FULL_INSTRUCTIONS } from "./full-prompt.js";

export const CORE_PROMPT_VERSION = "core-2.0-pilot";

/** Rules 1–13 of the full extraction, without its list rule (14), which the core rules replace. */
const SHARED_RULES = FULL_INSTRUCTIONS.slice(0, FULL_INSTRUCTIONS.indexOf("\n\nDISCUSSION LISTS")).replace(/Codebook [\d.]+\./, `Codebook ${CODEBOOK_VERSION}.`);

export const CORE_INSTRUCTIONS = `${SHARED_RULES}

CORE PROFILE (what to extract and what to leave out)
14. Keep lists short: at most 3 theoretical contributions, 2 practical implications, 3 limitations, 3 future directions and 5 key
    findings. Choose what the authors state most explicitly.
15. one_line_summary, research_question and key_findings are written in your own words (one English sentence each), but each one
    carries as evidence the passage of the paper it rests on, copied word for word. key_findings always include every hypothesis
    that was not supported.
16. List only theories the paper uses to frame, derive, test or extend its model. Leave out theories that are only mentioned.
17. Paths: every tested relationship of the study, hypothesised or not, but NOT control variables. When the paper does not report an
    optional key (se, ci_low, ci_high, ci_method, t_or_z, r2_dv, indirect_effect, boot_ci, test_stat, effect_size,
    mediator_labels, moderator_labels), leave the key out instead of writing null.
18. When a hypothesis is tested with F, t, z or chi-square (typical in experiments), give test_stat {type, value, df} for that path,
    and effect_size when printed, also when the paper prints no coefficient.
19. condition_cells: only the cells of dependent variables that have a hypothesis.
20. Conceptual, qualitative, review and meta-analysis papers: write only paper.json, with studies [] and no study files.`;
