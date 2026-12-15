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
4. **交接（硬规则）**：任何"完成/请接力"评论必须以**结构化 mention 接力块**结尾（模板见文末附录「接力块」）。纯文本 `@qa` 不触发接力，视为未完成交接。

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

开单时由 tech-lead 同步创建 `docs/specs/<ISSUE-KEY>-<slug>/{spec.md,STATUS.md}`（STATUS 初始 `state: ready`），与 issue 描述保持一致。描述的「约束」段必须包含接力块规则（见附录）。

## 附录：接力块（Handoff Block）模板

Multica 只识别结构化 mention `[@名字](mention://agent/<UUID>)`；纯文本 `@qa` **不会**触发接力，曾造成 36 分钟流水线空等。完成评论的最后一行必须是下表中对应角色的接力块，**原样复制粘贴，勿手打**：

| 目标角色  | 接力块（复制此行）                                                   |
| --------- | -------------------------------------------------------------------- |
| dev       | `[@dev](mention://agent/3aacefa9-03ed-46cb-8e01-007681e636e0)`       |
| qa        | `[@qa](mention://agent/7b94af27-b1c1-452a-9aae-a7ce4ad96620)`        |
| reviewer  | `[@reviewer](mention://agent/c0e1abdc-b342-4864-b2c1-d00994e3a36b)`  |
| tech-lead | `[@tech-lead](mention://agent/cb8b1e3e-d2f9-4e98-a7ad-745b08ad37f6)` |
| docs      | `[@docs](mention://agent/8daee77f-aa0d-484b-a482-8c678f3d44c9)`      |

配套规则：

1. **评论缺块即缺陷**：qa/reviewer 发现上一棒评论没有接力块，一行评论指出即可，不重复劳动。
2. **看门狗兜底**：编排者监控到「issue 非终态 + 无活跃 run + 最新评论无 `mention://`」时，5 分钟内用 `bash scripts/nudge.sh <ISSUE-KEY> <角色>` 补发接力，不等人工发现。
3. **multica 缺陷上报**：CLI 无 `--mention` 参数（`comment add --help` 已确认），已列为上游 feature request；在补齐前以本附录为唯一真源。
