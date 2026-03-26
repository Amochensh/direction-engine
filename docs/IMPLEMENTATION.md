# Implementation Spec V1: Direction Prioritization Engine

Created on 2026-03-26
Project: garrytan-gstack
Branch: main
Status: IN_PROGRESS
Source design doc: /Users/maochen/.gstack/projects/garrytan-gstack/maochen-main-design-20260326-104600.md

## Purpose
This document captures the implementation plan for V1 so work can resume cleanly after interruption. It is the execution artifact that follows the approved design doc.

## Product Definition
This product is not an information collection tool. It is a direction prioritization system for small teams.

Its job is to:
- collect public signals from a small number of sources
- generate candidate directions
- rank those directions
- produce a Top 3 report with evidence chain and explicit recommendation

## Target User
First wedge only:
- 2 to 5 person AI-native team
- limited cash runway
- must choose a new direction within 1 to 3 months

## V1 Scope
Included:
- user creates a research task
- user provides theme and constraints
- async task execution
- fetch public signals from Reddit + X
- normalize signals
- synthesize candidate opportunities
- rank opportunities using explicit dimensions
- generate report
- persist evidence snapshots
- show task status, report page, history page

Excluded:
- continuous monitoring
- more than two public sources
- custom weighting UI
- collaboration/workspace features
- outreach/CRM flows
- black-box scoring
- auto-execution of validation actions

## Locked Engineering Decisions
The following decisions are already made and should be treated as fixed unless explicitly reopened:

1. **1A — Batch task architecture**
   The system fetches public signals on demand after the user submits a task. No continuous monitoring in V1.

2. **2A — Explicit ranking dimensions**
   V1 uses explicit dimensions with visible reasons and evidence, not a black-box total score model.

3. **3B — Semi-structured input**
   Users do not need to provide a full candidate list. They must provide theme/focus and constraints. The system expands candidate directions.

4. **4A — Fixed evaluation set from day one**
   V1 must include a small regression/evaluation set so ranking quality can be tracked over time.

5. **5A — Evidence snapshots are mandatory**
   A report cannot be considered complete unless the evidence used for ranking is saved.

6. **6A — Async job flow**
   V1 uses async processing plus a status page, not a long synchronous request.

## Current Working Order
We agreed to complete the implementation planning in this order:

1. Page and user flow
2. API specification
3. Database structure
4. Async task pipeline
5. Ranking engine I/O
6. Report structure
7. Test plan
8. Implementation slices

## Progress Marker
Completed:
- Step 1: Page and user flow
- Step 2: API specification
- Step 3: Database structure
- Step 4: Async task pipeline
- Step 5: Ranking engine I/O
- Step 6: Report structure
- Step 7: Test plan
- Step 8: Implementation slices

Next:
- Ready for repository setup or code implementation

## Step 1: Page and User Flow
V1 uses only four pages.

### Page 1: New Research Task
Route suggestion:
- /tasks/new

Purpose:
- user creates a new direction research task

Required fields:
- research topic
- decision goal
- team size
- decision window
- cash/runway pressure
- preferred domains
- avoided directions
- team strengths

Minimum required fields:
- research topic
- decision goal
- team size
- decision window

Primary action:
- start research task

Expected behavior:
- create ResearchTask
- return task id
- redirect to task status page

### Page 2: Task Status
Route suggestion:
- /tasks/:id

Purpose:
- show async progress transparently

Visible states:
- queued
- running
- fetching_sources
- normalizing_signals
- synthesizing_opportunities
- ranking
- generating_report
- completed
- failed

User-visible behavior:
- show current state
- show current step in plain language
- show updated timestamps
- show failure reason if failed

Actions:
- refresh status
- retry if failed
- view report if completed
- return to edit task if needed

### Page 3: Decision Report
Route suggestion:
- /reports/:id

Purpose:
- deliver the core product value

Report sections:
- executive summary
- Top 3 ranked directions
- evidence by direction
- ranking comparison (why A > B)
- open risks / uncertainty
- next 2-week validation actions

Each direction must show:
- short summary
- dimension-by-dimension judgment
- supporting evidence
- why it earned its rank

### Page 4: History
Route suggestion:
- /tasks

Purpose:
- browse prior task runs and reports

List fields:
- research topic
- created time
- current status
- recommended direction summary

Actions:
- open task status
- open report
- rerun similar task later

## End-to-End User Flows

### Success Flow
- user opens new task page
- submits task
- lands on status page
- waits while async task runs
- task completes
- user opens report page

### Failure Flow
- user submits task
- task fails during fetch/normalize/report stage
- status page shows failure reason
- user retries or edits and resubmits

### History Flow
- user opens history
- views old tasks
- reopens completed reports

## Interaction Principles
- the user submits a decision task, not a search query
- status must always be transparent
- report must show recommendation before raw evidence
- V1 history is lightweight; no workspace complexity

## Open Questions Still Pending
These are not yet resolved and should be addressed in later steps:
- task queue implementation details
- exact ranking dimensions and rubric
- exact X/Reddit fetch strategy
- report UI structure details
- evaluation set format

