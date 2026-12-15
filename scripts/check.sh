#!/usr/bin/env bash
# DoD 统一门禁：agent 完成任务后必须本命令全绿（替代 QA 全量复跑）。
# 用法：bash scripts/check.sh   （在仓库根目录执行）
set -uo pipefail

fail=0
step() { printf '\n=== %s ===\n' "$1"; }
ok()   { printf 'PASS: %s\n' "$1"; }
bad()  { printf 'FAIL: %s\n' "$1"; fail=1; }

step "lint";        npm run --silent lint        && ok lint        || bad lint
step "typecheck";   npm run --silent typecheck   && ok typecheck   || bad typecheck
step "test";        npm run --silent test        && ok test        || bad test
step "build";       npm run --silent build       && ok build       || bad build
step "prettier";    npx prettier --check .      && ok prettier    || bad prettier

step "!important 禁用检查"
if grep -rn '!important' src/ 2>/dev/null; then
  bad "!important found in src/"
else
  ok "no !important in src/"
fi

printf '\n'
if [ "$fail" -eq 0 ]; then
  echo "check.sh: ALL PASS"
  exit 0
else
  echo "check.sh: FAILED — fix before reporting done"
  exit 1
fi
