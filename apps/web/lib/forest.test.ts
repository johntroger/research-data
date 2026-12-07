import { describe, expect, it } from "vitest";
import {
  buildCorrelationForest,
  buildExperimentalEffects,
  buildForest,
  computeCohensD,
  fisherZInterval,
  forestRange,
  FOREST_MIN_STUDIES,
} from "./forest";
import type { PathRow } from "./relations";

let n = 0;
const row = (o: Partial<PathRow> = {}): PathRow => {
  n++;
  return {
    id: `r${n}`, paper_id: `p${n}`, study_id: `s${n}`, natural_key: "k", hypothesis_code: null, iv_label_original: "A", dv_label_original: "B", iv_construct_id: null, dv_construct_id: null,
    mediator_labels: [], moderator_labels: [], effect_type: "direct", estimate_type: "std_beta", estimate: 0.3, p_value: null, p_reported_as: null, status: "supported", observed_sign: "positive",
    significant: true, badge: "auto_verified", studies: { study_label: "Study 1", research_design: "survey" },
    papers: { title: "T", authors: [{ family: `Au${n}` }], year: 2020, journal: null, citekey: null, apa_citation: null }, evidence: null, ci_low: 0.1, ci_high: 0.5, ...o,
  };
};

describe("buildForest", () => {
  it("draws nothing below the minimum number of studies", () => {
    const few = Array.from({ length: FOREST_MIN_STUDIES - 1 }, () => row());
    expect(buildForest(few)).toBeNull();
  });

  it("draws the most common kind of estimate once there are enough studies, sorted by estimate", () => {
    const rows = [row({ estimate: 0.5 }), row({ estimate: 0.1 }), row({ estimate: 0.3 }), row({ estimate: 0.2 }), row({ estimate_type: "r", estimate: 0.4 })];
    const forest = buildForest(rows)!;
    expect(forest.kind).toBe("std_beta");
    expect(forest.points.map((p) => p.estimate)).toEqual([0.1, 0.2, 0.3, 0.5]);
  });

  it("needs an interval: a printed CI, or a standard error (estimate ± 1.96 SE, marked as computed); a point alone is not enough", () => {
    const rows = [row({ ci_low: null, ci_high: null, se: 0.1, estimate: 0.3 }), row({ ci_low: null, ci_high: null }), row(), row(), row()];
    const forest = buildForest(rows)!;
    expect(forest.points).toHaveLength(4);
    const fromSe = forest.points.find((p) => p.fromSe)!;
    expect(fromSe.low).toBeCloseTo(0.104, 3);
    expect(fromSe.high).toBeCloseTo(0.496, 3);
  });

  it("counts studies, not tests, for the minimum", () => {
    const same = { study_id: "s-same" };
    expect(buildForest([row(same), row(same), row(same), row(same), row(same)])).toBeNull();
  });

  it("draws every test of a study, named by its variables, instead of keeping an arbitrary first one", () => {
    const two = [row({ study_id: "s-x", iv_label_original: "Trust", estimate: 0.4 }), row({ study_id: "s-x", iv_label_original: "Love", estimate: 0.2 })];
    const forest = buildForest([...two, row(), row(), row()])!;
    expect(forest.studies).toBe(4);
    expect(forest.points).toHaveLength(5);
    expect(forest.points.filter((p) => p.label.endsWith("Trust → B") || p.label.endsWith("Love → B"))).toHaveLength(2);
    expect(forest.points.filter((p) => p.label.includes("→"))).toHaveLength(2); // a study with one test keeps the short label
  });

  it("never draws the mixed 'other' kind (b, d, odds ratios, η² cannot share one axis around zero)", () => {
    const mixed = [row({ estimate_type: "odds_ratio", estimate: 1.8, ci_low: 1.2, ci_high: 2.6 }), row({ estimate_type: "unstd_b" }), row({ estimate_type: "eta_squared" }), row({ estimate_type: "d" }), row({ estimate_type: "unstd_b" })];
    expect(buildForest(mixed)).toBeNull();
  });
});

describe("forestRange", () => {
  it("is symmetric around zero and never narrower than ±0.5", () => {
    expect(forestRange([{ id: "a", label: "a", estimate: 0.2, low: 0.1, high: 0.3, fromSe: false }])).toEqual({ min: -0.6, max: 0.6 });
    const wide = forestRange([{ id: "a", label: "a", estimate: 1, low: -1.2, high: 2.4, fromSe: false }]);
    expect(wide.min).toBe(-wide.max);
    expect(wide.max).toBeGreaterThanOrEqual(2.4);
  });
});

describe("fisherZInterval", () => {
  it("computes Fisher's z, vi_z = 1/(n-3), and 95% CI back-transformed via tanh", () => {
    const res = fisherZInterval(0.5, 103)!;
    expect(res.viZ).toBeCloseTo(0.01, 6);
    expect(res.seZ).toBeCloseTo(0.1, 6);
    expect(res.z).toBeCloseTo(Math.atanh(0.5), 6);
    expect(res.low).toBeGreaterThan(0.3);
    expect(res.high).toBeLessThan(0.7);
  });

  it("returns null when n <= 3 or |r| >= 1", () => {
    expect(fisherZInterval(0.4, 3)).toBeNull();
    expect(fisherZInterval(1, 100)).toBeNull();
    expect(fisherZInterval(-1, 100)).toBeNull();
  });
});

describe("buildCorrelationForest", () => {
  const corr = (idx: number, r: number, n: number | null) => ({
    id: `c${idx}`,
    paperId: `p${idx}`,
    studyId: `s${idx}`,
    label: `Author${idx} (2023), Study 1`,
    citekey: `author${idx}`,
    studyLabel: "Study 1",
    r,
    n,
    correlationType: "pearson",
    sourceTable: "Table 3",
    printedPage: "12",
    pdfPageIndex: 11,
  });

  it("marks drawable=true only when at least 4 distinct studies have valid r and n", () => {
    const f3 = buildCorrelationForest([corr(1, 0.2, 200), corr(2, 0.3, 150), corr(3, 0.4, 180), corr(4, 0.5, null)]);
    expect(f3.points).toHaveLength(3);
    expect(f3.studies).toBe(3);
    expect(f3.drawable).toBe(false);

    const f4 = buildCorrelationForest([corr(1, 0.4, 200), corr(2, 0.1, 150), corr(3, 0.3, 180), corr(4, 0.2, 250)]);
    expect(f4.studies).toBe(4);
    expect(f4.drawable).toBe(true);
    expect(f4.points.map((p) => p.r)).toEqual([0.1, 0.2, 0.3, 0.4]);
  });
});

describe("computeCohensD & buildExperimentalEffects", () => {
  it("computes pooled-SD Cohen's d and 95% CI from two experimental condition cells", () => {
    const g1 = { id: "1", paperId: "p1", studyId: "s1", conditionLabel: "Disclosure", dvLabel: "Trust", mean: 5.5, sd: 1.0, n: 50, printedPage: "8", pdfPageIndex: 7 };
    const g0 = { id: "2", paperId: "p1", studyId: "s1", conditionLabel: "Control", dvLabel: "Trust", mean: 4.5, sd: 1.0, n: 50, printedPage: "8", pdfPageIndex: 7 };
    const res = computeCohensD(g1, g0)!;
    expect(res.d).toBeCloseTo(1.0, 6);
    expect(res.ciLow).toBeLessThan(1.0);
    expect(res.ciHigh).toBeGreaterThan(1.0);

    const contrasts = buildExperimentalEffects([g0, g1]);
    expect(contrasts).toHaveLength(1);
    expect(contrasts[0]!.groupB).toBe("Control");
  });
});