## Recovery Instructions
If work resumes in a new session or with a new agent:
1. Read the source design doc listed at the top.
2. Read this implementation spec.
3. Resume at “Step 2: API specification”.
4. Do not reopen locked decisions unless explicitly instructed.

## Next Step
Continue with:
- Step 4: Async task pipeline

## Step 2: API Specification

This section defines the minimum V1 API surface. The goal is not to expose every
internal object. The goal is to support the 4 V1 pages cleanly:
- new task page
- task status page
- report page
- history page

### API Design Principles
- The user creates a **research task**, not a search query.
- Task creation is fast; heavy work happens asynchronously.
- The frontend polls task status instead of waiting on one long request.
- A completed task must be able to resolve to a report.
- API responses should be readable by both UI code and future workers/services.

### Resource Model
Primary public resources:
- `ResearchTask`
- `DecisionReport`

Internal resources that should NOT need first-class public APIs in V1:
- `RawSignal`
- `Opportunity`
- `RankingScore`
- `EvidenceSnapshot`

Those internal resources should be returned only through the report payload.

### 1. Create Research Task

**Endpoint**
- `POST /api/tasks`

**Purpose**
- Create a new async research task from user input.

**Request body**
```json
{
  "theme": "AI agent collaboration",
  "goal": "Help us decide which direction to pursue next",
  "constraints": {
    "team_size": "2-5",
    "decision_window": "1 month",
    "runway_pressure": "high",
    "preferred_domains": ["B2B", "AI tooling"],
    "avoid_domains": ["consumer social"],
    "team_strengths": ["engineering", "automation"]
  },
  "context": {
    "existing_business": "optional string",
    "current_hypotheses": ["optional", "array"]
  }
}
```

**Validation rules**
- `theme` required
- `goal` required
- `constraints.team_size` required
- `constraints.decision_window` required
- all free text fields trimmed
- reject empty string values for required fields

**Success response**
`201 Created`

```json
{
  "task": {
    "id": "task_123",
    "status": "queued",
    "theme": "AI agent collaboration",
    "goal": "Help us decide which direction to pursue next",
    "created_at": "2026-03-26T11:40:00Z"
  },
  "links": {
    "status_url": "/api/tasks/task_123",
    "ui_status_url": "/tasks/task_123"
  }
}
```

**Failure responses**
- `400 Bad Request` for invalid payload
- `422 Unprocessable Entity` for missing required semantic fields

---

### 2. Get Task Status

**Endpoint**
- `GET /api/tasks/:id`

**Purpose**
- Return the current task state for the status page.

**Success response**
```json
{
  "task": {
    "id": "task_123",
    "theme": "AI agent collaboration",
    "goal": "Help us decide which direction to pursue next",
    "status": "ranking",
    "current_step_label": "正在对候选方向排序",
    "failure_reason": null,
    "created_at": "2026-03-26T11:40:00Z",
    "started_at": "2026-03-26T11:40:03Z",
    "updated_at": "2026-03-26T11:41:14Z",
    "completed_at": null
  },
  "progress": {
    "step_index": 5,
    "step_total": 7
  },
  "links": {
    "report_url": null,
    "retry_url": null
  }
}
```

**When completed**
```json
{
  "task": {
    "id": "task_123",
    "status": "completed",
    "current_step_label": "报告已生成",
    "failure_reason": null,
    "completed_at": "2026-03-26T11:42:09Z"
  },
  "progress": {
    "step_index": 7,
    "step_total": 7
  },
  "links": {
    "report_url": "/api/reports/report_456",
    "ui_report_url": "/reports/report_456",
    "retry_url": null
  }
}
```

**When failed**
```json
{
  "task": {
    "id": "task_123",
    "status": "failed",
    "current_step_label": "任务失败",
    "failure_reason": "Unable to fetch enough public signals from Reddit and X",
    "completed_at": "2026-03-26T11:41:52Z"
  },
  "links": {
    "report_url": null,
    "retry_url": "/api/tasks/task_123/retry"
  }
}
```

**Failure responses**
- `404 Not Found`

---

### 3. Retry Failed Task

**Endpoint**
- `POST /api/tasks/:id/retry`

**Purpose**
- Retry a failed task without forcing the user to recreate it manually.

**Rules**
- only allowed when `status = failed`
- should increment `retry_count`
- should reset status back to `queued`

**Success response**
```json
{
  "task": {
    "id": "task_123",
    "status": "queued",
    "retry_count": 1
  },
  "links": {
    "status_url": "/api/tasks/task_123"
  }
}
```

**Failure responses**
- `404 Not Found`
- `409 Conflict` if task is not retryable

---

### 4. List Task History

**Endpoint**
- `GET /api/tasks`

**Purpose**
- Power the lightweight history page.

**Query parameters**
- `status` optional
- `page` optional
- `page_size` optional

**Success response**
```json
{
  "tasks": [
    {
      "id": "task_123",
      "theme": "AI agent collaboration",
      "status": "completed",
      "recommended_direction_summary": "Agent workflow coordination for small teams",
      "created_at": "2026-03-26T11:40:00Z",
      "report_id": "report_456"
    }
  ],
  "pagination": {
    "page": 1,
    "page_size": 20,
    "total": 1
  }
}
```

---

