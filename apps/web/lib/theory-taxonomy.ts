/**
 * Normalizes messy author-written theory strings into clean canonical names and groups them
 * into 6 intuitive Behavioral / Marketing Theory Families so the sidebar stays concise (6 rows
 * instead of 90+ raw strings).
 */
export const THEORY_FAMILIES = [
  "cognition_signal",
  "social_relational",
  "media_persuasion",
  "ethics_morality",
  "affect_attachment",
  "brand_strategy",
] as const;

export type TheoryFamily = (typeof THEORY_FAMILIES)[number];

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[–—-]/g, " ")
    .replace(/[^a-z0-9&\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const PATTERN_CANONICAL: [RegExp, string][] = [
  [/\bsignal+ing\b/, "Signaling Theory"],
  [/\bsocial identity\b|\bsit\b/, "Social Identity Theory"],
  [/\battribution\b/, "Attribution Theory"],
  [/\bsocial exchange\b/, "Social Exchange Theory"],
  [/\bequity theory\b/, "Equity Theory"],
  [/\bcommitment\s+trust\b/, "Commitment–Trust Theory"],
  [/\bconsumer\s+brand relationship\b|\bcbr theory\b/, "Consumer–Brand Relationship Theory"],
  [/\battachment theory\b/, "Attachment Theory"],
  [/\bservice\s+dominant\b|\bs\s+d logic\b/, "Service-Dominant Logic"],
  [/\bdisconfirmation\b|\bedt\b/, "Expectation–Disconfirmation Theory"],
  [/\bgeneral theor(y|ies) of marketing ethics\b|\bhunt\s+vitell\b/, "General Theory of Marketing Ethics"],
  [/\bcognitive appraisal\b/, "Cognitive Appraisal Theory"],
  [/\bstimulus\s+organism\s+response\b|\bs\s+o\s+r\b|\bsor\b/, "Stimulus–Organism–Response (S-O-R)"],
  [/\bpersuasion knowledge\b|\bpkm\b/, "Persuasion Knowledge Model"],
  [/\buses\s+(and|&)\s+gratifications\b|\bugt\b/, "Uses and Gratifications Theory"],
  [/\bparasocial\b/, "Parasocial Interaction Theory"],
  [/\bsource credibility\b/, "Source Credibility Theory"],
  [/\bplanned behaviou?r\b|\btpb\b/, "Theory of Planned Behavior"],
  [/\breasoned action\b|\btra\b/, "Theory of Reasoned Action"],
  [/\btechnology acceptance\b|\btam\b/, "Technology Acceptance Model"],
  [/\belaboration likelihood\b|\belm\b/, "Elaboration Likelihood Model"],
  [/\bself\s+congruity\b|\bself\s+image congruence\b/, "Self-Congruity Theory"],
];

const MINOR_WORDS = new Set(["of", "and", "in", "on", "for", "to", "the", "a", "an", "as"]);

function toTitleCase(raw: string): string {
  const trimmed = raw.trim().replace(/\s+/g, " ");
  if (!trimmed) return trimmed;
  return trimmed
    .split(" ")
    .map((word, idx) => {
      if (/^[A-Z0-9-]{2,}$/.test(word)) return word;
      const lower = word.toLowerCase();
      if (idx > 0 && MINOR_WORDS.has(lower)) return lower;
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(" ");
}

export function canonicalizeTheory(rawName: string, dbCanonicalName?: string | null): string {
  if (dbCanonicalName?.trim()) return dbCanonicalName.trim();
  const key = norm(rawName);
  for (const [re, target] of PATTERN_CANONICAL) {
    if (re.test(key)) return target;
  }
  return toTitleCase(rawName);
}

export function theoryFamilyOf(theoryName: string): TheoryFamily {
  const k = norm(theoryName);
  if (/\bethic|\bmoral|\bdeontolog|\bteleolog|\butilitarian|\bnormative|\bvirtue|\bjustice\b/.test(k)) {
    return "ethics_morality";
  }
  if (
    /\bmedia\b|\bpersuasion|\bsource credibility|\bgratification|\bparasocial|\bpresence|\bprivacy|\bcommunication|\bstimulus organism|\bs o r\b|\bplanned behavior|\breasoned action|\btechnology acceptance|\bself presentation|\bself disclosure/.test(
      k,
    )
  ) {
    return "media_persuasion";
  }
  if (/\battachment|\bappraisal|\baffect|\bemotion|\bgratitude|\bbroaden|\bfeeling/.test(k)) {
    return "affect_attachment";
  }
  if (/\bsocial identity|\bsocial exchange|\bequity|\bcommitment trust|\bbrand relationship|\bsocial network|\bcommunit|\btribal|\bself congruity/.test(k)) {
    return "social_relational";
  }
  if (/\bsignal|\battribution|\bschema|\bcategorization|\binference|\brisk\b|\bdissonance|\bdistance|\belaboration likelihood|\bmediation hypothesis|\bcognitive/.test(k)) {
    return "cognition_signal";
  }
  return "brand_strategy";
}
