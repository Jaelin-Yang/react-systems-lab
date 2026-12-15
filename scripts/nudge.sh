#!/usr/bin/env bash
# 接力看门狗补发工具：上一棒评论缺结构化 mention 时补发接力，避免流水线空等。
# 用法: bash scripts/nudge.sh <ISSUE-KEY> <dev|qa|reviewer|tech-lead|docs> [补充说明]
set -euo pipefail

WS="d5dedc80-bc7d-45f6-aac2-10f66aaa8faa"
KEY="${1:?usage: nudge.sh <ISSUE-KEY> <role> [note]}"
ROLE="${2:?missing role: dev|qa|reviewer|tech-lead|docs}"
NOTE="${3:-上一棒完成评论缺少结构化 mention 接力块（纯文本 @ 不触发接力）。请按 docs/specs/README.md 协议继续。}"

case "$ROLE" in
  dev)       UUID="3aacefa9-03ed-46cb-8e01-007681e636e0"; NAME="dev" ;;
  qa)        UUID="7b94af27-b1c1-452a-9aae-a7ce4ad96620"; NAME="qa" ;;
  reviewer)  UUID="c0e1abdc-b342-4864-b2c1-d00994e3a36b"; NAME="reviewer" ;;
  tech-lead) UUID="cb8b1e3e-d2f9-4e98-a7ad-745b08ad37f6"; NAME="tech-lead" ;;
  docs)      UUID="8daee77f-aa0d-484b-a482-8c678f3d44c9"; NAME="docs" ;;
  *) echo "unknown role: $ROLE" >&2; exit 1 ;;
esac

CONTENT="[@${NAME}](mention://agent/${UUID})

${NOTE}

（接力块模板见 docs/specs/README.md 附录「接力块」，完成评论请以其结尾。）"

multica issue comment add "$KEY" --workspace-id "$WS" --content "$CONTENT"
echo "nudge: 已向 $KEY 补发 @$NAME 接力"
