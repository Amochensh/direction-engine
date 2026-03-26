import Link from "next/link";

export default function HomePage() {
  return (
    <main className="page-shell">
      <div className="page-frame">
        <header className="page-header">
          <div className="eyebrow">Direction Engine</div>
          <h1 className="page-title">给小团队做新方向判断的第一版骨架</h1>
          <p className="page-copy">
            当前仓库从 Slice 1 开始，只先跑通任务创建、异步状态页和最小历史页。
            先证明研究任务的交互骨架，再逐步接入真实信号和排序引擎。
          </p>
        </header>
        <section className="content-grid">
          <div className="panel">
            <h2>当前包含</h2>
            <ul className="list">
              <li>新建研究任务页</li>
              <li>异步任务状态页</li>
              <li>历史任务页</li>
              <li>本地模拟任务推进</li>
            </ul>
          </div>
          <div className="panel">
            <h2>开始</h2>
            <div className="button-row">
              <Link className="button button-primary" href="/tasks/new">
                新建研究任务
              </Link>
              <Link className="button button-secondary" href="/tasks">
                查看历史任务
              </Link>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

