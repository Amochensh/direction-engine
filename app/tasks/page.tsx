import Link from "next/link";
import { listTasks } from "@/lib/task-store";

export default async function TasksPage() {
  const tasks = await listTasks();

  return (
    <main className="page-shell">
      <div className="page-frame">
        <header className="page-header">
          <div className="eyebrow">History</div>
          <h1 className="page-title">历史任务</h1>
          <p className="page-copy">当前只实现轻量历史列表，用来恢复状态和打开旧任务。</p>
        </header>
        <section className="content-grid">
          <div className="button-row">
            <Link className="button button-primary" href="/tasks/new">
              新建任务
            </Link>
          </div>
          <div className="panel">
            <h2>任务列表</h2>
            {tasks.length === 0 ? (
              <p className="page-copy">还没有任务。先创建一条研究任务。</p>
            ) : (
              <div className="form-grid">
                {tasks.map((task) => (
                  <div key={task.id} className="panel">
                    <h3>{task.theme}</h3>
                    <p className="page-copy">{task.goal}</p>
                    <div className="meta-grid">
                      <div className="meta-item">
                        <span className="meta-label">状态</span>
                        <strong>{task.currentStepLabel}</strong>
                      </div>
                      <div className="meta-item">
                        <span className="meta-label">创建时间</span>
                        <strong>{task.createdAt}</strong>
                      </div>
                      <div className="meta-item">
                        <span className="meta-label">推荐方向</span>
                        <strong>{task.reportSummary.recommendedDirection ?? "—"}</strong>
                      </div>
                    </div>
                    <div className="button-row" style={{ marginTop: 14 }}>
                      <Link className="button button-secondary" href={`/tasks/${task.id}`}>
                        查看任务
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
