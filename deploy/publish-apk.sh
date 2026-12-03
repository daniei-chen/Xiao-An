#!/usr/bin/env bash
set -euo pipefail

# 用法: ./deploy/publish-apk.sh /path/to/小岸-v2.3.0.apk
if [ $# -lt 1 ]; then
  echo "用法: $0 <新版本APK路径>"
  exit 1
fi

NEW_APK="$1"
APP_ROOT="${APP_ROOT:-/opt/xiaoan}"
RELEASES_DIR="$APP_ROOT/releases"

if [ ! -f "$NEW_APK" ]; then
  echo "错误：未找到 APK 文件 $NEW_APK"
  exit 1
fi

mkdir -p "$RELEASES_DIR"
rm -f "$RELEASES_DIR"/*.apk
BASENAME="$(basename "$NEW_APK")"
cp -f "$NEW_APK" "$RELEASES_DIR/$BASENAME"
chmod 644 "$RELEASES_DIR/$BASENAME"

echo "✅ 已发布最新安装包：$RELEASES_DIR/$BASENAME"
echo "   无需重启服务，/api/release 与 /download/apk 已自动生效。"
