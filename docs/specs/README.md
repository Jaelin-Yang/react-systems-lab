# Specs 协议（Spec-driven 工作流）

三层规格体系，**文件即状态，对话即通知**。目标：根治上下文超限、重复验证、流水线失序三类问题。

```text
L1  PROJECT_PLAN.md              任务编号、验收标准、顺序（唯一权威计划）
L2  docs/ui-design-spec.md       设计规范 + wireframes（UI 类任务）
L3  docs/specs/<ISSUE-KEY>/      任务级规格，随代码同 PR 更新
    ├── spec.md                  AC + 范围 + 裁定（从 issue 描述提取）
    └── STATUS.md                ≤5 行进度，只允许整体覆盖重写
```

## Agent 读写协议（每个角色必须遵守）

### 读（按顺序，禁止读评论区流水）

1. `PROJECT_PLAN.md` 中本任务编号章节
2. `docs/specs/<ISSUE-KEY>/spec.md`
3. `docs/specs/<ISSUE-KEY>/STATUS.md`
4. **不读** issue 评论历史。评论区只消费**最新一条**协作消息（接力指令），历史裁定已回写 spec.md。

### 写

1. **dev**：每个原子提交后，整体覆盖重写 `STATUS.md`（≤5 行：当前步骤/提交 hash/测试数/下一步）。裁定类结论 → 改 `spec.md` 并随代码同提交。
2. **qa / reviewer**：只读。发现的问题写进 issue 评论（一行结论），修复由 dev 回写 spec.md 裁定区。
3. **tech-lead**：终验通过后覆盖 `STATUS.md` 为最终态（`state: done` + PR 号 + 终态数据）。

### 单任务单 run（防上下文超限）

- 一个 issue 一次 run 内完成分配角色的全部工作，以 **commit + STATUS.md 更新** 作为检查点。
- run 中途超限失败 → 新 run 从 `STATUS.md` 续作，**不重读评论区**。
- 禁止把整条流水线塞进一个 mega-run。

### 验证降级（防重复验证）

| 角色         | 验证职责                                                          |
| ------------ | ----------------------------------------------------------------- |
| dev          | `bash scripts/check.sh` 全绿后才可报告完成                        |
| qa           | `scripts/check.sh` 结果核验 + AC 逐条对代码抽查；**不再全量复跑** |
| reviewer     | diff + AC 对照 + 证据抽查（测试输出、回归记录），10 分钟量级      |
| tech-lead    | 终验抽查，合并裁决                                                |
| orchestrator | 只抽查（抽跑 check.sh + 代码抽查），不重复全量验证                |

### 反漂移规则

1. spec 更新与代码修复在**同一个 PR**，不单独补。
2. 争议裁定：评论区一行结论 → 立即回写 `spec.md` 裁定区，评论不再是权威源。
3. AC 变更必须同步 L1/L2，不得只改评论。
4. `STATUS.md` 只覆盖重写，不追加历史。

## 新任务开单模板

```markdown
# <ISSUE-KEY>-<slug> — <标题>

> L3 任务级规格。权威顺序：L1 PROJECT_PLAN > L2 ui-design-spec > 本文 > 评论区。

## 目标

## 范围 / 非范围

## 验收标准（AC）

- [ ] AC-1 …

## 裁定（Rulings）

## 提交节奏

## 依赖与风险
```

开单时由 tech-lead 同步创建 `docs/specs/<ISSUE-KEY>-<slug>/{spec.md,STATUS.md}`（STATUS 初始 `state: ready`），与 issue 描述保持一致。
