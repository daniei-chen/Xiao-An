#!/usr/bin/env bash
# 小岸 APK 原子发布脚本
#
# 设计目标（对齐「发版一致性」改造）：
#   1. 先全部校验、后动线上文件：任何一步校验不过就退出，releases/ 里一个字节都不变。
#   2. 原子替换：先写临时名再 rename，不会出现「旧包已删、新包未到」的空窗，
#      也不会让 /api/release 短暂返回 apkReady:false。
#   3. 不再删除历史包：只保留最近 KEEP 个（默认 3），旧的连同 sidecar 一起清理。
#   4. 生成 <downloadName>.release-manifest.json（纯 ASCII 文件名），
#      内含 version / versionCode / sizeBytes / sha256 / signerSha256，
#      供服务端与运维对账；APK 本体从 APK 里读，不靠文件名猜。
#   5. 三处版本必须一致：version.json（唯一源）/ server/releases.json（服务端下发）/ APK 实际版本。
#
# 用法：
#   deploy/publish-apk.sh /path/to/app-release.apk
#   APP_ROOT=/opt/xiaoan KEEP=3 deploy/publish-apk.sh ./app-release.apk
#
# 环境变量：
#   APP_ROOT     线上部署根目录（默认 /opt/xiaoan），需含 releases/ 与 server/releases.json
#   REPO_ROOT    仓库根目录（默认脚本上一级），需含 version.json 与 scripts/
#   KEEP         保留的历史包数量（默认 3）
#   RELEASES_JSON  覆盖 releases.json 路径（默认 $APP_ROOT/server/releases.json）
set -Eeuo pipefail

TAG='[xiaoan-publish]'
log() { printf '%s %s\n' "$TAG" "$*"; }
die() {
  printf '%s ❌ %s\n' "$TAG" "$*" >&2
  exit 1
}

NEW_APK="${1:-}"
if [ -z "$NEW_APK" ]; then
  die "用法: $0 <新版本APK路径>（可选环境变量 APP_ROOT / REPO_ROOT / KEEP）"
fi
if [ ! -f "$NEW_APK" ]; then
  die "未找到 APK 文件：$NEW_APK"
fi

APP_ROOT="${APP_ROOT:-/opt/xiaoan}"
REPO_ROOT="${REPO_ROOT:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}"
KEEP="${KEEP:-3}"
RELEASES_DIR="$APP_ROOT/releases"
RELEASES_JSON="${RELEASES_JSON:-$APP_ROOT/server/releases.json}"
VERSION_JSON="$REPO_ROOT/version.json"
MANIFEST_TOOL="$REPO_ROOT/scripts/make-release-manifest.mjs"

command -v node >/dev/null 2>&1 || die "需要 node（用于解析 version.json / APK 与计算 SHA-256）"
[ -f "$VERSION_JSON" ] || die "缺少权威版本文件 $VERSION_JSON"
[ -f "$MANIFEST_TOOL" ] || die "缺少 $MANIFEST_TOOL"
[ -f "$RELEASES_JSON" ] || die "缺少服务端发布清单 $RELEASES_JSON（服务端就是按它下发版本）"

case "$KEEP" in
  ''|*[!0-9]*) die "KEEP 必须是正整数，当前为 '$KEEP'" ;;
esac
[ "$KEEP" -ge 1 ] || die "KEEP 至少为 1"

# JSON 读取：node -e，避免依赖 jq
json_get() {
  node -e '
    const fs = require("fs");
    const [file, dotted] = process.argv.slice(1);
    let value = JSON.parse(fs.readFileSync(file, "utf8"));
    for (const key of dotted.split(".")) value = value == null ? undefined : value[key];
    process.stdout.write(value == null ? "" : String(value));
  ' "$1" "$2"
}

TMP_BASE="${TMPDIR:-/tmp}"
mkdir -p "$TMP_BASE"
WORK="$(mktemp -d "$TMP_BASE/xiaoan-publish.XXXXXX")"
cleanup() { rm -rf "$WORK"; }
trap cleanup EXIT
trap 'printf "%s ❌ 发布失败（第 %s 行），请检查 releases/ 当前状态\n" "$TAG" "$LINENO" >&2' ERR

# ---- 1. 读权威版本与清单声明 ----
AUTH_VERSION="$(json_get "$VERSION_JSON" version)"
AUTH_CODE="$(json_get "$VERSION_JSON" versionCode)"
[ -n "$AUTH_VERSION" ] || die "version.json 缺少 version"
[ -n "$AUTH_CODE" ] || die "version.json 缺少 versionCode"

DECL_VERSION="$(json_get "$RELEASES_JSON" latest.version)"
DECL_CODE="$(json_get "$RELEASES_JSON" latest.versionCode)"
DECL_FILENAME="$(json_get "$RELEASES_JSON" latest.filename)"
DECL_DOWNLOAD_NAME="$(json_get "$RELEASES_JSON" latest.downloadName)"
[ -n "$DECL_VERSION" ] || die "$RELEASES_JSON 缺少 latest.version（服务端会拒绝下发版本）"
[ -n "$DECL_CODE" ] || die "$RELEASES_JSON 缺少 latest.versionCode"

# ---- 2. 从 APK 读真实版本、大小、哈希、签名 ----
MANIFEST_FILE="$WORK/pending.release-manifest.json"
node "$MANIFEST_TOOL" "$NEW_APK" --out "$MANIFEST_FILE" >/dev/null || die "解析 APK 失败：$NEW_APK"

