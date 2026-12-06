import { describe, expect, it } from "vitest";
import { canonicalizeTheory, theoryFamilyOf } from "./theory-taxonomy";

describe("canonicalizeTheory & theoryFamilyOf", () => {
  it("merges lowercase, spelling, and abbreviation variants into canonical names", () => {
    expect(canonicalizeTheory("signaling theory")).toBe("Signaling Theory");
    expect(canonicalizeTheory("Signalling Theory")).toBe("Signaling Theory");
    expect(canonicalizeTheory("service-dominant (S-D) logic")).toBe("Service-Dominant Logic");
    expect(canonicalizeTheory("General theories of marketing ethics")).toBe("General Theory of Marketing Ethics");
    expect(canonicalizeTheory("general theory of marketing ethics")).toBe("General Theory of Marketing Ethics");
    expect(canonicalizeTheory("expectancy disconfirmation paradigm")).toBe("Expectation–Disconfirmation Theory");
    expect(canonicalizeTheory("disconfirmation of expectations paradigm")).toBe("Expectation–Disconfirmation Theory");
  });

  it("classifies theories into the 6 intuitive families", () => {
    expect(theoryFamilyOf("Signaling Theory")).toBe("cognition_signal");
    expect(theoryFamilyOf("Social Identity Theory")).toBe("social_relational");
    expect(theoryFamilyOf("Persuasion Knowledge Model")).toBe("media_persuasion");
    expect(theoryFamilyOf("Deontology")).toBe("ethics_morality");
    expect(theoryFamilyOf("Attachment Theory")).toBe("affect_attachment");
    expect(theoryFamilyOf("Service-Dominant Logic")).toBe("brand_strategy");
  });
});