### 5. Get Decision Report

**Endpoint**
- `GET /api/reports/:id`

**Purpose**
- Return the full report payload for the report page.

**Success response**
```json
{
  "report": {
    "id": "report_456",
    "task_id": "task_123",
    "theme": "AI agent collaboration",
    "recommended_direction": {
      "name": "Agent workflow coordination layer",
      "summary": "A system that helps teams coordinate multiple agent workflows",
      "why_now": "Strong repeated pain signals, plausible monetization, and strong team fit"
    },
    "top_3": [
      {
        "rank": 1,
        "name": "Agent workflow coordination layer",
        "summary": "A coordination layer for agent-based work",
        "dimensions": [
          {
            "name": "需求强度",
            "score_band": "high",
            "reason": "Repeated signals from public discussions show workflow pain",
            "evidence_count": 3
          }
        ]
      },
      {
        "rank": 2,
        "name": "Vertical AI content workflow",
        "summary": "Tooling for repeatable content generation workflows",
        "dimensions": []
      },
      {
        "rank": 3,
        "name": "AI evaluation operations",
        "summary": "Tooling to evaluate and compare agent outputs",
        "dimensions": []
      }
    ],
    "comparison_summary": [
      "Rank 1 beats Rank 2 on distribution reachability and team fit",
      "Rank 2 beats Rank 3 on repeated signal volume"
    ],
    "open_risks": [
      "Willingness to pay is still inferred, not directly verified"
    ],
    "next_actions": [
      "Interview 3 teams running multi-agent workflows",
      "Test one landing page for ranked direction #1"
    ],
    "created_at": "2026-03-26T11:42:09Z"
  }
}
```

**Failure responses**
- `404 Not Found`

---

### 6. Report Evidence Detail

V1 has two acceptable designs:

#### Option A: Inline evidence in report response
Simpler V1 choice. Evidence is returned inside `GET /api/reports/:id`.

#### Option B: Separate evidence endpoint
Better if the report page becomes too large.

**Endpoint**
- `GET /api/reports/:id/evidence`

**Success response**
```json
{
  "evidence": [
    {
      "opportunity_name": "Agent workflow coordination layer",
      "dimension": "需求强度",
      "source": "reddit",
      "source_url": "https://reddit.example/post/1",
      "excerpt_text": "We keep losing time coordinating multiple agent runs",
      "why_it_matters": "Direct pain statement tied to workflow coordination"
    }
  ]
}
```

Recommendation:
- Start with **Option A** unless response size becomes a real issue.

---

### API Status Mapping For UI

Backend status → frontend text:

- `queued` → `任务已创建，等待开始`
- `running` → `任务开始执行`
- `fetching_sources` → `正在抓取公开信号`
- `normalizing_signals` → `正在整理和统一信息`
- `synthesizing_opportunities` → `正在归纳候选方向`
- `ranking` → `正在对候选方向排序`
- `generating_report` → `正在生成决策报告`
- `completed` → `报告已生成`
- `failed` → `任务失败`

---

### API Errors

V1 should standardize error payloads:

```json
{
  "error": {
    "code": "TASK_NOT_RETRYABLE",
    "message": "This task cannot be retried unless it has failed."
  }
}
```

Suggested error codes:
- `INVALID_REQUEST`
- `MISSING_REQUIRED_FIELD`
- `TASK_NOT_FOUND`
- `TASK_NOT_RETRYABLE`
- `REPORT_NOT_FOUND`

---

### API Decisions Locked By This Step
- Task creation is a `POST /api/tasks`
- Heavy work is async and polled via `GET /api/tasks/:id`
- Reports are first-class resources
- Retry is explicit
- Internal signal/opportunity objects are not public APIs in V1

### Next Step
Continue with:
- Step 3: Database structure

## Step 3: Database Structure

This section defines the minimum persistent data model for V1. The database exists
to support 4 things only:
- the 4 V1 pages
- the async task lifecycle
- the Top 3 ranked report
- evidence traceability

### Database Principles
- Everything centers on a `ResearchTask`.
- Raw signals and final conclusions must both be stored.
- Evidence must be traceable back to a reportable judgment.
- Do not introduce team/workspace/versioning complexity in V1.

### Core Tables

#### 1. `research_tasks`
Purpose:
- record one user-submitted direction research task

Suggested columns:
- `id`
- `user_id`
- `theme`
- `goal`
- `constraints_json`
- `status`
- `failure_reason`
- `retry_count`
- `created_at`
- `started_at`
- `completed_at`
- `updated_at`

Important decision:
- V1 stores constraints as `constraints_json`, not fully normalized columns

#### 2. `raw_signals`
Purpose:
- store the original public signals collected from Reddit and X

Suggested columns:
- `id`
- `research_task_id`
- `source`
- `source_item_id`
- `source_url`
- `author_handle`
- `title_or_headline`
- `body_text`
- `comment_excerpt`
- `engagement_json`
- `collected_at`
- `normalized_status`
- `created_at`

Important decision:
- V1 stores as much original text as possible, not just summaries

#### 3. `opportunities`
Purpose:
- store synthesized candidate directions derived from the collected signals

