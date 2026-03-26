import { NextResponse } from "next/server";
import { getTask } from "@/lib/task-store";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const task = await getTask(id);

  if (!task) {
    return NextResponse.json(
      {
        error: {
          code: "TASK_NOT_FOUND",
          message: "Task not found.",
        },
      },
      { status: 404 },
    );
  }

  return NextResponse.json({
    task: {
      id: task.id,
      theme: task.theme,
      goal: task.goal,
      status: task.status,
      currentStepLabel: task.currentStepLabel,
      failureReason: task.failureReason,
      createdAt: task.createdAt,
      startedAt: task.startedAt,
      updatedAt: task.updatedAt,
      completedAt: task.completedAt,
      retryCount: task.retryCount,
      sourceSummary: task.sourceSummary,
      rankingSummary: task.rankingSummary,
      reportSummary: task.reportSummary,
    },
    links: {
      reportUrl: task.status === "completed" ? `/api/reports/${task.id}` : null,
      uiReportUrl: task.status === "completed" ? `/reports/${task.id}` : null,
      retryUrl: task.status === "failed" ? `/api/tasks/${task.id}/retry` : null,
    },
  });
}
