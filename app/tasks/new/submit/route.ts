import { redirect } from "next/navigation";
import { createTask } from "@/lib/task-store";

export async function POST(request: Request) {
  const formData = await request.formData();

  const theme = String(formData.get("theme") ?? "").trim();
  const goal = String(formData.get("goal") ?? "").trim();
  const teamSize = String(formData.get("teamSize") ?? "").trim();
  const decisionWindow = String(formData.get("decisionWindow") ?? "").trim();
  const runwayPressure = String(formData.get("runwayPressure") ?? "").trim();
  const preferredDomains = String(formData.get("preferredDomains") ?? "").trim();
  const avoidDomains = String(formData.get("avoidDomains") ?? "").trim();
  const teamStrengths = String(formData.get("teamStrengths") ?? "").trim();

  if (!theme || !goal || !teamSize || !decisionWindow) {
    redirect("/tasks/new");
  }

  const task = await createTask({
    theme,
    goal,
    constraints: {
      teamSize,
      decisionWindow,
      runwayPressure,
      preferredDomains,
      avoidDomains,
      teamStrengths,
    },
  });

  if (!task) {
    redirect("/tasks/new");
  }

  redirect(`/tasks/${task.id}`);
}