Suggested columns:
- `id`
- `research_task_id`
- `name`
- `summary`
- `cluster_key`
- `status`
- `created_at`

#### 4. `ranking_scores`
Purpose:
- store the ranking judgment for each opportunity on each dimension

Suggested columns:
- `id`
- `research_task_id`
- `opportunity_id`
- `dimension`
- `score_band`
- `score_value`
- `reason_text`
- `created_at`

Important decision:
- V1 stores both a human-readable band and a machine-friendly value

#### 5. `evidence_snapshots`
Purpose:
- store the concrete evidence used to support a ranking judgment

Suggested columns:
- `id`
- `research_task_id`
- `opportunity_id`
- `ranking_score_id`
- `source`
- `source_url`
- `excerpt_text`
- `why_it_matters`
- `created_at`

Important decision:
- V1 links evidence to specific ranking judgments when possible

#### 6. `decision_reports`
Purpose:
- store the final user-facing report

Suggested columns:
- `id`
- `research_task_id`
- `recommended_opportunity_id`
- `top_3_json`
- `comparison_summary`
- `open_risks_json`
- `next_actions_json`
- `full_report_markdown`
- `created_at`

Important decision:
- V1 stores both structured report fragments and a full rendered report body

### Relationship Overview
```text
ResearchTask
  ├── RawSignal[]
  ├── Opportunity[]
  │     ├── RankingScore[]
  │     │     └── EvidenceSnapshot[]
  │     └── EvidenceSnapshot[]
  └── DecisionReport
```

### Suggested Indexes

#### `research_tasks`
- `(user_id, created_at desc)`
- `(status)`
- `(created_at desc)`

#### `raw_signals`
- `(research_task_id)`
- `(source)`
- `(source_item_id)`
- `(research_task_id, source)`

#### `opportunities`
- `(research_task_id)`
- `(cluster_key)`

#### `ranking_scores`
- `(research_task_id)`
- `(opportunity_id)`
- `(opportunity_id, dimension)`

#### `evidence_snapshots`
- `(research_task_id)`
- `(opportunity_id)`
- `(ranking_score_id)`

#### `decision_reports`
- `(research_task_id)`
- `(recommended_opportunity_id)`

### Database Decisions Locked By This Step
- `constraints` remain JSON in V1
- raw signal text is preserved as fully as practical
- ranking is stored per-dimension, not only as a final rank
- evidence snapshots are first-class persisted objects
- report payload is stored both structurally and as a full rendered body

### Next Step
Continue with:
- Step 4: Async task pipeline

## Step 4: Async Task Pipeline

This section defines how one `ResearchTask` moves from creation to a completed
report. The purpose is to make the system recoverable, debuggable, and boring.

### High-Level Pipeline
```text
POST /api/tasks
  ↓
ResearchTask(status=queued)
  ↓
Worker picks task
  ↓
Interpret task
  ↓
Fetch source signals
  ↓
Normalize signals
  ↓
Synthesize candidate opportunities
  ↓
Rank opportunities
  ↓
Generate report
  ↓
Persist report + evidence
  ↓
Mark task completed
```

### Status Transitions

Canonical transition path:

```text
queued
  → running
  → fetching_sources
  → normalizing_signals
  → synthesizing_opportunities
  → ranking
  → generating_report
  → completed
```

Failure path:

```text
queued / running / any step
  → failed
```

### Stage Definitions

#### Stage 1: `queued`
Meaning:
- task exists but work has not started

Input:
- validated user request payload

Output:
- persisted `research_tasks` row

Failure policy:
- should almost never fail after task creation

#### Stage 2: `running`
Meaning:
- worker has claimed the task

Input:
- `ResearchTask`

Output:
- task marked as in progress

Failure policy:
- if worker cannot initialize, task moves to `failed`

#### Stage 3: `fetching_sources`
Meaning:
- system is retrieving public signals from Reddit and X

Input:
- interpreted task intent
- source search plan

Output:
- `raw_signals`

Failure policy:
- if both sources fail completely → `failed`
- if one source fails but the other succeeds with usable volume → continue, but record partial-source note for the report

#### Stage 4: `normalizing_signals`
Meaning:
- source-specific payloads are transformed into a common schema

Input:
- `raw_signals`

Output:
- normalized signal representations ready for synthesis

Failure policy:
- if zero usable normalized signals remain → `failed`
- if some signals fail normalization → continue with surviving signals and record count

#### Stage 5: `synthesizing_opportunities`
Meaning:
- normalized signals are grouped into candidate directions

Input:
- normalized signals

Output:
- `opportunities`

Failure policy:
- if no coherent opportunities can be formed → `failed`
- if too many thin opportunities appear → merge aggressively and continue

#### Stage 6: `ranking`
Meaning:
- each opportunity is evaluated on explicit dimensions

Input:
- `opportunities`
- ranking rubric

Output:
- `ranking_scores`
- preliminary ranked list

Failure policy:
- if an opportunity cannot be scored on enough dimensions, it can be dropped
- if no opportunity has enough evidence to rank, task should fail or complete with explicit `insufficient evidence`; this exact threshold remains an open product decision

#### Stage 7: `generating_report`
Meaning:
- final report payload and explanation are assembled

