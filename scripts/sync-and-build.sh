#!/usr/bin/env bash
# Private gadget-hub-data 동기화 + Astro/Pagefind 빌드 + 무중단 디렉터리 교체 스크립트.
# Mac 과 AWS Lightsail(Ubuntu) 양쪽에서 동일하게 사용할 수 있습니다.
#
# 예시:
#   bash scripts/sync-and-build.sh
#   SITE_URL=https://my-node.tailnet.ts.net bash scripts/sync-and-build.sh --pull-web
#   bash scripts/sync-and-build.sh --no-pull --force

set -euo pipefail

WEB_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DATA_REPO_DIR="${DATA_REPO_DIR:-$(cd "$WEB_DIR/.." && pwd)/gadget-hub-data}"
DATA_DIR="${DATA_DIR:-$DATA_REPO_DIR/data}"
SERVE_DIR="${SERVE_DIR:-$WEB_DIR/dist-live}"
SITE_URL="${SITE_URL:-http://localhost:4321}"
BASE_PATH="${BASE_PATH:-/}"
STAMP_FILE="$WEB_DIR/.last-build-stamp"

PULL_DATA=1
PULL_WEB=0
FORCE=0

while [ "$#" -gt 0 ]; do
  case "$1" in
    --no-pull) PULL_DATA=0 ;;
    --pull-web) PULL_WEB=1 ;;
    --force) FORCE=1 ;;
    -h|--help)
      sed -n '2,10p' "$0"
      exit 0
      ;;
    *)
      echo "Unknown option: $1" >&2
      exit 1
      ;;
  esac
  shift
done

if [ "$PULL_DATA" -eq 1 ] && [ -d "$DATA_REPO_DIR/.git" ]; then
  echo "[sync] Pulling latest data from $DATA_REPO_DIR"
  git -C "$DATA_REPO_DIR" pull --ff-only
fi

if [ "$PULL_WEB" -eq 1 ] && [ -d "$WEB_DIR/.git" ]; then
  echo "[sync] Pulling latest web code from $WEB_DIR"
  git -C "$WEB_DIR" pull --ff-only
fi

if [ ! -d "$DATA_DIR" ]; then
  echo "[sync] ERROR: DATA_DIR not found: $DATA_DIR" >&2
  exit 1
fi

# 변경 감지 (웹 HEAD + 데이터 JSON 파일 해시 + SITE_URL)
hash_cmd() {
  if command -v shasum >/dev/null 2>&1; then
    shasum -a 256 "$@"
  else
    sha256sum "$@"
  fi
}

WEB_REV="$(git -C "$WEB_DIR" rev-parse HEAD 2>/dev/null || echo no-git)"
DATA_HASH="$(
  for f in garmin.json games.json radar.json; do
    if [ -f "$DATA_DIR/$f" ]; then
      hash_cmd "$DATA_DIR/$f"
    else
      echo "missing:$f"
    fi
  done | hash_cmd | awk '{print $1}'
)"
CURRENT_STAMP="${WEB_REV}|${DATA_HASH}|${SITE_URL}|${BASE_PATH}"

if [ "$FORCE" -eq 0 ] && [ -d "$SERVE_DIR" ] && [ -f "$STAMP_FILE" ] && [ "$(cat "$STAMP_FILE")" = "$CURRENT_STAMP" ]; then
  echo "[sync] No data or code changes. Skipping rebuild."
  exit 0
fi

echo "[sync] Building Gadget Hub (DATA_DIR=$DATA_DIR, SITE_URL=$SITE_URL)"
cd "$WEB_DIR"
ASTRO_TELEMETRY_DISABLED=1 \
  GADGET_DATA_DIR="$DATA_DIR" \
  SITE_URL="$SITE_URL" \
  BASE_PATH="$BASE_PATH" \
  npm run build

# 무중단 교체 (서빙 중인 디렉터리가 깨지지 않도록 임시 경로 복사 후 스왑)
NEXT_DIR="${SERVE_DIR}.next"
PREV_DIR="${SERVE_DIR}.prev"
rm -rf "$NEXT_DIR" "$PREV_DIR"
cp -R "$WEB_DIR/dist" "$NEXT_DIR"

if [ -d "$SERVE_DIR" ]; then
  mv "$SERVE_DIR" "$PREV_DIR"
fi
mv "$NEXT_DIR" "$SERVE_DIR"
rm -rf "$PREV_DIR"

printf '%s\n' "$CURRENT_STAMP" > "$STAMP_FILE"
echo "[sync] Live build updated at $SERVE_DIR"
