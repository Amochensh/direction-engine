import { db } from "./db";
import { parseJsonArray, stringifyJson } from "./db-json";
import type { EvidenceSnapshot, RankingPackage, RankedOpportunity } from "./ranking-store";

export type DecisionReport = {
  id: string;
  taskId: string;
  recommendedOpportunityId: string | null;
  recommendedDirectionSummary: string | null;
  executiveSummary: {
    recommendedDirection: string;
    reason: string;
    topRisk: string;
    nextAction: string;
  };
  top3: RankedOpportunity[];
  comparisonSummary: string[];
  representativeEvidence: EvidenceSnapshot[];
  openRisks: string[];
  nextActions: string[];
  fullReportMarkdown: string;
  createdAt: string;
};

function now() {
  return new Date().toISOString();
}

function makeId(prefix: string) {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

function toMarkdown(input: {
  recommendedDirection: string;
  reason: string;
  top3: RankedOpportunity[];
  comparisonSummary: string[];
  representativeEvidence: EvidenceSnapshot[];
  openRisks: string[];
  nextActions: string[];
}) {
  const lines: string[] = [];

  lines.push(`# 决策报告`);
  lines.push("");
  lines.push(`## 推荐方向`);
  lines.push(input.recommendedDirection);
  lines.push("");
  lines.push(`## 为什么`);
  lines.push(input.reason);
  lines.push("");
  lines.push(`## Top 3`);

  for (const opportunity of input.top3) {
    lines.push(`### #${opportunity.overallRank} ${opportunity.opportunityName}`);
    lines.push(opportunity.summary);
    lines.push(opportunity.overallReason);
    lines.push("");
  }

  if (input.comparisonSummary.length > 0) {
    lines.push(`## 为什么 A 高于 B`);
    for (const item of input.comparisonSummary) {
      lines.push(`- ${item}`);
    }
    lines.push("");
  }

  if (input.representativeEvidence.length > 0) {
    lines.push(`## 代表性证据`);
    for (const evidence of input.representativeEvidence) {
      lines.push(`- [${evidence.source}] ${evidence.excerptText}`);
    }
    lines.push("");
  }

  if (input.openRisks.length > 0) {
    lines.push(`## 当前风险`);
    for (const risk of input.openRisks) {
      lines.push(`- ${risk}`);
    }
    lines.push("");
  }

  if (input.nextActions.length > 0) {
    lines.push(`## 下一步`);
    for (const action of input.nextActions) {
      lines.push(`- ${action}`);
    }
    lines.push("");
  }

  return lines.join("\n").trim();
}

export function buildDecisionReport(taskId: string, rankingPackage: RankingPackage) {
  const recommendedDirection =
    rankingPackage.recommendedDirection?.opportunityName ?? "暂无明确推荐方向";
  const reason =
    rankingPackage.recommendedDirection?.overallReason ??
    "当前公开信号不足，无法形成稳定推荐。";
  const representativeEvidence = rankingPackage.evidenceSnapshots.slice(0, 5);

  const report: DecisionReport = {
    id: makeId("report"),
    taskId,
    recommendedOpportunityId:
      rankingPackage.recommendedDirection?.opportunityId ?? null,
    recommendedDirectionSummary:
      rankingPackage.recommendedDirection?.opportunityName ?? null,
    executiveSummary: {
      recommendedDirection,
      reason,
      topRisk: rankingPackage.openRisks[0] ?? "暂无风险说明",
      nextAction: rankingPackage.nextActions[0] ?? "继续补充公开信号",
    },
    top3: rankingPackage.rankedOpportunities,
    comparisonSummary: rankingPackage.comparisonSummary,
    representativeEvidence,
    openRisks: rankingPackage.openRisks,
    nextActions: rankingPackage.nextActions,
    fullReportMarkdown: toMarkdown({
      recommendedDirection,
      reason,
      top3: rankingPackage.rankedOpportunities,
      comparisonSummary: rankingPackage.comparisonSummary,
      representativeEvidence,
      openRisks: rankingPackage.openRisks,
      nextActions: rankingPackage.nextActions,
    }),
    createdAt: now(),
  };

  return report;
}

export async function saveReportForTask(report: DecisionReport) {
  await db.decisionReport.deleteMany({
    where: { researchTaskId: report.taskId },
  });

  await db.decisionReport.create({
    data: {
      id: report.id,
      researchTaskId: report.taskId,
      recommendedOpportunityId: report.recommendedOpportunityId,
      recommendedDirectionSummary: report.recommendedDirectionSummary,
      executiveSummaryJson: stringifyJson(report.executiveSummary),
      top3Json: stringifyJson(report.top3),
      comparisonSummaryJson: stringifyJson(report.comparisonSummary),
      representativeEvidenceJson: stringifyJson(report.representativeEvidence),
      openRisksJson: stringifyJson(report.openRisks),
      nextActionsJson: stringifyJson(report.nextActions),
      fullReportMarkdown: report.fullReportMarkdown,
      createdAt: new Date(report.createdAt),
    },
  });
}

export async function getReportForTask(
  taskId: string,
): Promise<DecisionReport | null> {
  const row = await db.decisionReport.findFirst({
    where: { researchTaskId: taskId },
    orderBy: { createdAt: "desc" },
  });

  if (!row) {
    return null;
  }

  return {
    id: row.id,
    taskId: row.researchTaskId,
    recommendedOpportunityId: row.recommendedOpportunityId,
    recommendedDirectionSummary: row.recommendedDirectionSummary,
    executiveSummary: JSON.parse(row.executiveSummaryJson) as DecisionReport["executiveSummary"],
    top3: JSON.parse(row.top3Json) as RankedOpportunity[],
    comparisonSummary: parseJsonArray<string>(row.comparisonSummaryJson),
    representativeEvidence: JSON.parse(
      row.representativeEvidenceJson,
    ) as EvidenceSnapshot[],
    openRisks: parseJsonArray<string>(row.openRisksJson),
    nextActions: parseJsonArray<string>(row.nextActionsJson),
    fullReportMarkdown: row.fullReportMarkdown,
    createdAt: row.createdAt.toISOString(),
  };
}
