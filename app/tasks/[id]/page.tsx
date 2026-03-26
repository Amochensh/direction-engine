import Link from "next/link";
import { getTask } from "@/lib/task-store";

type TaskPageProps = {
  params: Promise<{ id: string }>;
};

export default async function TaskPage({ params }: TaskPageProps) {
  const { id } = await params;
  const task = await getTask(id);

  if (!task) {
    return (
      <main className="page-shell">
        <div className="page-frame">
          <header className="page-header">
            <div className="eyebrow">Task Not Found</div>
            <h1 className="page-title">没有找到这个任务</h1>
            <p className="page-copy">这个任务可能还没创建成功，或者已经不存在。</p>
          </header>
          <section className="content-grid">
            <div className="button-row">
              <Link className="button button-primary" href="/tasks/new">
                新建任务
              </Link>
              <Link className="button button-secondary" href="/tasks">
                返回历史任务
              </Link>
            </div>
          </section>
        </div>
      </main>
    );
  }

  const canViewReport = task.status === "completed";

  return (
    <main className="page-shell">
      <div className="page-frame">
        <header className="page-header">
          <div className="eyebrow">Task Status</div>
          <h1 className="page-title">{task.theme}</h1>
          <p className="page-copy">{task.goal}</p>
        </header>
        <section className="content-grid">
          <div className="panel">
            <h2>当前状态</h2>
            <div className="status-badge">{task.currentStepLabel}</div>
            <div className="meta-grid" style={{ marginTop: 20 }}>
              <div className="meta-item">
                <span className="meta-label">状态值</span>
                <strong>{task.status}</strong>
              </div>
              <div className="meta-item">
                <span className="meta-label">创建时间</span>
                <strong>{task.createdAt}</strong>
              </div>
              <div className="meta-item">
                <span className="meta-label">更新时间</span>
                <strong>{task.updatedAt}</strong>
              </div>
              <div className="meta-item">
                <span className="meta-label">重试次数</span>
                <strong>{task.retryCount}</strong>
              </div>
              <div className="meta-item">
                <span className="meta-label">源 Provider</span>
                <strong>{task.sourceSummary.provider ?? "未启动"}</strong>
              </div>
              <div className="meta-item">
                <span className="meta-label">已抓取原始信号</span>
                <strong>{task.sourceSummary.rawSignalCount}</strong>
              </div>
              <div className="meta-item">
                <span className="meta-label">已归一化信号</span>
                <strong>{task.sourceSummary.normalizedSignalCount}</strong>
              </div>
              <div className="meta-item">
                <span className="meta-label">候选方向数</span>
                <strong>{task.rankingSummary.opportunityCount}</strong>
              </div>
              <div className="meta-item">
                <span className="meta-label">排序状态</span>
                <strong>{task.rankingSummary.rankingStatus}</strong>
              </div>
              <div className="meta-item">
                <span className="meta-label">报告状态</span>
                <strong>{task.reportSummary.reportId ? "已生成" : "未生成"}</strong>
              </div>
            </div>
            {task.failureReason ? (
              <p style={{ color: "#8a1c1c", marginTop: 18 }}>
                失败原因：{task.failureReason}
              </p>
            ) : null}
            {task.sourceSummary.sources.length > 0 ? (
              <p style={{ marginTop: 18, color: "#6c6257" }}>
                当前已接触数据源：{task.sourceSummary.sources.join("、")}
              </p>
            ) : null}
            {task.sourceSummary.notes.length > 0 ? (
              <ul className="list" style={{ marginTop: 10 }}>
                {task.sourceSummary.notes.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            ) : null}
            {task.rankingSummary.topDirectionName ? (
              <p style={{ marginTop: 10, color: "#14532d" }}>
                当前首位方向：{task.rankingSummary.topDirectionName}
              </p>
            ) : null}
            {task.reportSummary.recommendedDirection ? (
              <p style={{ marginTop: 10, color: "#6c6257" }}>
                报告摘要：{task.reportSummary.recommendedDirection}
              </p>
            ) : null}
          </div>

          <div className="panel">
            <h2>下一步</h2>
            <div className="button-row">
              <Link className="button button-primary" href={`/tasks/${task.id}`}>
                刷新状态
              </Link>
              {canViewReport ? (
                <Link className="button button-secondary" href={`/reports/${task.id}`}>
                  查看报告
                </Link>
              ) : null}
              <Link className="button button-secondary" href="/tasks">
                返回历史任务
              </Link>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
