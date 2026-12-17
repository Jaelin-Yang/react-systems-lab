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

# grep 退出码区分（BETE-35 项 4）：0=有匹配（拦截）、1=无匹配（通过）、2+=grep 自身出错
# （如目录缺失/权限问题）——必须失败，不能与「无匹配」混同放行。门禁语义不变。
step "!important 禁用检查"
grep_rc=0
grep -rn '!important' src/ 2>/dev/null || grep_rc=$?
if [ "$grep_rc" -eq 0 ]; then
  bad "!important found in src/"
elif [ "$grep_rc" -eq 1 ]; then
  ok "no !important in src/"
else
  bad "grep 检查自身失败（exit ${grep_rc}，非无匹配）"
fi

printf '\n'
if [ "$fail" -eq 0 ]; then
  echo "check.sh: ALL PASS"
  exit 0
else
  echo "check.sh: FAILED — fix before reporting done"
  exit 1
fi
