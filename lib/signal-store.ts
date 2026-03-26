import { db } from "./db";
import type { TaskConstraints } from "./task-store";

export type RawSignalSource = "reddit" | "x";

export type RawSignal = {
  id: string;
  taskId: string;
  source: RawSignalSource;
  sourceItemId: string;
  sourceUrl: string;
  authorHandle: string;
  titleOrHeadline: string;
  bodyText: string;
  commentExcerpt: string;
  engagement: {
    likes: number;
    comments: number;
    reposts?: number;
  };
  collectedAt: string;
};

export type NormalizedSignal = {
  id: string;
  rawSignalId: string;
  taskId: string;
  source: RawSignalSource;
  sourceUrl: string;
  narrativeText: string;
  painPoint: string;
  engagementScore: number;
  collectedAt: string;
};

function now() {
  return new Date().toISOString();
}

function makeId(prefix: string) {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export function createMockRawSignals(input: {
  taskId: string;
  theme: string;
  constraints: TaskConstraints;
}): RawSignal[] {
  const theme = input.theme.trim() || "AI opportunity";
  const urgency =
    input.constraints.runwayPressure?.trim() || "高现金流压力";

  return [
    {
      id: makeId("raw"),
      taskId: input.taskId,
      source: "reddit",
      sourceItemId: makeId("reddit"),
      sourceUrl: "https://reddit.example/r/startups/post-1",
      authorHandle: "founder_ops",
      titleOrHeadline: `${theme} keeps showing up in small-team workflows`,
      bodyText: `Teams under ${urgency} keep losing time because they still coordinate too many manual steps around ${theme}.`,
      commentExcerpt:
        "The biggest pain is not finding tools. It's deciding what to build next without wasting a month.",
      engagement: {
        likes: 83,
        comments: 21,
      },
      collectedAt: now(),
    },
    {
      id: makeId("raw"),
      taskId: input.taskId,
      source: "reddit",
      sourceItemId: makeId("reddit"),
      sourceUrl: "https://reddit.example/r/saas/post-2",
      authorHandle: "bootstrapped_team",
      titleOrHeadline: `Direction choice is the bottleneck for ${theme}`,
      bodyText:
        "We can ship fast now. The hard part is choosing the right thing to ship.",
      commentExcerpt:
        "If someone gave us a ranked top 3 with reasoning, we'd test that before another month of wandering.",
      engagement: {
        likes: 57,
        comments: 18,
      },
      collectedAt: now(),
    },
    {
      id: makeId("raw"),
      taskId: input.taskId,
      source: "x",
      sourceItemId: makeId("tweet"),
      sourceUrl: "https://x.example/founder/status/1",
      authorHandle: "smallteamfounder",
      titleOrHeadline: `${theme} direction pressure`,
      bodyText:
        "Being able to build fast is no longer the moat. Choosing the right niche is.",
      commentExcerpt:
        "The opportunity cost is brutal when your runway is short.",
      engagement: {
        likes: 146,
        comments: 34,
        reposts: 12,
      },
      collectedAt: now(),
    },
    {
      id: makeId("raw"),
      taskId: input.taskId,
      source: "x",
      sourceItemId: makeId("tweet"),
      sourceUrl: "https://x.example/builder/status/2",
      authorHandle: "buildersignal",
      titleOrHeadline: `Founders need ranked opportunities, not more dashboards`,
      bodyText:
        "Most research tooling stops at collection. The real job is compressing choices and defending the top one.",
      commentExcerpt:
        "More signal doesn't help if you still can't decide between A and B.",
      engagement: {
        likes: 203,
        comments: 41,
        reposts: 27,
      },
      collectedAt: now(),
    },
  ];
}

export function normalizeSignals(rawSignals: RawSignal[]) {
  return rawSignals.map((signal) => ({
    id: makeId("norm"),
    rawSignalId: signal.id,
    taskId: signal.taskId,
    source: signal.source,
    sourceUrl: signal.sourceUrl,
    narrativeText: [
      signal.titleOrHeadline,
      signal.bodyText,
      signal.commentExcerpt,
    ].join(" "),
    painPoint: signal.commentExcerpt,
    engagementScore:
      signal.engagement.likes +
      signal.engagement.comments * 2 +
      (signal.engagement.reposts ?? 0) * 3,
    collectedAt: signal.collectedAt,
  }));
}

export async function saveRawSignalsForTask(taskId: string, signals: RawSignal[]) {
  await db.rawSignal.deleteMany({
    where: { researchTaskId: taskId },
  });

  if (signals.length === 0) {
    return;
  }

  await db.rawSignal.createMany({
    data: signals.map((signal) => ({
      id: signal.id,
      researchTaskId: taskId,
      source: signal.source,
      sourceItemId: signal.sourceItemId,
      sourceUrl: signal.sourceUrl,
      authorHandle: signal.authorHandle,
      titleOrHeadline: signal.titleOrHeadline,
      bodyText: signal.bodyText,
      commentExcerpt: signal.commentExcerpt,
      engagementLikes: signal.engagement.likes,
      engagementComments: signal.engagement.comments,
      engagementReposts: signal.engagement.reposts ?? null,
      collectedAt: new Date(signal.collectedAt),
    })),
  });
}

export async function getRawSignalsForTask(taskId: string): Promise<RawSignal[]> {
  const rows = await db.rawSignal.findMany({
    where: { researchTaskId: taskId },
    orderBy: { createdAt: "asc" },
  });

  return rows.map((row) => ({
    id: row.id,
    taskId: row.researchTaskId,
    source: row.source as RawSignalSource,
    sourceItemId: row.sourceItemId,
    sourceUrl: row.sourceUrl,
    authorHandle: row.authorHandle,
    titleOrHeadline: row.titleOrHeadline,
    bodyText: row.bodyText,
    commentExcerpt: row.commentExcerpt,
    engagement: {
      likes: row.engagementLikes,
      comments: row.engagementComments,
      reposts: row.engagementReposts ?? undefined,
    },
    collectedAt: row.collectedAt.toISOString(),
  }));
}

export async function saveNormalizedSignalsForTask(
  taskId: string,
  signals: NormalizedSignal[],
) {
  for (const signal of signals) {
    await db.rawSignal.update({
      where: { id: signal.rawSignalId },
      data: {
        normalizedNarrativeText: signal.narrativeText,
        normalizedPainPoint: signal.painPoint,
        normalizedEngagementScore: signal.engagementScore,
        normalizedAt: new Date(signal.collectedAt),
      },
    });
  }
}

export async function getNormalizedSignalsForTask(
  taskId: string,
): Promise<NormalizedSignal[]> {
  const rows = await db.rawSignal.findMany({
    where: {
      researchTaskId: taskId,
      normalizedNarrativeText: {
        not: null,
      },
    },
    orderBy: { createdAt: "asc" },
  });

  return rows.map((row, index) => ({
    id: `norm_${index}_${row.id}`,
    rawSignalId: row.id,
    taskId: row.researchTaskId,
    source: row.source as RawSignalSource,
    sourceUrl: row.sourceUrl,
    narrativeText: row.normalizedNarrativeText ?? "",
    painPoint: row.normalizedPainPoint ?? "",
    engagementScore: row.normalizedEngagementScore ?? 0,
    collectedAt: (row.normalizedAt ?? row.collectedAt).toISOString(),
  }));
}
