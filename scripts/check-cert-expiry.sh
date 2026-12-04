#!/usr/bin/env bash
# 小岸 TLS 证书到期检查（零新依赖：优先 openssl，缺失时回退 curl -vI）
#
# 用法：check-cert-expiry.sh [host] [port]
#   host 默认 kaogong.art，port 默认 443；也可用 CERT_HOST / CERT_PORT 覆盖。
#
# stdout（一行，便于探活脚本解析）：
#   cert_days_left=<剩余天数> not_after=<证书到期时间> host=<host>
#
# 退出码：
#   0  剩余天数 >= 阈值（默认 30 天）
#   1  剩余天数 <  阈值（告警；已过期时天数为负）
#   2  取不到或解析不了证书（网络/超时/DNS/工具缺失）
#
# 该脚本只做只读 TLS 握手，不发送任何业务请求，可被 deploy/healthcheck.sh 每 5 分钟调用。
set -uo pipefail

HOST="${1:-${CERT_HOST:-kaogong.art}}"
PORT="${2:-${CERT_PORT:-443}}"
WARN_DAYS="${CERT_WARN_DAYS:-30}"
TAG="[xiaoan-cert]"

log() { printf '%s %s\n' "$TAG" "$*" >&2; }

# 用 openssl 拿 notAfter。stdin 立刻 EOF，避免 s_client 一直等输入。
read_not_after_openssl() {
  command -v openssl >/dev/null 2>&1 || return 1
  local out
  if command -v timeout >/dev/null 2>&1; then
    out="$(printf '' | timeout 12 openssl s_client -connect "$HOST:$PORT" -servername "$HOST" 2>/dev/null)"
  else
    out="$(printf '' | openssl s_client -connect "$HOST:$PORT" -servername "$HOST" 2>/dev/null)"
  fi
  [ -n "$out" ] || return 1
  printf '%s' "$out" | openssl x509 -noout -enddate 2>/dev/null | sed -n 's/^notAfter=//p'
}

# 没有 openssl 时用 curl -vI：详细输出里有 "*  expire date: ..."（curl 7.32+）
read_not_after_curl() {
  command -v curl >/dev/null 2>&1 || return 1
  curl -vI --max-time 12 "https://$HOST:$PORT/" 2>&1 >/dev/null |
    sed -n 's/.*[Ee]xpire date: *//p' |
    head -n 1
}

not_after="$(read_not_after_openssl || true)"
if [ -z "$not_after" ]; then
  not_after="$(read_not_after_curl || true)"
fi
# 去掉可能的 CR 与首尾空白（curl/openssl 输出在不同版本上略有差异）
not_after="$(printf '%s' "$not_after" | tr -d '\r' | sed 's/^[[:space:]]*//; s/[[:space:]]*$//')"

if [ -z "$not_after" ]; then
  log "无法获取 $HOST:$PORT 的证书到期时间（openssl/curl 均失败或超时）"
  exit 2
fi

now_epoch="$(date -u +%s)"
end_epoch=""
# GNU date（Ubuntu 24.04 默认）
end_epoch="$(date -u -d "$not_after" +%s 2>/dev/null || true)"
# BSD/macOS date（本机自测时可能用到）
if [ -z "$end_epoch" ]; then
  end_epoch="$(date -j -f "%b %d %H:%M:%S %Y %Z" "$not_after" +%s 2>/dev/null || true)"
fi
if ! printf '%s' "$end_epoch" | grep -Eq '^[0-9]+$'; then
  log "无法解析证书到期时间：$not_after"
  exit 2
fi

days_left=$(( (end_epoch - now_epoch) / 86400 ))
printf 'cert_days_left=%s not_after=%s host=%s\n' "$days_left" "$not_after" "$HOST"

if [ "$days_left" -lt "$WARN_DAYS" ]; then
  log "警告：$HOST 证书仅剩 $days_left 天（阈值 $WARN_DAYS 天），请尽快续期"
  exit 1
fi
exit 0
