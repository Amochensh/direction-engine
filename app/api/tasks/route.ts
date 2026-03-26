import { NextResponse } from "next/server";
import { createTask, listTasks } from "@/lib/task-store";

export async function GET() {
  const taskRows = await listTasks();
  const tasks = taskRows.map((task) => ({
    id: task.id,
    theme: task.theme,
    goal: task.goal,
    status: task.status,
    currentStepLabel: task.currentStepLabel,
    createdAt: task.createdAt,
    updatedAt: task.updatedAt,
  }));

  return NextResponse.json({
    tasks,
    pagination: {
      page: 1,
      pageSize: tasks.length,
      total: tasks.length,
    },
  });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);

  const theme = String(body?.theme ?? "").trim();
  const goal = String(body?.goal ?? "").trim();
  const teamSize = String(body?.constraints?.teamSize ?? "").trim();
  const decisionWindow = String(body?.constraints?.decisionWindow ?? "").trim();

  if (!theme || !goal || !teamSize || !decisionWindow) {
    return NextResponse.json(
      {
        error: {
          code: "MISSING_REQUIRED_FIELD",
          message: "theme, goal, teamSize, and decisionWindow are required.",
        },
      },
      { status: 422 },
    );
  }

  const task = await createTask({
    theme,
    goal,
    constraints: {
      teamSize,
      decisionWindow,
      runwayPressure: String(body?.constraints?.runwayPressure ?? "").trim(),
      preferredDomains: String(body?.constraints?.preferredDomains ?? "").trim(),
      avoidDomains: String(body?.constraints?.avoidDomains ?? "").trim(),
      teamStrengths: String(body?.constraints?.teamStrengths ?? "").trim(),
    },
  });

  if (!task) {
    return NextResponse.json(
      {
        error: {
          code: "TASK_CREATE_FAILED",
          message: "Failed to create task.",
        },
      },
      { status: 500 },
    );
  }

  return NextResponse.json(
    {
      task: {
        id: task.id,
        status: task.status,
        theme: task.theme,
        goal: task.goal,
        createdAt: task.createdAt,
      },
      links: {
        statusUrl: `/api/tasks/${task.id}`,
        uiStatusUrl: `/tasks/${task.id}`,
      },
    },
    { status: 201 },
  );
}
