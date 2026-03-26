import type { NormalizedSignal } from "./signal-store";
import type { TaskConstraints } from "./task-store";
import { buildDecisionReport } from "./report-store";
import { rankOpportunities, synthesizeOpportunities } from "./ranking-store";

export type EvaluationFixture = {
  name: string;
  taskInput: {
    theme: string;
    goal: string;
    constraints: TaskConstraints;
  };
  sourceSignals: {
    normalizedSignals: NormalizedSignal[];
  };
  expected: {
    rankingStatus: "rankable" | "rankable_with_limits" | "not_rankable";
    top3CountMax: number;
    mustIncludeSections: string[];
  };
};

export function evaluateFixture(fixture: EvaluationFixture) {
  const taskId = `fixture_${fixture.name}`;
  const opportunities = synthesizeOpportunities({
    taskId,
    theme: fixture.taskInput.theme,
    normalizedSignals: fixture.sourceSignals.normalizedSignals,
  });

  const rankingPackage = rankOpportunities({
    taskId,
    opportunities,
    normalizedSignals: fixture.sourceSignals.normalizedSignals,
    constraints: fixture.taskInput.constraints,
  });

  const report = buildDecisionReport(taskId, rankingPackage);

  return {
    opportunities,
    rankingPackage,
    report,
  };
}
