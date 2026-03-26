import Link from "next/link";
import { getTask } from "@/lib/task-store";
import { getReportForTask } from "@/lib/report-store";

type ReportPageProps = {
  params: Promise<{ id: string }>;
};

export default async function ReportPage({ params }: ReportPageProps) {
  const { id } = await params;
  const task = await getTask(id);
  const report = await getReportForTask(id);

  if (!task || task.status !== "completed" || !report) {
    return (
      <main className="page-shell">
        <div className="page-frame">
          <header className="page-header">
            <div className="eyebrow">Report Unavailable</div>
            <h1 className="page-title">报告暂不可用</h1>
            <p className="page-copy">
              当前 Slice 1 只先跑通任务骨架。真实报告生成会在后续切片中接入。
            </p>
          </header>
          <section className="content-grid">
            <div className="button-row">
              <Link className="button button-primary" href="/tasks">
                返回历史任务
              </Link>
            </div>
          </section>
        </div>
      </main>
    );
  }

  return (
    <main className="page-shell">
      <div className="page-frame">
        <header className="page-header">
          <div className="eyebrow">Decision Report</div>
          <h1 className="page-title">{report.executiveSummary.recommendedDirection}</h1>
          <p className="page-copy">{report.executiveSummary.reason}</p>
        </header>
        <section className="content-grid">
          <div className="panel">
            <h2>执行摘要</h2>
            <p>
              <strong>研究主题：</strong>
              {task.theme}
            </p>
            <p>
              <strong>当前最大风险：</strong>
              {report.executiveSummary.topRisk}
            </p>
            <p>
              <strong>下一步建议：</strong>
              {report.executiveSummary.nextAction}
            </p>
          </div>

          <div className="panel">
            <h2>Top 3 排名</h2>
            <div className="form-grid">
              {report.top3.map((opportunity) => (
                <div key={opportunity.opportunityId} className="panel">
                  <h3>
                    #{opportunity.overallRank} {opportunity.opportunityName}
                  </h3>
                  <p className="page-copy">{opportunity.summary}</p>
                  <p>{opportunity.overallReason}</p>
                  <ul className="list">
                    {opportunity.dimensionScores.map((score) => (
                      <li key={`${opportunity.opportunityId}-${score.dimension}`}>
                        <strong>{score.dimension}</strong>：{score.scoreBand}（{score.reasonText}）
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>

          <div className="panel">
            <h2>为什么 A 高于 B</h2>
            {report.comparisonSummary.length === 0 ? (
              <p className="page-copy">当前没有足够的比较说明。</p>
            ) : (
              <ul className="list">
                {report.comparisonSummary.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
          </div>

          <div className="panel">
            <h2>代表性证据</h2>
            <div className="form-grid">
              {report.representativeEvidence.map((evidence) => (
                <div key={evidence.id} className="panel">
                  <p>
                    <strong>支撑维度：</strong>
                    {evidence.dimension}
                  </p>
                  <p>
                    <strong>来源：</strong>
                    {evidence.source}
                  </p>
                  <p>{evidence.excerptText}</p>
                  <p className="page-copy">{evidence.whyItMatters}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="panel">
            <h2>不确定性与下一步</h2>
            <ul className="list">
              {report.openRisks.map((risk) => (
                <li key={risk}>{risk}</li>
              ))}
            </ul>
            <h3 style={{ marginTop: 20 }}>建议动作</h3>
            <ul className="list">
              {report.nextActions.map((action) => (
                <li key={action}>{action}</li>
              ))}
            </ul>
          </div>

          <div className="panel">
            <h2>Markdown 报告全文</h2>
            <pre
              style={{
                whiteSpace: "pre-wrap",
                margin: 0,
                lineHeight: 1.6,
                color: "#4a433a",
              }}
            >
              {report.fullReportMarkdown}
            </pre>
          </div>
          <div className="button-row">
            <Link className="button button-primary" href="/tasks">
              返回历史任务
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
