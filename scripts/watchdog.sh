#!/usr/bin/env bash
# watchdog v2 — 轮询 issue 状态 + 活跃 run 数 + 最新评论签名
# 用法: bash scripts/watchdog.sh <ISSUE-UUID>
# 告警: 非终态 且 活跃 run=0 连续 2 轮 → 输出 ALERT 行
# 退出: issue 进入 done/cancelled/closed
set -u
ISSUE="$1"
IDLE=0
PREV_SIG=""
PREV_STATE=""

sig_of() { # 最新评论签名: len|created_at|mention 是否存在
  multica issue comment list "$ISSUE" --output json 2>/dev/null | \
    node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const c=JSON.parse(s);const l=(Array.isArray(c)?c:c.comments||[]);if(!l.length){console.log("0|-|false");return}const x=l[l.length-1];const b=typeof x.body==="string"?x.body:(x.content||"");console.log(b.length+"|"+(x.created_at||x.createdAt||"-")+"|"+b.includes("mention://"))}catch(e){console.log("err|-|false")}})'
}
state_of() { multica issue get "$ISSUE" 2>/dev/null | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{console.log(JSON.parse(s).status||"?")}catch(e){console.log("?")}})'; }
runs_of() { multica issue runs "$ISSUE" --active --output json 2>/dev/null | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const j=JSON.parse(s);console.log(Array.isArray(j)?j.length:(j.runs||[]).length)}catch(e){console.log("?")}})'; }

echo "[watchdog] start issue=$ISSUE"
while true; do
  STATE="$(state_of)"
  RUNS="$(runs_of)"
  SIG="$(sig_of)"
  if [ "$STATE" != "$PREV_STATE" ] || [ "$SIG" != "$PREV_SIG" ]; then
    echo "[state] status=$STATE runs=$RUNS sig=$SIG"
    PREV_STATE="$STATE"; PREV_SIG="$SIG"
  fi
  case "$STATE" in
    done|cancelled|closed) echo "[watchdog] terminal($STATE) exit"; exit 0;;
  esac
  if [ "$RUNS" = "0" ]; then
    IDLE=$((IDLE+1))
    if [ "$IDLE" -ge 2 ]; then
      echo "[ALERT] $STATE runs=0 连续 $IDLE 轮 — 需人工/编排者检查接力（nudge.sh）"
      IDLE=1  # 保持告警但不刷屏：每轮继续提示
    fi
  else
    IDLE=0
  fi
  sleep 60
done