Input:
- ranked opportunities
- evidence selections

Output:
- `decision_reports`
- `evidence_snapshots`

Failure policy:
- report generation cannot complete without evidence snapshots
- if report body exists but evidence persistence fails, task is not `completed`

#### Stage 8: `completed`
Meaning:
- report is ready for user consumption

Completion requirements:
- `decision_reports` row exists
- Top 3 payload exists
- evidence snapshots exist
- `completed_at` is set

#### Stage 9: `failed`
Meaning:
- task did not produce a valid result

Required fields:
- `failure_reason`
- `updated_at`

Retryability:
- failures should be retryable unless the request itself is invalid

### Worker Responsibilities

The worker owns:
- claiming queued tasks
- advancing status safely
- writing intermediate artifacts
- failing loudly with a human-readable reason

The worker does NOT own:
- long-lived monitoring
- user-facing ranking interpretation
- task history rendering

### Retry Rules

Allowed retries:
- source fetch failures
- transient normalization failures
- transient report generation failures

Not worth retrying automatically:
- invalid input semantics
- zero usable signals after repeated attempts
- unrecoverable schema mismatches

V1 recommendation:
- manual retry via `POST /api/tasks/:id/retry`
- no auto-retry storm logic in V1

### Partial Success Rule

V1 should allow one-source partial success if:
- one source returns enough signals
- the report clearly states limited evidence scope

V1 should not allow “fake complete” success if:
- there is no evidence chain
- there are no ranked opportunities
- the ranking comparison cannot explain why A > B

### Operational Logging

At minimum, each stage should log:
- task id
- stage name
- start time
- end time
- outcome
- failure reason when relevant

This does not need a dedicated V1 database table. Application logs are enough for now.

### Async Pipeline Decisions Locked By This Step
- one task maps to one report attempt
- the worker advances through explicit stages
- partial-source success is allowed
- evidence persistence is required before completion
- retries are manual in V1, not fully automatic

### Next Step
Continue with:
- Step 5: Ranking engine I/O

## Step 5: Ranking Engine I/O

This section defines what the ranking engine consumes and what it must emit. The
ranking engine is the core judgment module of the product. It does not fetch data,
render pages, or manage task state. It converts candidate directions plus evidence
into a defendable ranking.

### Ranking Engine Responsibilities
The ranking engine is responsible for:
- evaluating candidate directions on explicit dimensions
- producing a ranked order
- generating dimension-level reasons
- supporting “why A > B” comparisons
- signaling when evidence is insufficient

The ranking engine is NOT responsible for:
- source fetching
- raw source normalization
- task queue management
- final UI rendering

### Input Contract

The engine consumes two classes of inputs:

#### 1. Task context
```json
{
  "task_context": {
    "theme": "AI agent collaboration",
    "goal": "Find the next direction for a small AI team",
    "constraints": {
      "team_size": "2-5",
      "decision_window": "1 month",
      "runway_pressure": "high",
      "preferred_domains": ["B2B", "AI tooling"],
      "avoid_domains": ["consumer social"],
      "team_strengths": ["engineering", "automation"]
    }
  }
}
```

#### 2. Candidate opportunities with attached signals
```json
{
  "opportunities": [
    {
      "id": "opp_1",
      "name": "Agent workflow coordination layer",
      "summary": "A coordination layer for teams running multiple agent workflows",
      "signals": [
        {
          "source": "reddit",
          "excerpt_text": "We keep losing time coordinating multiple agent runs",
          "engagement": {
            "likes": 120,
            "comments": 35
          }
        }
      ]
    }
  ]
}
```

### Ranking Dimensions
V1 uses 5 fixed explicit dimensions:
- `需求强度`
- `信号重复度`
- `变现可能性`
- `分发可达性`
- `团队适配度`

These dimensions are fixed for V1. No custom weighting UI.

### Dimension Output Shape
Each dimension output should follow this structure:
```json
{
  "dimension": "需求强度",
  "score_band": "high",
  "score_value": 0.84,
  "reason_text": "Repeated signals describe painful workflow coordination issues",
  "evidence_ids": ["ev_1", "ev_2"]
}
```

Important locked decision:
- V1 preserves both `score_band` and `score_value`

### Opportunity Ranking Output Shape
Each ranked opportunity should follow this structure:
```json
{
  "opportunity_id": "opp_1",
  "opportunity_name": "Agent workflow coordination layer",
  "dimension_scores": [
    {
      "dimension": "需求强度",
      "score_band": "high",
      "score_value": 0.84,
      "reason_text": "Signals repeatedly describe painful workflow coordination issues",
      "evidence_ids": ["ev_1", "ev_2"]
    }
  ],
  "overall_rank": 1,
  "overall_reason": "This direction ranks first because demand signals are strong, repeated, and well matched to the team's strengths."
}
```

### Full Engine Output
The engine should return a package shaped like:
```json
{
  "ranked_opportunities": [
    {
      "opportunity_id": "opp_1",
      "overall_rank": 1,
      "overall_reason": "...",
      "dimension_scores": []
    },
    {
      "opportunity_id": "opp_2",
      "overall_rank": 2,
      "overall_reason": "...",
      "dimension_scores": []
    }
  ],
  "comparison_summary": [
    "opp_1 beats opp_2 because demand intensity and team fit are stronger"
  ],
  "ranking_status": "rankable",
  "insufficient_evidence": false
}
```

