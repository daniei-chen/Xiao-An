#!/usr/bin/env bash
# 小岸 APK 原子发布脚本
#
# 设计目标（对齐「发版一致性」改造）：
#   1. 先全部校验、后动线上文件：任何一步校验不过就退出，releases/ 里一个字节都不变。
#   2. 原子替换：先写临时名再 rename，不会出现「旧包已删、新包未到」的空窗，
#      也不会让 /api/release 短暂返回 apkReady:false。
#   3. 不再删除历史包：原子替换后只保留最近 KEEP 个 APK（默认 5，**含本次新包**，
#      即新包 + 4 个历史包），被清掉的 APK 连同它的 sidecar 一起清；
#      APK 已不存在的孤儿 sidecar 也会一并回收。
#   4. 生成 <downloadName>.release-manifest.json（纯 ASCII 文件名），
#      内含 version / versionCode / sizeBytes / sha256 / signerSha256，
#      供服务端与运维对账；APK 本体从 APK 里读，不靠文件名猜。
#   5. 三处版本必须一致：version.json（唯一源）/ server/releases.json（服务端下发）/ APK 实际版本。
#   6. 发布前校验 releases.json 的 filename（中文落盘名）与 downloadName（ASCII 下载名）
#      指向同一个物理文件，且目标文件已存在但内容不同时默认拒发（保住回滚源）。
#
# 用法：
#   deploy/publish-apk.sh /path/to/app-release.apk
#   APP_ROOT=/opt/xiaoan KEEP=5 deploy/publish-apk.sh ./app-release.apk
#
# 环境变量：
#   APP_ROOT     线上部署根目录（默认 /opt/xiaoan），需含 releases/ 与 server/releases.json
#   REPO_ROOT    仓库根目录（默认脚本上一级），需含 version.json 与 scripts/
#   KEEP         保留的 APK 总份数（默认 5，含本次新包）
#   RELEASES_JSON  覆盖 releases.json 路径（默认 $APP_ROOT/server/releases.json）
#   FORCE_REPLACE  设为 1 才允许用内容不同的包覆盖同名旧包（默认拒绝）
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
KEEP="${KEEP:-5}"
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

