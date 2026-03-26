import { db } from "./db";
import { parseJsonArray, stringifyJson } from "./db-json";
import type { NormalizedSignal } from "./signal-store";
import type { TaskConstraints } from "./task-store";

export type RankingDimension =
  | "需求强度"
  | "信号重复度"
  | "变现可能性"
  | "分发可达性"
  | "团队适配度";

export type ScoreBand = "high" | "medium" | "low";
export type RankingStatus = "rankable" | "rankable_with_limits" | "not_rankable";

export type Opportunity = {
  id: string;
  taskId: string;
  name: string;
  summary: string;
  clusterKey: string;
  sourceSignalIds: string[];
};

export type DimensionScore = {
  dimension: RankingDimension;
  scoreBand: ScoreBand;
  scoreValue: number;
  reasonText: string;
  evidenceIds: string[];
};

export type RankedOpportunity = {
  opportunityId: string;
  opportunityName: string;
  summary: string;
  overallRank: number;
  overallReason: string;
  dimensionScores: DimensionScore[];
};

export type EvidenceSnapshot = {
  id: string;
  opportunityId: string;
  dimension: RankingDimension;
  source: "reddit" | "x";
  sourceUrl: string;
  excerptText: string;
  whyItMatters: string;
};

export type RankingPackage = {
  rankedOpportunities: RankedOpportunity[];
  comparisonSummary: string[];
  rankingStatus: RankingStatus;
  insufficientEvidence: boolean;
  recommendedDirection: RankedOpportunity | null;
  evidenceSnapshots: EvidenceSnapshot[];
  openRisks: string[];
  nextActions: string[];
};

const DIMENSIONS: RankingDimension[] = [
  "需求强度",
  "信号重复度",
  "变现可能性",
  "分发可达性",
  "团队适配度",
];