APK_VERSION="$(json_get "$MANIFEST_FILE" version)"
APK_CODE="$(json_get "$MANIFEST_FILE" versionCode)"
APK_SHA256="$(json_get "$MANIFEST_FILE" sha256)"
APK_SIZE="$(json_get "$MANIFEST_FILE" sizeBytes)"
APK_SIGNER="$(json_get "$MANIFEST_FILE" signerSha256)"
[ -n "$APK_VERSION" ] || die "无法从 APK 读出 versionName"
[ -n "$APK_SHA256" ] || die "无法计算 APK SHA-256"

# ---- 3. 三处版本对账（全在临时目录里做，失败即退出，线上不动） ----
MISMATCH=0
check_same() {
  local label="$1" left="$2" right="$3"
  if [ "$left" != "$right" ]; then
    printf '%s ❌ %s：%s vs %s\n' "$TAG" "$label" "$left" "$right" >&2
    MISMATCH=1
  fi
}
check_same "version.json vs APK version" "$AUTH_VERSION" "$APK_VERSION"
check_same "version.json vs APK versionCode" "$AUTH_CODE" "$APK_CODE"
check_same "releases.json vs APK version" "$DECL_VERSION" "$APK_VERSION"
check_same "releases.json vs APK versionCode" "$DECL_CODE" "$APK_CODE"
check_same "version.json vs releases.json version" "$AUTH_VERSION" "$DECL_VERSION"
[ "$MISMATCH" -eq 0 ] || die "版本不一致，已拒发。请先同步 version.json / server/releases.json 与 APK 版本"

# ---- 4. 计算落盘文件名（必须与 releases.json 声明一致，服务端按它找包） ----
DISPLAY_NAME="${DECL_FILENAME:-小岸-v$APK_VERSION.apk}"
DOWNLOAD_NAME="${DECL_DOWNLOAD_NAME:-xiaoan-v$APK_VERSION.apk}"
case "$DOWNLOAD_NAME" in
  *[!A-Za-z0-9._-]*) die "releases.json 的 downloadName 必须是纯 ASCII：$DOWNLOAD_NAME" ;;
esac
case "$DISPLAY_NAME" in
  */*|*\\*) die "releases.json 的 filename 不能含路径分隔符：$DISPLAY_NAME" ;;
  *.apk) : ;;
  *) die "releases.json 的 filename 必须以 .apk 结尾：$DISPLAY_NAME" ;;
esac

# ---- 5. 组装 + 自校验临时文件 ----
STAGE_APK="$WORK/$DISPLAY_NAME"
cp -f -- "$NEW_APK" "$STAGE_APK"
chmod 644 "$STAGE_APK"

STAGE_SHA="$(node -e 'const c=require("crypto"),f=require("fs");process.stdout.write(c.createHash("sha256").update(f.readFileSync(process.argv[1])).digest("hex"))' "$STAGE_APK")"
[ "$STAGE_SHA" = "$APK_SHA256" ] || die "拷贝后的 APK 哈希与源文件不一致（拷贝损坏）：$STAGE_SHA != $APK_SHA256"

STAGE_MANIFEST="$WORK/$DOWNLOAD_NAME.release-manifest.json"
node -e '
  const fs = require("fs");
  const [src, out, name, display] = process.argv.slice(1);
  const m = JSON.parse(fs.readFileSync(src, "utf8"));
  m.downloadName = name;
  m.filename = display;
  fs.writeFileSync(out, JSON.stringify(m, null, 2) + "\n", "utf8");
' "$MANIFEST_FILE" "$STAGE_MANIFEST" "$DOWNLOAD_NAME" "$DISPLAY_NAME"

mkdir -p "$RELEASES_DIR"

# ---- 6. 原子替换：临时名 → rename ----
TMP_APK="$RELEASES_DIR/.$DOWNLOAD_NAME.incoming.$$"
TMP_SIDECAR="$RELEASES_DIR/.$DOWNLOAD_NAME.release-manifest.json.incoming.$$"
rm -f -- "$TMP_APK" "$TMP_SIDECAR"
cp -f -- "$STAGE_APK" "$TMP_APK"
chmod 644 "$TMP_APK"
cp -f -- "$STAGE_MANIFEST" "$TMP_SIDECAR"
# rename 覆盖同名文件在同一个文件系统上是原子的：读者要么看到旧包，要么看到新包，不会看到缺失。
mv -f -- "$TMP_APK" "$RELEASES_DIR/$DISPLAY_NAME"
mv -f -- "$TMP_SIDECAR" "$RELEASES_DIR/$DOWNLOAD_NAME.release-manifest.json"

# ---- 7. 保留最近 KEEP 个 APK（新包 mtime 最新，一定在保留集合里） ----
prune_dir() {
  local dir="$1" keep="$2" name
  # shellcheck disable=SC2012
  ls -1t "$dir"/*.apk 2>/dev/null | tail -n +"$((keep + 1))" | while IFS= read -r old; do
    [ -n "$old" ] || continue
    name="$(basename "$old")"
    case "$name" in
      "$DISPLAY_NAME") continue ;;
    esac
    log "清理历史包：$name"
    rm -f -- "$old"
    rm -f -- "$dir/$name.release-manifest.json"
  done
}
prune_dir "$RELEASES_DIR" "$KEEP"

# ---- 8. 结果 ----
log "✅ 已发布 $DISPLAY_NAME"
log "   version      $APK_VERSION (versionCode $APK_CODE)"
log "   size         $APK_SIZE bytes"
log "   sha256       $APK_SHA256"
log "   signer       ${APK_SIGNER:-（无 v2/v3 签名）}"
log "   sidecar      $RELEASES_DIR/$DOWNLOAD_NAME.release-manifest.json"
log "   releases.json 未改动；/api/release 与 /download/apk 立即生效，无需重启。"