### Ranking Status
V1 should support 3 ranking statuses:
- `rankable`
- `rankable_with_limits`
- `not_rankable`

This allows the engine to avoid pretending certainty when signal quality is weak.

### Core Rules
- The engine must not emit a final rank without dimension-level reasons.
- The engine must not emit dimension judgments without evidence ids.
- The engine must support pairwise explanation for why one direction beats another.
- The UI shows only Top 3, but the system should preserve scores for all candidate directions.
- If evidence is too weak, the engine must emit a degraded state, not fake confidence.

### Evidence Sufficiency Modes

#### 1. `rankable`
- enough signals
- enough evidence
- normal Top 3 output

#### 2. `rankable_with_limits`
- some ranking is possible
- but weak evidence exists for at least one important dimension
- report must surface uncertainty clearly

#### 3. `not_rankable`
- not enough repeated signal
- too much ambiguity
- no defensible ranking possible

Example degraded output:
```json
{
  "ranked_opportunities": [],
  "comparison_summary": [],
  "ranking_status": "not_rankable",
  "insufficient_evidence": true,
  "insufficient_reason": "Not enough repeated public signal to produce a defensible ranking"
}
```

### Ranking Decisions Locked By This Step
- preserve both `score_band` and `score_value`
- store full scoring records for all candidate directions, not just Top 3
- support `ranking_status`
- expose pairwise ranking explanation

### Next Step
Continue with:
- Step 6: Report structure

## Step 6: Report Structure

This section defines the final user-facing output shape. The report is not a raw
research dump. It is a direction prioritization memo that must help a team act.

### Report Role
The report must answer:
1. What should we do first?
2. Why is it ranked first?
3. Why should we not do the other options first?
4. What evidence supports that judgment?
5. What remains uncertain?
6. What should we validate next?

If the report cannot answer those questions, it is not a valid product output.

### V1 Report Sections

#### 1. Executive Summary
Must include:
- recommended direction
- one-line reason
- current top risk
- immediate next action

Example shape:
```json
{
  "recommended_direction": "Agent workflow coordination layer",
  "reason": "Strong repeated pain signals and strong team fit",
  "top_risk": "Willingness to pay is still inferred rather than directly validated",
  "next_action": "Validate with 3 team interviews and one landing page"
}
```

Locked decision:
- V1 reports show conclusions before raw evidence

#### 2. Top 3 Ranking
Each ranked direction must show:
- rank
- name
- one-line summary
- why it sits at that rank

#### 3. Dimension Analysis By Direction
For each ranked direction, show the 5 fixed dimensions:
- `需求强度`
- `信号重复度`
- `变现可能性`
- `分发可达性`
- `团队适配度`

Each dimension must show:
- judgment
- reason
- supporting evidence count or representative evidence

#### 4. Why A > B
The report must explicitly compare neighboring ranks.
It is not enough to show three isolated summaries. The report must state why the
higher-ranked direction beats the next one.

#### 5. Evidence Snapshots
Evidence should be visible in the report, but not as a giant wall of source data.

Locked decision:
- V1 shows representative evidence by default
- full evidence can live behind expandable UI or a secondary section

Each evidence block should show:
- source
- source URL
- excerpt
- supported dimension
- why it matters

#### 6. Uncertainty And Next Actions
The report must end with:
- current uncertainty
- what is still not proven
- recommended next 1 to 2 week validation actions

### Report Payload Structure
V1 should preserve a structured report object like:
```json
{
  "executive_summary": {
    "recommended_direction": "...",
    "reason": "...",
    "top_risk": "...",
    "next_action": "..."
  },
  "top_3": [],
  "dimension_analysis": [],
  "comparison_summary": [],
  "evidence_snapshots": [],
  "open_risks": [],
  "next_actions": []
}
```

This is in addition to any final rendered markdown/body field.

### Report Constraints
- no evidence snapshots → not a valid completed report
- no “why A > B” explanation → not a valid completed report
- no uncertainty section → weak report, should not pass V1 quality bar
- only Top 3 should be shown in the main report

### What V1 Report Should NOT Include
- full raw post dumps
- every collected signal by default
- dashboard-style all-data exploration
- complex charts as a dependency for understanding the conclusion
- product roadmap generation
- business plan generation

### Report Decisions Locked By This Step
- show conclusion before evidence
- show representative evidence by default, not all evidence expanded
- preserve a structured report payload
- require explicit comparison logic and uncertainty

### Next Step
Continue with:
- Step 7: Test plan

## Step 7: Test Plan

This section defines the minimum V1 test strategy. The product does not sell source
fetching. It sells ranking quality plus evidence-backed decision support. So the
test plan must cover both engineering correctness and judgment-output stability.

### Test Strategy Principles
- Test the task lifecycle, not just isolated functions.
- Test output structure separately from output quality.
- Preserve a fixed evaluation set from day one.
- Never trust a “completed” report unless it includes evidence snapshots.
- Ranking regressions matter more than pretty UI regressions in V1.

