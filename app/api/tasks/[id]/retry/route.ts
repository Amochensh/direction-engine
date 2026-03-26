import { NextResponse } from "next/server";
import { retryTask } from "@/lib/task-store";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const result = await retryTask(id);

  if ("error" in result) {
    const status = result.error === "TASK_NOT_FOUND" ? 404 : 409;

    return NextResponse.json(
      {
        error: {
          code: result.error,
          message:
            result.error === "TASK_NOT_FOUND"
              ? "Task not found."
              : "Only failed tasks can be retried.",
        },
      },
      { status },
    );
  }

  return NextResponse.json({
    task: {
      id: result.task.id,
      status: result.task.status,
      retryCount: result.task.retryCount,
    },
    links: {
      statusUrl: `/api/tasks/${result.task.id}`,
      uiStatusUrl: `/tasks/${result.task.id}`,
    },
  });
}
