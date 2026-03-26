import Link from "next/link";

export default function NewTaskPage() {
  return (
    <main className="page-shell">
      <div className="page-frame">
        <header className="page-header">
          <div className="eyebrow">New Research Task</div>
          <h1 className="page-title">创建方向研究任务</h1>
          <p className="page-copy">
            这不是一次搜索请求，而是一次方向判断任务。输入主题和约束，系统会在后台启动研究流程。
          </p>
        </header>
        <section className="content-grid">
          <div className="panel">
            <form action="/tasks/new/submit" method="post" className="form-grid">
              <div className="field">
                <label htmlFor="theme">研究主题</label>
                <input id="theme" name="theme" required placeholder="例如：AI agent 协同" />
              </div>

              <div className="field">
                <label htmlFor="goal">你要解决什么决策</label>
                <textarea
                  id="goal"
                  name="goal"
                  required
                  placeholder="例如：我们下一步应该先做哪个方向？"
                />
              </div>

              <div className="field">
                <label htmlFor="teamSize">团队规模</label>
                <select id="teamSize" name="teamSize" required defaultValue="2-5人">
                  <option>1人</option>
                  <option>2-5人</option>
                  <option>6-10人</option>
                </select>
              </div>

              <div className="field">
                <label htmlFor="decisionWindow">决策时间窗口</label>
                <select
                  id="decisionWindow"
                  name="decisionWindow"
                  required
                  defaultValue="1个月内"
                >
                  <option>2周内</option>
                  <option>1个月内</option>
                  <option>3个月内</option>
                </select>
              </div>

              <div className="field">
                <label htmlFor="runwayPressure">现金流压力</label>
                <select id="runwayPressure" name="runwayPressure" defaultValue="高">
                  <option>高</option>
                  <option>中</option>
                  <option>低</option>
                </select>
              </div>

              <div className="field">
                <label htmlFor="preferredDomains">偏好的市场或方向</label>
                <input
                  id="preferredDomains"
                  name="preferredDomains"
                  placeholder="例如：B2B、AI tooling、教育"
                />
              </div>

              <div className="field">
                <label htmlFor="avoidDomains">明确不想做的方向</label>
                <input id="avoidDomains" name="avoidDomains" placeholder="例如：consumer social" />
              </div>

              <div className="field">
                <label htmlFor="teamStrengths">团队擅长什么</label>
                <input
                  id="teamStrengths"
                  name="teamStrengths"
                  placeholder="例如：工程、自动化、内容"
                />
              </div>

              <div className="button-row">
                <button className="button button-primary" type="submit">
                  开始生成研究任务
                </button>
                <Link className="button button-secondary" href="/tasks">
                  查看历史任务
                </Link>
              </div>
            </form>
          </div>
        </section>
      </div>
    </main>
  );
}