### Test Layers

V1 should have 5 test layers:

#### Layer 1: Request and validation tests
Goal:
- ensure task creation works and invalid requests are rejected correctly

Must cover:
- valid task payload creates `queued` task
- missing required fields return validation errors
- empty strings on required fields are rejected
- retry endpoint rejects non-failed tasks

#### Layer 2: Task lifecycle tests
Goal:
- ensure async state transitions are safe and understandable

Must cover:
- `queued → running`
- `running → fetching_sources`
- full successful path to `completed`
- failure path to `failed`
- retry path from `failed → queued`
- `completed` cannot be reached without report persistence
- `completed` cannot be reached without evidence snapshots

#### Layer 3: Source normalization tests
Goal:
- ensure Reddit and X payloads produce a common internal shape

Must cover:
- Reddit sample payload → normalized signal
- X sample payload → normalized signal
- missing optional fields do not crash normalization
- malformed source payloads fail cleanly

#### Layer 4: Ranking output structure tests
Goal:
- ensure the engine always emits a usable report structure

Must cover:
- output contains Top 3 or fewer
- each ranked direction has 5 dimensions or explicit explanation for missing dimensions
- each dimension has `score_band`
- each dimension has `score_value`
- each dimension has `reason_text`
- each dimension has evidence references
- report includes comparison logic
- report includes uncertainty / next actions

#### Layer 5: Fixed evaluation set
Goal:
- detect ranking regressions over time

This is the most important non-CRUD test layer.

### Fixed Evaluation Set

V1 must include at least 5 to 10 fixed research scenarios.

Each scenario should include:
- task input
- mocked or frozen source signals
- expected report shape
- expected comparison behavior
- human evaluation rubric

Each scenario should be stored as a durable test fixture, not regenerated on the fly.

Suggested fixture shape:
```json
{
  "name": "small-team-agent-direction",
  "task_input": {
    "theme": "AI agent collaboration",
    "goal": "Find next direction",
    "constraints": {
      "team_size": "2-5",
      "decision_window": "1 month",
      "runway_pressure": "high"
    }
  },
  "source_signals": {
    "reddit": [],
    "x": []
  },
  "expected": {
    "ranking_status": "rankable",
    "top_3_count_max": 3,
    "must_include_sections": [
      "executive_summary",
      "comparison_summary",
      "evidence_snapshots",
      "open_risks",
      "next_actions"
    ]
  }
}
```

### Evaluation Rubric

Each fixed scenario should be reviewed with this rubric:

1. **是否收敛**
- Did the output narrow the opportunity space instead of expanding it?

2. **是否可解释**
- Can a human understand why #1 ranked above #2?

3. **是否有证据**
- Are the key claims backed by concrete evidence snapshots?

4. **是否诚实表达不确定性**
- Does the report admit uncertainty where evidence is weak?

5. **是否可行动**
- Does the report suggest a next validation step?

These do not all need to be fully automated in V1. A mixed approach is acceptable:
- hard assertions for structure
- human-reviewed rubric for quality

### Must-Have Assertions

Every completed report in tests must satisfy:
- report exists
- evidence snapshots exist
- comparison summary exists
- `ranking_status` exists
- `recommended_direction` exists unless `ranking_status = not_rankable`

Every failed report path in tests must satisfy:
- task status = `failed`
- `failure_reason` is present

### Failure-Mode Tests

V1 must explicitly test these cases:

1. **Both sources fail**
- expected result: task fails

2. **One source fails, one source succeeds**
- expected result: task may complete with limited-evidence note

3. **Signals too weak to rank**
- expected result: `ranking_status = not_rankable`

4. **Evidence persistence fails**
- expected result: task does not become `completed`

5. **Too many noisy candidate directions**
- expected result: system compresses or merges directions rather than returning a long list

### Recommended Test Organization

Suggested grouping:
- `task_request_tests`
- `task_lifecycle_tests`
- `normalizer_tests`
- `ranking_engine_tests`
- `report_generation_tests`
- `evaluation_fixtures`

### Regression Policy

Any change to these areas should trigger the fixed evaluation set:
- ranking dimensions
- ranking comparison logic
- report generation logic
- evidence selection logic
- opportunity synthesis rules

If later using prompt-based ranking or synthesis, then prompt changes must also run the evaluation set.

### Release Gate Recommendation For V1

Before any external pilot/demo build is considered healthy:
- lifecycle tests pass
- normalization tests pass
- ranking structure tests pass
- fixed evaluation set runs
- no test allows `completed` without evidence

### Test Plan Decisions Locked By This Step
- V1 uses layered tests, not only end-to-end happy path tests
- fixed evaluation fixtures are mandatory
- ranking output quality must be regression-checked
- evidence presence is a hard completion invariant

### Next Step
Continue with:
- Step 8: Implementation slices

## Step 8: Implementation Slices

This section turns the V1 spec into an actual build order. The goal is to avoid
starting with “all of V1” and instead ship a sequence of slices that each create
real leverage while keeping blast radius low.

### Implementation Strategy
- Build the task shell first
- Build with mock data before real source integrations
- Prove report generation before optimizing signal collection
- Add real-source hardening only after the report contract is stable