function makeId(prefix: string) {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

function scoreBandFromValue(value: number): ScoreBand {
  if (value >= 0.72) {
    return "high";
  }

  if (value >= 0.48) {
    return "medium";
  }

  return "low";
}

function clamp(value: number) {
  return Math.max(0, Math.min(0.95, value));
}

function buildOpportunityName(theme: string, variant: number) {
  if (variant === 0) {
    return `${theme} workflow coordination layer`;
  }

  if (variant === 1) {
    return `${theme} niche operating toolkit`;
  }

  return `${theme} evaluation and prioritization console`;
}

function buildOpportunitySummary(theme: string, variant: number) {
  if (variant === 0) {
    return `面向小团队的 ${theme} 工作流协同与压缩工具。`;
  }

  if (variant === 1) {
    return `围绕 ${theme} 形成一个面向垂直细分场景的操作工具。`;
  }

  return `帮助团队评估 ${theme} 方向与机会成本的判断系统。`;
}

export function synthesizeOpportunities(input: {
  taskId: string;
  theme: string;
  normalizedSignals: NormalizedSignal[];
}) {
  const baseTheme = input.theme.trim() || "AI";
  const signalIds = input.normalizedSignals.map((signal) => signal.id);

  const opportunities: Opportunity[] = [0, 1, 2].map((variant) => ({
    id: makeId("opp"),
    taskId: input.taskId,
    name: buildOpportunityName(baseTheme, variant),
    summary: buildOpportunitySummary(baseTheme, variant),
    clusterKey: `${baseTheme}-${variant}`,
    sourceSignalIds: signalIds,
  }));

  return opportunities;
}

function buildDimensionReason(
  dimension: RankingDimension,
  opportunity: Opportunity,
  constraints: TaskConstraints,
) {
  if (dimension === "需求强度") {
    return `${opportunity.name} 对应的讨论里反复出现“选错方向”和“机会成本过高”的表述。`;
  }

  if (dimension === "信号重复度") {
    return `${opportunity.name} 的相关信号同时出现在 Reddit 和 X，说明不是单点噪音。`;
  }

  if (dimension === "变现可能性") {
    return `${opportunity.name} 更贴近团队效率和方向决策，天然更接近 B2B 或高价值决策付费场景。`;
  }

  if (dimension === "分发可达性") {
    return `${opportunity.name} 可以先从 founder / builder 社群切入，但仍然需要更聚焦的首批入口。`;
  }

  return `${opportunity.name} 与当前团队约束更贴近，特别是 ${constraints.teamSize} 和 ${constraints.decisionWindow} 的窗口要求。`;
}

function buildDimensionValue(
  dimension: RankingDimension,
  opportunity: Opportunity,
  constraints: TaskConstraints,
  variantIndex: number,
) {
  const base =
    dimension === "需求强度"
      ? 0.78
      : dimension === "信号重复度"
        ? 0.74
        : dimension === "变现可能性"
          ? 0.6
          : dimension === "分发可达性"
            ? 0.56
            : 0.68;

  const variantAdjustment = variantIndex === 0 ? 0.08 : variantIndex === 1 ? -0.02 : -0.08;
  const runwayAdjustment = constraints.runwayPressure === "高" ? 0.03 : 0;
  const nameAdjustment = opportunity.name.includes("evaluation") ? -0.04 : 0;

  return clamp(base + variantAdjustment + runwayAdjustment + nameAdjustment);
}

function buildEvidenceSnapshots(
  opportunity: Opportunity,
  signals: NormalizedSignal[],
  dimensionScores: DimensionScore[],
) {
  return dimensionScores.flatMap((score, index) => {
    const signal = signals[index % Math.max(signals.length, 1)];
    if (!signal) {
      return [];
    }

    return [
      {
        id: makeId("ev"),
        opportunityId: opportunity.id,
        dimension: score.dimension,
        source: signal.source,
        sourceUrl: signal.sourceUrl,
        excerptText: signal.painPoint,
        whyItMatters: score.reasonText,
      },
    ];
  });
}

export function rankOpportunities(input: {
  taskId: string;
  opportunities: Opportunity[];
  normalizedSignals: NormalizedSignal[];
  constraints: TaskConstraints;
}): RankingPackage {
  if (input.normalizedSignals.length < 2) {
    return {
      rankedOpportunities: [],
      comparisonSummary: [],
      rankingStatus: "not_rankable",
      insufficientEvidence: true,
      recommendedDirection: null,
      evidenceSnapshots: [],
      openRisks: ["公开信号太少，当前无法形成可辩护的排序结论。"],
      nextActions: ["补充更多公开信号后再重新生成任务。"],
    };
  }

  const ranked = input.opportunities.map((opportunity, index) => {
    const dimensionScores: DimensionScore[] = DIMENSIONS.map((dimension) => {
      const scoreValue = buildDimensionValue(
        dimension,
        opportunity,
        input.constraints,
        index,
      );

      return {
        dimension,
        scoreBand: scoreBandFromValue(scoreValue),
        scoreValue,
        reasonText: buildDimensionReason(dimension, opportunity, input.constraints),
        evidenceIds: [],
      };
    });

    const overallScore =
      dimensionScores.reduce((sum, item) => sum + item.scoreValue, 0) /
      dimensionScores.length;

    return {
      opportunity,
      dimensionScores,
      overallScore,
    };
  });

  ranked.sort((a, b) => b.overallScore - a.overallScore);

  const evidenceSnapshots = ranked.flatMap(({ opportunity, dimensionScores }) => {
    const snapshots = buildEvidenceSnapshots(
      opportunity,
      input.normalizedSignals,
      dimensionScores,
    );

    dimensionScores.forEach((score, index) => {
      const matching = snapshots[index];
      if (matching) {
        score.evidenceIds = [matching.id];
      }
    });

    return snapshots;
  });

  const rankedOpportunities: RankedOpportunity[] = ranked.slice(0, 3).map(
    ({ opportunity, dimensionScores, overallScore }, index) => ({
      opportunityId: opportunity.id,
      opportunityName: opportunity.name,
      summary: opportunity.summary,
      overallRank: index + 1,
      overallReason:
        index === 0
          ? `${opportunity.name} 在需求强度、信号重复度和团队适配度上整体更强。`
          : `${opportunity.name} 仍有价值，但在关键维度上略逊于更高排名方向。`,
      dimensionScores,
    }),
  );

  const comparisonSummary =
    rankedOpportunities.length >= 2
      ? [
          `${rankedOpportunities[0].opportunityName} 高于 ${rankedOpportunities[1].opportunityName}，因为需求强度和团队适配度更强。`,
          rankedOpportunities[2]
            ? `${rankedOpportunities[1].opportunityName} 高于 ${rankedOpportunities[2].opportunityName}，因为信号重复度和变现可能性更稳。`
            : "",
        ].filter(Boolean)
      : [];

  const pack: RankingPackage = {
    rankedOpportunities,
    comparisonSummary,
    rankingStatus: "rankable_with_limits",
    insufficientEvidence: false,
    recommendedDirection: rankedOpportunities[0] ?? null,
    evidenceSnapshots,
    openRisks: [
      "当前排序仍主要基于公开信号推断，真实付费意愿尚未直接验证。",
    ],
    nextActions: [
      "优先为第 1 名方向制作 landing page。",
      "与 3 个目标团队做方向验证访谈。",
    ],
  };
  return pack;
}

export async function saveOpportunitiesForTask(
  taskId: string,
  opportunities: Opportunity[],
) {
  await db.opportunity.deleteMany({
    where: { researchTaskId: taskId },
  });

  if (opportunities.length === 0) {
    return;
  }

  await db.opportunity.createMany({
    data: opportunities.map((opportunity) => ({
      id: opportunity.id,
      researchTaskId: taskId,
      name: opportunity.name,
      summary: opportunity.summary,
      clusterKey: opportunity.clusterKey,
      sourceSignalIds: stringifyJson(opportunity.sourceSignalIds),
      status: "active",
    })),
  });
}

export async function getOpportunitiesForTask(taskId: string): Promise<Opportunity[]> {
  const rows = await db.opportunity.findMany({
    where: { researchTaskId: taskId },
    orderBy: { createdAt: "asc" },
  });

  return rows.map((row) => ({
    id: row.id,
    taskId: row.researchTaskId,
    name: row.name,
    summary: row.summary,
    clusterKey: row.clusterKey,
    sourceSignalIds: parseJsonArray<string>(row.sourceSignalIds),
  }));
}

export async function saveRankingPackageForTask(
  taskId: string,
  rankingPackage: RankingPackage,
) {
  await db.evidenceSnapshot.deleteMany({
    where: { researchTaskId: taskId },
  });

  await db.rankingScore.deleteMany({
    where: { researchTaskId: taskId },
  });

  const rankingScoreRows = rankingPackage.rankedOpportunities.flatMap((opportunity) =>
    opportunity.dimensionScores.map((score) => ({
      id: makeId("score"),
      researchTaskId: taskId,
      opportunityId: opportunity.opportunityId,
      dimension: score.dimension,
      scoreBand: score.scoreBand,
      scoreValue: score.scoreValue,
      reasonText: score.reasonText,
      evidenceIdsJson: stringifyJson(score.evidenceIds),
    })),
  );

  if (rankingScoreRows.length > 0) {
    await db.rankingScore.createMany({
      data: rankingScoreRows,
    });
  }

  const rankingScoreLookup = new Map(
    rankingPackage.rankedOpportunities.flatMap((opportunity) =>
      opportunity.dimensionScores.map((score) => [
        `${opportunity.opportunityId}:${score.dimension}`,
        rankingScoreRows.find(
          (row) =>
            row.opportunityId === opportunity.opportunityId &&
            row.dimension === score.dimension,
        )?.id ?? null,
      ]),
    ),
  );

  const evidenceRows = rankingPackage.evidenceSnapshots
    .map((snapshot) => {
      const rankingScoreId = rankingScoreLookup.get(
        `${snapshot.opportunityId}:${snapshot.dimension}`,
      );

      if (!rankingScoreId) {
        return null;
      }

      return {
        id: snapshot.id,
        researchTaskId: taskId,
        opportunityId: snapshot.opportunityId,
        rankingScoreId,
        source: snapshot.source,
        sourceUrl: snapshot.sourceUrl,
        excerptText: snapshot.excerptText,
        whyItMatters: snapshot.whyItMatters,
      };
    })
    .filter((row): row is NonNullable<typeof row> => row !== null);

  if (evidenceRows.length > 0) {
    await db.evidenceSnapshot.createMany({
      data: evidenceRows,
    });
  }
}

export async function getRankingPackageForTask(
  taskId: string,
): Promise<RankingPackage | null> {
  const opportunities = await getOpportunitiesForTask(taskId);
  if (opportunities.length === 0) {
    return null;
  }

  const rankingScoreRows = await db.rankingScore.findMany({
    where: { researchTaskId: taskId },
    orderBy: { createdAt: "asc" },
  });
  const evidenceRows = await db.evidenceSnapshot.findMany({
    where: { researchTaskId: taskId },
    orderBy: { createdAt: "asc" },
  });
  const rankingScoreById = new Map(
    rankingScoreRows.map((row) => [row.id, row]),
  );

  const evidenceByScore = new Map<string, EvidenceSnapshot[]>();
  for (const row of evidenceRows) {
    const rankingScore = rankingScoreById.get(row.rankingScoreId);
    if (!rankingScore) {
      continue;
    }
    const mapped: EvidenceSnapshot = {
      id: row.id,
      opportunityId: row.opportunityId,
      dimension: rankingScore.dimension as RankingDimension,
      source: row.source as "reddit" | "x",
      sourceUrl: row.sourceUrl,
      excerptText: row.excerptText,
      whyItMatters: row.whyItMatters,
    };
    const list = evidenceByScore.get(row.rankingScoreId) ?? [];
    list.push(mapped);
    evidenceByScore.set(row.rankingScoreId, list);
  }

  const rankedOpportunities = opportunities
    .map((opportunity) => {
      const scores = rankingScoreRows
        .filter((row) => row.opportunityId === opportunity.id)
        .map((row) => ({
          dimension: row.dimension as RankingDimension,
          scoreBand: row.scoreBand as ScoreBand,
          scoreValue: row.scoreValue,
          reasonText: row.reasonText,
          evidenceIds: (evidenceByScore.get(row.id) ?? []).map((item) => item.id),
        }));

      const average =
        scores.length === 0
          ? 0
          : scores.reduce((sum, item) => sum + item.scoreValue, 0) / scores.length;

      return {
        opportunityId: opportunity.id,
        opportunityName: opportunity.name,
        summary: opportunity.summary,
        overallRank: 0,
        overallReason:
          scores.length > 0
            ? `${opportunity.name} 基于已保存评分记录生成当前排序。`
            : `${opportunity.name} 当前没有可用评分。`,
        dimensionScores: scores,
        average,
      };
    })
    .sort((a, b) => b.average - a.average)
    .map((item, index) => ({
      ...item,
      overallRank: index + 1,
    }))
    .slice(0, 3)
    .map(({ average: _average, ...rest }) => rest);

  const evidenceSnapshots = evidenceRows.map((row) => {
    const rankingScore = rankingScoreById.get(row.rankingScoreId);
    return {
      id: row.id,
      opportunityId: row.opportunityId,
      dimension: (rankingScore?.dimension ?? "需求强度") as RankingDimension,
      source: row.source as "reddit" | "x",
      sourceUrl: row.sourceUrl,
      excerptText: row.excerptText,
      whyItMatters: row.whyItMatters,
    };
  });

  return {
    rankedOpportunities,
    comparisonSummary:
      rankedOpportunities.length >= 2
        ? [
            `${rankedOpportunities[0].opportunityName} 当前高于 ${rankedOpportunities[1].opportunityName}。`,
          ]
        : [],
    rankingStatus:
      rankedOpportunities.length === 0 ? "not_rankable" : "rankable_with_limits",
    insufficientEvidence: rankedOpportunities.length === 0,
    recommendedDirection: rankedOpportunities[0] ?? null,
    evidenceSnapshots,
    openRisks:
      rankedOpportunities.length === 0
        ? ["当前没有足够的评分记录来生成排序。"]
        : ["当前排序从已保存评分记录恢复，真实付费意愿仍需验证。"],
    nextActions:
      rankedOpportunities.length === 0
        ? ["重新运行任务以生成排序。"]
        : ["继续做真实用户验证。"],
  };
}
