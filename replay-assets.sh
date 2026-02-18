#!/usr/bin/env bash
set -euo pipefail

BASE_PORT="${PORT:-5173}"
PORT="$BASE_PORT"

export CODEX_HOME="${CODEX_HOME:-$HOME/.codex}"
export WEB_GAME_CLIENT="$CODEX_HOME/skills/develop-web-game/scripts/web_game_playwright_client.js"

port_in_use() {
  local port="$1"
  if command -v lsof >/dev/null 2>&1; then
    lsof -nP -iTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1
    return $?
  fi
  if command -v nc >/dev/null 2>&1; then
    nc -z 127.0.0.1 "$port" >/dev/null 2>&1
    return $?
  fi
  return 1
}

if port_in_use "$PORT"; then
  for _ in $(seq 1 40); do
    PORT=$((PORT + 1))
    if ! port_in_use "$PORT"; then
      break
    fi
  done
fi

python3 -m http.server "$PORT" --bind 127.0.0.1 >/dev/null 2>&1 &
SERVER_PID="$!"

cleanup() {
  kill "$SERVER_PID" >/dev/null 2>&1 || true
  wait "$SERVER_PID" >/dev/null 2>&1 || true
}
trap cleanup EXIT

for _ in $(seq 1 40); do
  if port_in_use "$PORT"; then
    break
  fi
  if ! kill -0 "$SERVER_PID" >/dev/null 2>&1; then
    echo "Не удалось запустить локальный сервер (порт $PORT занят или ошибка запуска)." >&2
    exit 1
  fi
  sleep 0.05
done

node --no-warnings "$WEB_GAME_CLIENT" \
  --url "http://127.0.0.1:${PORT}/assets.html" \
  --actions-file "replay-assets-actions.json" \
  --iterations 2 \
  --pause-ms 250 \
  --screenshot-dir "output/assets-page"
