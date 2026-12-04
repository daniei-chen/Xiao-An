#!/usr/bin/env bash
# 小岸 TLS 证书到期检查（零新依赖：优先 openssl，缺失时回退 node tls 握手）
#
# 用法：check-cert-expiry.sh [host] [port]
#   host 默认 kaogong.art，port 默认 443；也可用 CERT_HOST / CERT_PORT 覆盖。
#   CERT_WARN_DAYS 告警阈值（>=0 的整数，默认 30）；非数字直接按配置错误退出 2，
#   不会静默当成「未到期」——旧版本 parseInt 失败会一路判 OK。
#
# stdout（一行，便于探活脚本解析）：
#   cert_days_left=<剩余天数> not_after=<证书到期时间> host=<host>
#
# 退出码：
#   0  剩余天数 >= 阈值（默认 30 天）
#   1  剩余天数 <  阈值（告警；已过期时天数为负）
#   2  取不到或解析不了证书（网络/超时/DNS/工具缺失）、或参数非法
#
# 该脚本只做只读 TLS 握手，不发送任何业务请求，可被 deploy/healthcheck.sh 每 5 分钟调用。
# 回退路径同样只做握手：node tls.connect 读 peer certificate，不发 HTTP 请求
# （旧回退是 `curl -vI`，那会真的向生产发一个 HEAD）。
set -uo pipefail

HOST="${1:-${CERT_HOST:-kaogong.art}}"
PORT="${2:-${CERT_PORT:-443}}"
WARN_DAYS="${CERT_WARN_DAYS:-30}"
TAG="[xiaoan-cert]"

log() { printf '%s %s\n' "$TAG" "$*" >&2; }

case "$WARN_DAYS" in
  '' | *[!0-9]*)
    log "CERT_WARN_DAYS 必须是 >= 0 的整数，收到：'$WARN_DAYS'"
    exit 2
    ;;
esac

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

# 没有 openssl 时用 node 做一次纯 TLS 握手（只读，不发 HTTP）：
# rejectUnauthorized=false 是为了「证书已过期」时也能读到 valid_to 并如实报负天数，
# 否则握手一失败就只剩 exit 2，看不出是到期还是网络问题。
read_not_after_node() {
  command -v node >/dev/null 2>&1 || return 1
  node -e '
    const tls = require("tls");
    const host = process.argv[1];
    const port = Number(process.argv[2]);
    const socket = tls.connect(
      { host, port, servername: host, rejectUnauthorized: false, timeout: 12000 },
      () => {
        const cert = socket.getPeerCertificate();
        if (cert && cert.valid_to) process.stdout.write(cert.valid_to);
        socket.end();
      }
    );
    socket.on("timeout", () => process.exit(1));
    socket.on("error", () => process.exit(1));
  ' "$HOST" "$PORT"
}

not_after="$(read_not_after_openssl || true)"
if [ -z "$not_after" ]; then
  not_after="$(read_not_after_node || true)"
fi
# 去掉可能的 CR 与首尾空白（openssl/node 输出在不同版本上略有差异）
not_after="$(printf '%s' "$not_after" | tr -d '\r' | sed 's/^[[:space:]]*//; s/[[:space:]]*$//')"

if [ -z "$not_after" ]; then
  log "无法获取 $HOST:$PORT 的证书到期时间（openssl/node 均失败或超时）"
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
