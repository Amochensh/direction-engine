import { describe, expect, test } from "vitest";
import { evaluateFixture, type EvaluationFixture } from "../lib/evaluation";
import strongFixture from "./fixtures/small-team-agent-direction.json";
import weakFixture from "./fixtures/weak-signal-case.json";

const fixtures = [strongFixture, weakFixture] as EvaluationFixture[];

describe("evaluation fixtures", () => {
  test.each(fixtures)("$name produces stable report structure", (fixture) => {
    const result = evaluateFixture(fixture);

    expect(result.rankingPackage.rankingStatus).toBe(fixture.expected.rankingStatus);
    expect(result.report.top3.length).toBeLessThanOrEqual(fixture.expected.top3CountMax);

    if (fixture.expected.rankingStatus === "not_rankable") {
      expect(result.rankingPackage.recommendedDirection).toBeNull();
    } else {
      expect(result.rankingPackage.recommendedDirection).not.toBeNull();
      expect(result.report.top3.length).toBeGreaterThan(0);
    }

    expect(result.report.executiveSummary.recommendedDirection.length).toBeGreaterThan(0);
    expect(result.report.openRisks.length).toBeGreaterThan(0);
    expect(result.report.nextActions.length).toBeGreaterThan(0);
    expect(result.report.fullReportMarkdown).toContain("# 决策报告");
  });

  test("rankable fixture has evidence and comparison logic", () => {
    const result = evaluateFixture(strongFixture as EvaluationFixture);

    expect(result.report.top3.length).toBeGreaterThan(0);
    expect(result.report.representativeEvidence.length).toBeGreaterThan(0);
    expect(result.report.comparisonSummary.length).toBeGreaterThan(0);

    for (const opportunity of result.report.top3) {
      expect(opportunity.dimensionScores.length).toBe(5);
      for (const score of opportunity.dimensionScores) {
        expect(score.scoreBand).toBeTruthy();
        expect(score.scoreValue).toBeGreaterThan(0);
        expect(score.reasonText.length).toBeGreaterThan(0);
        expect(score.evidenceIds.length).toBeGreaterThan(0);
      }
    }
  });

  test("weak fixture degrades instead of faking confidence", () => {
    const result = evaluateFixture(weakFixture as EvaluationFixture);

    expect(result.rankingPackage.insufficientEvidence).toBe(true);
    expect(result.report.top3.length).toBe(0);
    expect(result.report.representativeEvidence.length).toBe(0);
    expect(result.report.openRisks[0]).toContain("公开信号太少");
  });
});
