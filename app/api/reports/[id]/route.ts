import { NextResponse } from "next/server";
import { getTask } from "@/lib/task-store";
import { getReportForTask } from "@/lib/report-store";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const task = await getTask(id);
  const report = await getReportForTask(id);

  if (!task || task.status !== "completed" || !report) {
    return NextResponse.json(
      {
        error: {
          code: "REPORT_NOT_FOUND",
          message: "Report not available for this task yet.",
        },
      },
      { status: 404 },
    );
  }

  return NextResponse.json({
    report: {
      id: report.id,
      taskId: task.id,
      theme: task.theme,
      executiveSummary: report.executiveSummary,
      top3: report.top3,
      comparisonSummary: report.comparisonSummary,
      evidenceSnapshots: report.representativeEvidence,
      openRisks: report.openRisks,
      nextActions: report.nextActions,
      fullReportMarkdown: report.fullReportMarkdown,
      createdAt: report.createdAt,
    },
  });
}