sha256_of() {
  node -e 'const c=require("crypto"),f=require("fs");process.stdout.write(c.createHash("sha256").update(f.readFileSync(process.argv[1])).digest("hex"))' "$1"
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

# ---- 2b. 签名硬约束：签名不得变更（AGENTS.md 硬约束第 1 条）----
# 为什么必须硬比对：换签名 = 用户无法覆盖安装 + 丢本地记录。此前这里只把 signerSha256
# 打进日志（第 8 步），没有任何拦截——用错 keystore 打出的包会被照常发出去。
#
# 比对基准（按优先级）：
#   1. 显式 EXPECTED_SIGNER_SHA256（钉死某个指纹）；
#   2. 否则取 releases/ 里「上一版已发布 APK」的 sidecar 里的 signerSha256
#      —— 这直接强制「不得换签名」，且不需要在脚本里硬编码一个可能记错的指纹；
#   3. 两者都拿不到 → 拒发（无法验证签名，绝不盲发）。除非显式 ALLOW_UNVERIFIED_SIGNER=1。
#
# 指纹口径：必须是 make-release-manifest.mjs 从 APK 签名块算出的 **DER 摘要**，
# 不是 keytool / openssl x509 -fingerprint 的 X.509 摘要（本仓库这张证书两者不同）。
if [ -z "$APK_SIGNER" ]; then
  if [ "${ALLOW_UNSIGNED:-0}" = "1" ]; then
    log "⚠️ APK 无 v2/v3 签名（signerSha256 为空），已按 ALLOW_UNSIGNED=1 放行"
  else
    die "APK 没有 v2/v3 签名（signerSha256 为空），拒发未签名包。若确需发布请显式 ALLOW_UNSIGNED=1"
  fi
fi

EXPECTED_SIGNER="${EXPECTED_SIGNER_SHA256:-}"
if [ -z "$EXPECTED_SIGNER" ] && [ -d "$RELEASES_DIR" ]; then
  # 取最新一份 sidecar 的 signerSha256 作为「不得换签名」的基准
  PREV_SIDECAR="$(ls -1t "$RELEASES_DIR"/*.release-manifest.json 2>/dev/null | head -n 1 || true)"
  if [ -n "$PREV_SIDECAR" ]; then
    EXPECTED_SIGNER="$(json_get "$PREV_SIDECAR" signerSha256)"
    [ -n "$EXPECTED_SIGNER" ] && log "签名基准取自上一版 sidecar：$(basename "$PREV_SIDECAR")"
  fi
fi

if [ -z "$EXPECTED_SIGNER" ]; then
  if [ "${ALLOW_UNVERIFIED_SIGNER:-0}" = "1" ]; then
    log "⚠️ 无法确定签名基准（无 EXPECTED_SIGNER_SHA256 且无历史 sidecar），已按 ALLOW_UNVERIFIED_SIGNER=1 放行"
  else
    die "无法确定签名基准：无 EXPECTED_SIGNER_SHA256，且 releases/ 里没有可参照的历史 sidecar。拒绝盲发（换签名会导致用户无法覆盖安装并丢本地记录）。首次发版请显式设置 EXPECTED_SIGNER_SHA256，或临时 ALLOW_UNVERIFIED_SIGNER=1"
  fi
else
  if [ "$APK_SIGNER" != "$EXPECTED_SIGNER" ]; then
    die "签名与基准不一致，已拒发：APK=$APK_SIGNER 基准=$EXPECTED_SIGNER。换签名会导致用户无法覆盖安装并丢本地记录（AGENTS.md 硬约束）。若确实要换签名，请先确认影响并显式更新 EXPECTED_SIGNER_SHA256"
  fi
  log "签名校验通过：$APK_SIGNER"
fi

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

# ---- 4.5 落盘物理文件校验（全部在动 releases/ 之前做完） ----
# filename（中文）是真正的落盘名：/api/release、/download/apk 与 nginx 的
# X-Accel-Redirect 都按它找包；downloadName（ASCII）只是下载文件名与 sidecar 名前缀。
# 两者不是同一个物理文件时，/download/<downloadName>.apk 会命中另一个二进制，
# 等于磁盘上并存两个「最新包」，回滚时必踩雷。
EXISTING_DISPLAY="$RELEASES_DIR/$DISPLAY_NAME"
EXISTING_DOWNLOAD="$RELEASES_DIR/$DOWNLOAD_NAME"
RELINK_DOWNLOAD=0
if [ "$DOWNLOAD_NAME" != "$DISPLAY_NAME" ] && [ -e "$EXISTING_DOWNLOAD" ]; then
  if [ ! -e "$EXISTING_DISPLAY" ] || [ ! "$EXISTING_DOWNLOAD" -ef "$EXISTING_DISPLAY" ]; then
    die "releases/ 里 '$DOWNLOAD_NAME' 与 releases.json 的 filename '$DISPLAY_NAME' 不是同一个物理文件。
     两个名字必须指向同一份包（同一个 inode / 硬链接），否则 /download/$DOWNLOAD_NAME 会下发另一个二进制。
     请删掉多余的 '$EXISTING_DOWNLOAD'，或把 releases.json 的 filename/downloadName 改成一致后再发。"
  fi
  # 是同一个物理文件：原子替换后旧 inode 会留在 downloadName 上，替换完再重新链接。
  RELINK_DOWNLOAD=1
fi

# 同名目标已存在且内容不同 → 默认拒发。旧包是回滚源，静默覆盖等于把它删了。
if [ -f "$EXISTING_DISPLAY" ]; then
  OLD_SHA="$(sha256_of "$EXISTING_DISPLAY")"
  if [ "$OLD_SHA" != "$APK_SHA256" ]; then
    if [ "${FORCE_REPLACE:-0}" != "1" ]; then
      die "目标文件已存在且内容不同：$EXISTING_DISPLAY
     旧 sha256=$OLD_SHA
     新 sha256=$APK_SHA256
     覆盖会丢掉上一份包（回滚源）。确认要覆盖请加 FORCE_REPLACE=1，或先改 releases.json 的 filename/version。"
    fi
    log "⚠️ FORCE_REPLACE=1：将覆盖内容不同的同名旧包 $DISPLAY_NAME"
  fi
fi

# ---- 5. 组装 + 自校验临时文件 ----
STAGE_APK="$WORK/$DISPLAY_NAME"
cp -f -- "$NEW_APK" "$STAGE_APK"
chmod 644 "$STAGE_APK"

STAGE_SHA="$(sha256_of "$STAGE_APK")"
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

if [ "$RELINK_DOWNLOAD" = "1" ]; then
  # 发布前确认过 downloadName 与 filename 是同一个物理文件；rename 之后旧 inode
  # 还挂在 downloadName 上，这里重新链接，两个名字继续指向新包。
  ln -f -- "$RELEASES_DIR/$DISPLAY_NAME" "$EXISTING_DOWNLOAD"
  log "已把 downloadName 别名 $DOWNLOAD_NAME 重新链接到新包"
fi

# ---- 7. 保留最近 KEEP 个 APK（含本次新包；默认 5 = 新包 + 4 个历史包） ----
prune_dir() {
  local dir="$1" keep="$2" old name
  local -a removed=()
  # 按 mtime 降序（ls -1t），tail -n +KEEP+1 拿到的就是「该删的最旧包」。
  while IFS= read -r old; do
    [ -n "$old" ] || continue
    name="$(basename "$old")"
    # 本次新包永远不删
    if [ "$name" = "$DISPLAY_NAME" ]; then continue; fi
    # 与本次新包同一 inode 的别名（例如 downloadName 硬链接）也不删
    if [ -e "$EXISTING_DISPLAY" ] && [ "$old" -ef "$EXISTING_DISPLAY" ]; then continue; fi
    log "清理历史包：$name"
    removed+=("$name")
    rm -f -- "$old"
  done < <(ls -1t "$dir"/*.apk 2>/dev/null | tail -n +"$((keep + 1))")

  # sidecar 是按 ASCII downloadName 命名的（<downloadName>.release-manifest.json），
  # 不是按中文 filename。旧实现用中文名拼，永远删不到 → 孤儿 sidecar 越堆越多。
  # 这里按 downloadName / 清单里的 filename 反查，顺手回收 APK 已不存在的孤儿。
  node -e '
    const fs = require("fs");
    const path = require("path");
    const [dir, ...removedNames] = process.argv.slice(1);
    const targets = new Set(removedNames);
    const suffix = ".release-manifest.json";
    const apks = new Set(
      fs.readdirSync(dir).filter((n) => n.toLowerCase().endsWith(".apk"))
    );
    for (const name of fs.readdirSync(dir)) {
      if (!name.endsWith(suffix)) continue;
      const full = path.join(dir, name);
      const base = name.slice(0, -suffix.length);
      let manifest = null;
      try {
        manifest = JSON.parse(fs.readFileSync(full, "utf8"));
      } catch {
        manifest = null;
      }
      const aliases = [base, manifest && manifest.downloadName, manifest && manifest.filename]
        .filter((v) => typeof v === "string" && v.length > 0);
      const removedHit = aliases.some((v) => targets.has(v));
      const stillHasApk = aliases.some((v) => apks.has(v));
      if (removedHit || !stillHasApk) {
        fs.unlinkSync(full);
        console.log("[xiaoan-publish] 清理 sidecar：" + name);
      }
    }
  ' "$dir" "${removed[@]+"${removed[@]}"}"
}
prune_dir "$RELEASES_DIR" "$KEEP"

# ---- 8. 结果 ----
log "✅ 已发布 $DISPLAY_NAME"
log "   保留策略   releases/ 里保留最近 $KEEP 个 APK（含本次新包，默认 5 = 新包 + 4 个历史包）"
log "   version      $APK_VERSION (versionCode $APK_CODE)"
log "   size         $APK_SIZE bytes"
log "   sha256       $APK_SHA256"
log "   signer       ${APK_SIGNER:-（无 v2/v3 签名）}"
log "   sidecar      $RELEASES_DIR/$DOWNLOAD_NAME.release-manifest.json"
log "   releases.json 未改动；/api/release 与 /download/apk 立即生效，无需重启。"