### Slice 1: Task Skeleton

**Goal**
- Create the minimum app shell that supports task creation and async status tracking

**Included**
- new task page
- task creation API
- `research_tasks` table
- status page
- worker placeholder / fake processor
- status transitions with mocked progress

**Not included**
- real Reddit/X fetching
- ranking logic
- final report quality

**Definition of done**
- user can submit a task
- task id is created
- user lands on status page
- status moves through mocked stages
- task can complete or fail in a controlled way

**Why first**
- This proves the app’s core interaction model before any heavy logic exists.

---

### Slice 2: Signal Ingestion Skeleton

**Goal**
- Introduce source ingestion and normalization without yet depending on production-grade fetch quality

**Included**
- `raw_signals` table
- source adapter interface
- mock Reddit and X responses
- normalization pipeline
- normalization tests

**Not included**
- production fetch hardening
- opportunity clustering sophistication

**Definition of done**
- one task can produce normalized signals from mocked/frozen source payloads
- normalized signals persist correctly
- malformed payloads fail safely

**Why second**
- This lets the rest of the pipeline develop against stable internal data instead of unstable external systems.

---

### Slice 3: Opportunity + Ranking Core

**Goal**
- Turn normalized signals into candidate directions and ranked judgments

**Included**
- `opportunities` table
- `ranking_scores` table
- fixed ranking dimensions
- basic opportunity synthesis rules
- ranking engine output package
- comparison summary generation

**Not included**
- polished UI rendering
- final evidence UI treatment

**Definition of done**
- one task with mock normalized signals can produce:
  - candidate directions
  - ranked output
  - dimension-level judgments
  - “why A > B” comparison

**Why third**
- This is the first slice that tests the real product thesis: can the system produce a direction judgment at all?

---

### Slice 4: Evidence + Report Delivery

**Goal**
- Make the ranking output explainable and user-consumable

**Included**
- `evidence_snapshots` table
- `decision_reports` table
- report generation logic
- report page
- executive summary
- Top 3 presentation
- representative evidence blocks
- uncertainty and next actions

**Definition of done**
- completed task yields a report page
- report includes Top 3
- report includes evidence
- report includes uncertainty
- report includes next actions
- system cannot mark complete without evidence snapshots

**Why fourth**
- This is when the system becomes a real product instead of an internal ranking tool.

---

### Slice 5: Real Source Integration Hardening

**Goal**
- Replace mocked/frozen source adapters with real fetch logic for Reddit and X

**Included**
- real fetch implementation
- source failure handling
- partial-success handling
- retry support
- logging and observability

**Definition of done**
- task can run against real source adapters
- one-source failure does not necessarily kill the task
- both-source failure correctly fails task
- failure reason is visible to the user

**Why fifth**
- Real integrations should come after the product contract is stable, not before.

---

### Slice 6: Evaluation Set + Regression Safety

**Goal**
- Make future iteration safe

**Included**
- fixed evaluation fixtures
- structure assertions
- ranking regression rubric
- release checks for completed reports

**Definition of done**
- changes to ranking/report logic can be checked against a repeatable baseline
- no report can pass regression checks without evidence and comparison logic

**Why sixth**
- This is what turns V1 from a one-off demo into something that can survive iteration.

---

## Suggested Delivery Order

Recommended real build order:

1. Slice 1 — Task Skeleton
2. Slice 2 — Signal Ingestion Skeleton
3. Slice 3 — Opportunity + Ranking Core
4. Slice 4 — Evidence + Report Delivery
5. Slice 6 — Evaluation Set + Regression Safety
6. Slice 5 — Real Source Integration Hardening

### Why Slice 6 before full hardening
Because ranking safety is more central to this product than production-grade fetch breadth. If the system cannot judge well, more live data does not help.

## Minimal “Pilot-Ready” Cut

If you need the smallest build that can be shown to early users, it is:
- Slice 1
- Slice 2
- Slice 3
- Slice 4

This pilot-ready cut can still run on mocked/frozen signals as long as:
- the report feels real
- the ranking logic is visible
- the evidence chain is credible

## First Real External Test Cut

To test with real external users, add:
- Slice 5
- Slice 6

That gives:
- real source ingestion
- stable async pipeline
- Top 3 report
- evidence traceability
- regression protection

## Engineering Smell Checks

Stop and reconsider if any slice:
- touches more than ~8 files without producing user-visible progress
- introduces more than 2 new service abstractions at once
- depends on live-source reliability before report structure is stable
- produces a dashboard before a decision memo

## Ready-To-Build Summary

The V1 build should start with:
- task creation
- async task state machine
- mock signal ingestion
- candidate opportunity generation
- explicit dimension ranking
- report with evidence

It should not start with:
- multi-source platform breadth
- continuous monitoring
- custom scoring UI
- generalized research workspace features

## Final Handoff

This spec is now complete enough to begin real implementation work.

If starting in a real product repository, begin with:
- Slice 1: Task Skeleton

If implementation is interrupted, resume from:
- Slice 1 if no code exists yet
- otherwise the next unfinished slice in the order above

## Next Step
Continue with:
- Repository setup and code implementation
