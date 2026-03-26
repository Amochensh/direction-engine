import { db } from "./db";
import { parseJsonArray, stringifyJson } from "./db-json";
import { buildDecisionReport, getReportForTask, saveReportForTask } from "./report-store";
import {
  getOpportunitiesForTask,
  getRankingPackageForTask,
  rankOpportunities,
  saveOpportunitiesForTask,
  saveRankingPackageForTask,
  synthesizeOpportunities,
} from "./ranking-store";
import {
  getNormalizedSignalsForTask,
  getRawSignalsForTask,
  normalizeSignals,
  saveNormalizedSignalsForTask,
  saveRawSignalsForTask,
} from "./signal-store";
import { getSourceProviderAdapter } from "./source-adapters";

export type TaskStatus =
  | "queued"
  | "running"
  | "fetching_sources"
  | "normalizing_signals"
  | "synthesizing_opportunities"
  | "ranking"
  | "generating_report"
  | "completed"
  | "failed";

export type TaskConstraints = {
  teamSize: string;
  decisionWindow: string;
  runwayPressure?: string;
  preferredDomains?: string;
  avoidDomains?: string;
  teamStrengths?: string;
};

export type ResearchTask = {
  id: string;
  theme: string;
  goal: string;
  constraints: TaskConstraints;
  status: TaskStatus;
  currentStepLabel: string;
  failureReason: string | null;
  retryCount: number;
  createdAt: string;
  updatedAt: string;
  startedAt: string | null;
  completedAt: string | null;
  sourceSummary: {
    provider: string | null;
    sources: string[];
    rawSignalCount: number;
    normalizedSignalCount: number;
    notes: string[];
  };
  rankingSummary: {
    opportunityCount: number;
    topDirectionName: string | null;
    rankingStatus: "pending" | "rankable" | "rankable_with_limits" | "not_rankable";
  };
  reportSummary: {
    reportId: string | null;
    recommendedDirection: string | null;
  };
};

const STATUS_LABELS: Record<TaskStatus, string> = {
  queued: "任务已创建，等待开始",
  running: "任务开始执行",
  fetching_sources: "正在抓取公开信号",
  normalizing_signals: "正在整理和统一信息",
  synthesizing_opportunities: "正在归纳候选方向",
  ranking: "正在对候选方向排序",
  generating_report: "正在生成决策报告",
  completed: "报告已生成",
  failed: "任务失败",
};

const FLOW: TaskStatus[] = [
  "running",
  "fetching_sources",
  "normalizing_signals",
  "synthesizing_opportunities",
  "ranking",
  "generating_report",
  "completed",
];

function now() {
  return new Date().toISOString();
}

