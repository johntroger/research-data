/**
 * Work packet of the core extraction v2 (docs/extraction-v2.md, PILOT). Same folder layout and safety rules as the full packet
 * (packet.ts), with what the measurements of 19/11/2026 showed was wasted removed:
 *   - ONE text file, paper.txt, instead of one file per page (fewer reads for the agent);
 *   - the visual rows of a page only for pages that look like tables (they repeated every page: about 20,800 tokens a paper);
 *   - minified schemas (pretty-printing doubled their size: 19,000 → about 9,700 tokens), two schemas instead of six;
 *   - two kinds of answer file: out/paper.json and one out/study_<i>.json per study.
 * Pure: the same input gives the same files.
 */
import { CODEBOOK_VERSION, CORE_SCHEMA_VERSION, CORE_SCHEMAS, type CoreSchemaName, toGeminiJsonSchema } from "@research-data/schema";
import { CORE_INSTRUCTIONS, CORE_PROMPT_VERSION } from "../extract/core-prompt.js";
import { PACKET_FILES, type PacketFile, type PacketInput, type PacketMeta } from "./packet.js";

export const CORE_FILES = { text: "paper.txt", paper: "paper.json" } as const;

export const coreStudyFileName = (studyNumber: number) => `study_${studyNumber}.json`;
export const coreSchemaFileName = (name: CoreSchemaName) => `schemas/${name}.schema.json`;

/**
 * A page that holds a table: a caption at the start of a line ("Table 3", "Table 3.", "TABLE III:") or at least 4 lines with three or
 * more decimals (a table without a caption, or its continuation). "as shown in Table 3" in the running text does not count: on the 713
 * pages of the existing packets, "Table N" anywhere picked 197 pages, a caption at a line start 85, this rule 165.
 */
export function isTablePage(page: { text: string; rows: string }): boolean {
  if (/^\s*Table\s+[0-9IVX]+\s*(?:[.:|]|$)/im.test(page.text)) return true;
  return page.rows.split("\n").filter((line) => (line.match(/[-−]?\d*\.\d{2,3}/g) ?? []).length >= 3).length >= 4;
}

/** The whole paper as one text: every page in reading order, and the visual rows of the pages with tables. */
export function paperText(pages: { text: string; rows: string }[]): string {
  return pages
    .map((page, i) => {
      const n = i + 1;
      const rows = isTablePage(page) ? `\n\n=== PDF PAGE ${n}: VISUAL ROWS (use for tables) ===\n${page.rows}` : "";
      return `=== PDF PAGE ${n} ===\n${page.text}${rows}\n`;
    })
    .join("\n");
}

export function corePacketMeta(input: PacketInput): PacketMeta {
  return { code: input.code, fileHash: input.fileHash, title: input.title, promptVersion: CORE_PROMPT_VERSION, schemaVersion: CORE_SCHEMA_VERSION, codebookVersion: CODEBOOK_VERSION, profile: "core" };
}

function instructions(input: PacketInput): string {
  return `# Extraction task: ${input.code} (core profile)

You extract the core of ONE academic paper, \`${PACKET_FILES.pdf}\` in this folder, for a research database: what a researcher needs
to grasp the paper, judge it and reuse its measures, plus every tested relationship.
Use only the files in this folder. Do not use the internet and do not read any file outside this folder.
Prompt version ${CORE_PROMPT_VERSION}, schema ${CORE_SCHEMA_VERSION}, codebook ${CODEBOOK_VERSION}.

## Rules (apply to every field)

${CORE_INSTRUCTIONS}

## How to read

* \`${CORE_FILES.text}\` holds the text of every page in reading order, each page headed "=== PDF PAGE n ===" (n is the pdf_page).
  Pages with tables also come as visual rows ("=== PDF PAGE n: VISUAL ROWS ==="); use the rows for table values.
* Read the paper from \`${CORE_FILES.text}\`. A checker compares your quotes with exactly this text: copy quotes from it character for
  character (also odd characters such as ligatures, "!" or "->" standing for an arrow).
* Open \`${PACKET_FILES.pdf}\` only for tables, figures and layout that the text does not make clear. Do not read the whole PDF.
* If numbers are only in a figure or image and you cannot read them reliably, leave them out. Never guess.
* Each output file contains ONE JSON object exactly matching its JSON Schema: no markdown fences, no comments, no text around it, UTF-8.
  Field names, enum values and nesting follow the schema exactly.

## Work order (write into \`${PACKET_FILES.out}/\`, with exactly these names)

1. \`${PACKET_FILES.out}/${CORE_FILES.paper}\`, schema \`${coreSchemaFileName("paper")}\`.
2. For each study in the \`studies\` list of paper.json, in that order (i = 1, 2, …): \`${PACKET_FILES.out}/study_<i>.json\`, schema
   \`${coreSchemaFileName("study")}\`. Its study_label is the label of that study; report only that study. A paper with no studies
   (conceptual, qualitative, review) has no study files.

## Feedback loop

If a file named ${PACKET_FILES.feedback} exists in this folder, it lists files that did not pass validation. Fix ONLY those files, write them
again, and do not touch the others.

## When you finish

Print one line: the number of files written in ${PACKET_FILES.out}/.
`;
}

const agents = `# Instructions for the coding agent

Do exactly the task in ${PACKET_FILES.instructions}. Work only inside this folder. Never read, search or open anything outside it (no parent folders, no environment files, no keys). Do not install anything. Write results only to ${PACKET_FILES.out}/.
`;

/** All files of a core packet, sorted by path. The empty out/ folder is created by the writer. */
export function buildCorePacket(input: PacketInput): PacketFile[] {
  if (!input.pageTexts) throw new Error("A core packet needs the page texts (paper.txt)");
  const files: PacketFile[] = [
    { path: PACKET_FILES.meta, content: `${JSON.stringify(corePacketMeta(input), null, 2)}\n` },
    { path: PACKET_FILES.pdf, content: input.pdf },
    { path: PACKET_FILES.instructions, content: instructions(input) },
    { path: PACKET_FILES.agents, content: agents },
    { path: CORE_FILES.text, content: paperText(input.pageTexts) },
    ...(Object.keys(CORE_SCHEMAS) as CoreSchemaName[]).map((name) => ({ path: coreSchemaFileName(name), content: `${JSON.stringify(toGeminiJsonSchema(CORE_SCHEMAS[name]))}\n` })),
  ];
  return files.sort((a, b) => a.path.localeCompare(b.path));
}
