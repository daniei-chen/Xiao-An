#!/usr/bin/env bash
# 小岸探活（v0.0.7 运维方案）—— 本轮只落盘，未部署到生产。
#
# 做什么：每 5 分钟取一次 /api/health；连续 FAIL_THRESHOLD 次拿不到正常响应就通知一次，
#         恢复后再通知一次（不重复刷屏）。跑完即退出，无常驻进程。
# 资源：oneshot，峰值内存约 5–8 MB（bash + curl），平均 CPU 占用可忽略。
#
# 环境变量（建议放 /etc/xiaoan-healthcheck.env，root 600；systemd 以 root 读取后注入进程）：
#   ALERT_WEBHOOK_URL    通知地址；留空则只写日志、不发送（默认留空 = 不预设渠道）
#   ALERT_WEBHOOK_KIND   wecom | feishu | raw（默认 wecom）
#   FAIL_THRESHOLD       连续失败几次才通知（默认 2，约 10 分钟）
#   HEALTH_URL           默认 https://kaogong.art/api/health
set -uo pipefail

HEALTH_URL="${HEALTH_URL:-https://kaogong.art/api/health}"
STATE_DIR="${STATE_DIR:-/var/lib/xiaoan-healthcheck}"
FAIL_THRESHOLD="${FAIL_THRESHOLD:-2}"
CURL_MAX_TIME="${CURL_MAX_TIME:-8}"
ALERT_WEBHOOK_URL="${ALERT_WEBHOOK_URL:-}"
ALERT_WEBHOOK_KIND="${ALERT_WEBHOOK_KIND:-wecom}"
TAG="[xiaoan-healthcheck]"

log() { printf '%s %s\n' "$TAG" "$*"; }

notify() {
  local text="$1" body=""
  # webhook 里只放干净的短文本：去掉引号/反斜杠/换行，避免拼出坏 JSON
  text=$(printf '%s' "$text" | tr -d '"\\' | tr '\n' ' ')
  if [ -z "$ALERT_WEBHOOK_URL" ]; then
    log "未配置 ALERT_WEBHOOK_URL，仅记录：$text"
    return 0
  fi
  case "$ALERT_WEBHOOK_KIND" in
    wecom)  body="{\"msgtype\":\"text\",\"text\":{\"content\":\"$text\"}}" ;;
    feishu) body="{\"msg_type\":\"text\",\"content\":{\"text\":\"$text\"}}" ;;
    *)      body="$text" ;;
  esac
  if curl -fsS --max-time 8 -H 'Content-Type: application/json' -d "$body" "$ALERT_WEBHOOK_URL" >/dev/null 2>&1; then
    log "通知已发送（$ALERT_WEBHOOK_KIND）"
  else
    log "通知发送失败（不影响探活结论）"
  fi
}

command -v curl >/dev/null 2>&1 || { log "缺少 curl，无法探活"; exit 2; }
mkdir -p "$STATE_DIR" 2>/dev/null || true

fails=$(cat "$STATE_DIR/fails" 2>/dev/null || echo 0)
alerted=$(cat "$STATE_DIR/alerted" 2>/dev/null || echo 0)
case "$fails" in ''|*[!0-9]*) fails=0 ;; esac
[ "$alerted" = "1" ] || alerted=0

body=$(curl -fsS --max-time "$CURL_MAX_TIME" "$HEALTH_URL" 2>/dev/null)
curl_rc=$?

healthy=0
apk_ready=1
mismatch=0
engine_json=0
if [ "$curl_rc" -eq 0 ] && [ -n "$body" ]; then
  printf '%s' "$body" | grep -q '"ok":true' && healthy=1
  printf '%s' "$body" | grep -q '"apkReady":false' && apk_ready=0
  printf '%s' "$body" | grep -q '"releaseMismatch":true' && mismatch=1
  # 存储引擎翻转是「数据看起来被清空」级事故（SQLite 库读不到、切到 JSON 引擎），
  # 与发版通道异常不同档：必须告警，不能只记日志。
  printf '%s' "$body" | grep -q '"storageEngine":"json"' && engine_json=1
fi

if [ "$healthy" -eq 1 ]; then
  printf '0\n' > "$STATE_DIR/fails"
  if [ "$alerted" = "1" ]; then
    printf '0\n' > "$STATE_DIR/alerted"
    notify "【小岸】已恢复：$HEALTH_URL 正常响应"
  else
    log "正常 apkReady=$apk_ready releaseMismatch=$mismatch engine_json=$engine_json"
  fi
  if [ "$apk_ready" = "0" ] || [ "$mismatch" = "1" ]; then
    log "警告：服务存活但发版通道异常（apkReady=$apk_ready releaseMismatch=$mismatch）"
  fi
  # 存储引擎翻转到 json：单独告警档（不是警告档），且用独立状态文件防刷屏。
  # 语义上这是「云端数据看起来被清空」——SQLite 库读不到时服务会静默切 JSON 引擎，
  # 表现为档案凭空消失；只记日志等于没人知道。
  if [ "$engine_json" = "1" ]; then
    if [ "$(cat "$STATE_DIR/engine_alerted" 2>/dev/null || echo 0)" != "1" ]; then
      printf '1\n' > "$STATE_DIR/engine_alerted"
      notify "【小岸】存储引擎异常：storageEngine=json（预期 sqlite）。云端档案可能读不到，表现为数据被清空。请立即检查 /opt/xiaoan/server/data/engine.marker 与 xingce.sqlite"
    else
      log "存储引擎仍为 json（已告警过，不重复通知）"
    fi
  elif [ -f "$STATE_DIR/engine_alerted" ]; then
    printf '0\n' > "$STATE_DIR/engine_alerted"
    notify "【小岸】存储引擎已恢复：storageEngine=sqlite"
  fi
  # TLS 证书到期检查：与上面同属「警告」档，只记日志、不发告警，不影响退出码。
  # 取不到证书（DNS/网络/工具缺失）时静默跳过，避免每 5 分钟刷一条噪音。
  CERT_CHECK="${CERT_CHECK:-$(dirname "$0")/../scripts/check-cert-expiry.sh}"
  if [ -f "$CERT_CHECK" ]; then
    if command -v timeout >/dev/null 2>&1; then
      cert_out=$(timeout 15 bash "$CERT_CHECK" 2>/dev/null)
    else
      cert_out=$(bash "$CERT_CHECK" 2>/dev/null)
    fi
    cert_days=$(printf '%s' "$cert_out" | sed -n 's/.*cert_days_left=\(-\?[0-9][0-9]*\).*/\1/p')
    if printf '%s' "$cert_days" | grep -Eq '^-?[0-9]+$'; then
      if [ "$cert_days" -lt 30 ]; then
        log "警告：TLS 证书剩余 $cert_days 天（低于 30 天），请尽快续期"
      fi
    fi
  fi
  exit 0
fi

fails=$((fails + 1))
printf '%s\n' "$fails" > "$STATE_DIR/fails"
log "异常：连续第 $fails 次未取到正常响应（curl_rc=$curl_rc）"
if [ "$alerted" != "1" ] && [ "$fails" -ge "$FAIL_THRESHOLD" ]; then
  printf '1\n' > "$STATE_DIR/alerted"
  notify "【小岸】探活失败：$HEALTH_URL 连续 $fails 次无正常响应（约 $((fails * 5)) 分钟）。请先 systemctl status xiaoan.service，必要时 systemctl restart xiaoan.service 止血"
fi
exit 1