function makeId(prefix: string) {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

function mapResearchTask(row: Awaited<ReturnType<typeof db.researchTask.findFirstOrThrow>>): ResearchTask {
  return {
    id: row.id,
    theme: row.theme,
    goal: row.goal,
    constraints: JSON.parse(row.constraintsJson) as TaskConstraints,
    status: row.status as TaskStatus,
    currentStepLabel: row.currentStepLabel,
    failureReason: row.failureReason,
    retryCount: row.retryCount,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    startedAt: row.startedAt?.toISOString() ?? null,
    completedAt: row.completedAt?.toISOString() ?? null,
    sourceSummary: {
      provider: row.sourceProvider,
      sources: parseJsonArray<string>(row.sourceNamesJson),
      rawSignalCount: row.rawSignalCount,
      normalizedSignalCount: row.normalizedSignalCount,
      notes: parseJsonArray<string>(row.sourceNotesJson),
    },
    rankingSummary: {
      opportunityCount: row.opportunityCount,
      topDirectionName: row.topDirectionName,
      rankingStatus: row.rankingStatus as ResearchTask["rankingSummary"]["rankingStatus"],
    },
    reportSummary: {
      reportId: row.reportId,
      recommendedDirection: row.recommendedDirection,
    },
  };
}

async function updateTaskRow(
  taskId: string,
  data: Parameters<typeof db.researchTask.update>[0]["data"],
) {
  return db.researchTask.update({
    where: { id: taskId },
    data: {
      ...data,
      updatedAt: new Date(),
    },
  });
}

export async function createTask(input: {
  theme: string;
  goal: string;
  constraints: TaskConstraints;
}) {
  const id = makeId("task");
  const timestamp = new Date();

  await db.researchTask.create({
    data: {
      id,
      theme: input.theme,
      goal: input.goal,
      constraintsJson: stringifyJson(input.constraints),
      status: "queued",
      currentStepLabel: STATUS_LABELS.queued,
      createdAt: timestamp,
      updatedAt: timestamp,
      sourceNamesJson: "[]",
      sourceNotesJson: "[]",
      rankingStatus: "pending",
    },
  });

  void simulateTaskLifecycle(id);
  return getTask(id);
}

export async function getTask(id: string) {
  const row = await db.researchTask.findUnique({
    where: { id },
  });

  return row ? mapResearchTask(row) : null;
}

export async function listTasks() {
  const rows = await db.researchTask.findMany({
    orderBy: { createdAt: "desc" },
  });

  return rows.map((row) => mapResearchTask(row));
}

export async function retryTask(id: string) {
  const row = await db.researchTask.findUnique({
    where: { id },
  });

  if (!row) {
    return { error: "TASK_NOT_FOUND" as const };
  }

  if (row.status !== "failed") {
    return { error: "TASK_NOT_RETRYABLE" as const };
  }

  await db.$transaction([
    db.decisionReport.deleteMany({ where: { researchTaskId: id } }),
    db.evidenceSnapshot.deleteMany({ where: { researchTaskId: id } }),
    db.rankingScore.deleteMany({ where: { researchTaskId: id } }),
    db.opportunity.deleteMany({ where: { researchTaskId: id } }),
    db.rawSignal.deleteMany({ where: { researchTaskId: id } }),
    db.researchTask.update({
      where: { id },
      data: {
        status: "queued",
        currentStepLabel: STATUS_LABELS.queued,
        failureReason: null,
        retryCount: row.retryCount + 1,
        startedAt: null,
        completedAt: null,
        sourceProvider: null,
        sourceNamesJson: "[]",
        sourceNotesJson: "[]",
        rawSignalCount: 0,
        normalizedSignalCount: 0,
        opportunityCount: 0,
        topDirectionName: null,
        rankingStatus: "pending",
        reportId: null,
        recommendedDirection: null,
        updatedAt: new Date(),
      },
    }),
  ]);

  void simulateTaskLifecycle(id);
  const task = await getTask(id);
  return task ? { task } : { error: "TASK_NOT_FOUND" as const };
}

async function simulateTaskLifecycle(id: string) {
  const task = await getTask(id);
  if (!task) {
    return;
  }

  await updateTaskRow(id, {
    status: "running",
    currentStepLabel: STATUS_LABELS.running,
    startedAt: new Date(),
  });

  const sourceProvider = getSourceProviderAdapter();

  FLOW.forEach((status, index) => {
    const delay = (index + 1) * 1400;

    setTimeout(async () => {
      const current = await getTask(id);
      if (!current || current.status === "failed") {
        return;
      }

      if (status === "fetching_sources") {
        const sourceResult = await sourceProvider.fetchSignals({
          taskId: id,
          theme: current.theme,
          constraints: current.constraints,
        });

        await saveRawSignalsForTask(id, sourceResult.rawSignals);

        await updateTaskRow(id, {
          status,
          currentStepLabel: STATUS_LABELS[status],
          sourceProvider: sourceResult.provider,
          sourceNamesJson: stringifyJson(sourceResult.attemptedSources),
          sourceNotesJson: stringifyJson(sourceResult.notes),
          rawSignalCount: sourceResult.rawSignals.length,
          normalizedSignalCount: 0,
        });
        return;
      }

      if (status === "normalizing_signals") {
        const rawSignals = await getRawSignalsForTask(id);
        const normalizedSignals = normalizeSignals(rawSignals);

        await saveNormalizedSignalsForTask(id, normalizedSignals);

        await updateTaskRow(id, {
          status,
          currentStepLabel: STATUS_LABELS[status],
          sourceNamesJson: stringifyJson(
            Array.from(new Set(rawSignals.map((signal) => signal.source))),
          ),
          rawSignalCount: rawSignals.length,
          normalizedSignalCount: normalizedSignals.length,
        });
        return;
      }

      if (status === "synthesizing_opportunities") {
        const normalizedSignals = await getNormalizedSignalsForTask(id);
        const opportunities = synthesizeOpportunities({
          taskId: id,
          theme: current.theme,
          normalizedSignals,
        });

        await saveOpportunitiesForTask(id, opportunities);

        await updateTaskRow(id, {
          status,
          currentStepLabel: STATUS_LABELS[status],
          opportunityCount: opportunities.length,
          topDirectionName: null,
          rankingStatus: "pending",
        });
        return;
      }

      if (status === "ranking") {
        const normalizedSignals = await getNormalizedSignalsForTask(id);
        const opportunities = await getOpportunitiesForTask(id);
        const rankingPackage = rankOpportunities({
          taskId: id,
          opportunities,
          normalizedSignals,
          constraints: current.constraints,
        });

        await saveRankingPackageForTask(id, rankingPackage);

        await updateTaskRow(id, {
          status,
          currentStepLabel: STATUS_LABELS[status],
          opportunityCount: opportunities.length,
          topDirectionName: rankingPackage.recommendedDirection?.opportunityName ?? null,
          rankingStatus: rankingPackage.rankingStatus,
        });
        return;
      }

      if (status === "generating_report") {
        const rankingPackage = await getRankingPackageForTask(id);
        const report = rankingPackage
          ? buildDecisionReport(id, rankingPackage)
          : null;

        if (report) {
          await saveReportForTask(report);
        }

        await updateTaskRow(id, {
          status,
          currentStepLabel: STATUS_LABELS[status],
          reportId: report?.id ?? null,
          recommendedDirection: report?.recommendedDirectionSummary ?? null,
        });
        return;
      }

      if (status === "completed") {
        const rawSignals = await getRawSignalsForTask(id);
        const normalizedSignals = await getNormalizedSignalsForTask(id);
        const opportunities = await getOpportunitiesForTask(id);
        const rankingPackage = await getRankingPackageForTask(id);
        const report = await getReportForTask(id);

        await updateTaskRow(id, {
          status,
          currentStepLabel: STATUS_LABELS[status],
          completedAt: new Date(),
          sourceNamesJson: stringifyJson(
            Array.from(new Set(rawSignals.map((signal) => signal.source))),
          ),
          rawSignalCount: rawSignals.length,
          normalizedSignalCount: normalizedSignals.length,
          opportunityCount: opportunities.length,
          topDirectionName: rankingPackage?.recommendedDirection?.opportunityName ?? null,
          rankingStatus: rankingPackage?.rankingStatus ?? "pending",
          reportId: report?.id ?? null,
          recommendedDirection: report?.recommendedDirectionSummary ?? null,
        });
        return;
      }

      await updateTaskRow(id, {
        status,
        currentStepLabel: STATUS_LABELS[status],
      });
    }, delay);
  });
}

export function getStatusLabel(status: TaskStatus) {
  return STATUS_LABELS[status];
}
