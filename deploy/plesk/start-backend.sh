#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
umask 077

log=./backend.log
pid_file=./backend.pid
running() {
  [[ -r "$pid_file" ]] && read -r pid < "$pid_file" &&
    [[ "$pid" =~ ^[1-9][0-9]*$ && /proc/$pid/exe -ef ./bmsolar-api ]]
}

case "${1:-start}" in
  logs) exec tail -n 50 -F "$log" ;;
  status)
    if running; then echo "Backend running (PID $pid)."; else echo 'Backend is not running.'; exit 1; fi
    exit 0
    ;;
  start|stop|seed-home|seed-pricing|bootstrap) ;;
  *) echo 'Usage: bash start-backend.sh [start|stop|status|logs|seed-home|seed-pricing|bootstrap]' >&2; exit 2 ;;
esac

exec 9>./backend.lock
flock -x 9

if [[ "${1:-start}" == stop ]]; then
  if running; then
    kill -TERM "$pid"
    echo "Sent shutdown signal to PID $pid."
  else
    echo 'Backend is not running.'
  fi
  exit 0
fi

if running; then
  if [[ "${1:-start}" != start ]]; then
    echo 'Stop the backend before seeding.' >&2
    exit 1
  fi
  echo "Backend already running (PID $pid). Log: $log"
  exit 0
fi

if [[ ! -f .env ]]; then
  echo 'Create .env from backend.env.example and fill in your deployment settings.' >&2
  exit 1
fi

chmod 600 .env
chmod u+x ./bmsolar-api
if [[ "${1:-start}" == bootstrap ]]; then
  read -r -p 'Admin email: ' BMSOLAR_ADMIN_EMAIL
  read -rs -p 'Admin password (12–72 bytes): ' BMSOLAR_ADMIN_PASSWORD
  printf '\n'
  export BMSOLAR_ADMIN_EMAIL BMSOLAR_ADMIN_PASSWORD
  ./bmsolar-api bootstrap 9>&-
  exit
fi
if [[ "${1:-start}" == seed-home || "${1:-start}" == seed-pricing ]]; then
  ./bmsolar-api "$1" 9>&-
  exit
fi
touch "$log"
chmod 600 "$log"
printf '\n[%s] Starting backend\n' "$(date -Is)" >> "$log"
nohup ./bmsolar-api 9>&- </dev/null >> "$log" 2>&1 &
printf '%s\n' "$!" > "$pid_file"

sleep 2
if ! running; then
  rm -f -- "$pid_file"
  tail -n 25 "$log" >&2
  if [[ -f .bmsolar-api.lock ]]; then
    echo 'Instance lock exists. Check whether bmsolar-api is still running before removing .bmsolar-api.lock.' >&2
  fi
  echo 'Backend exited during startup.' >&2
  exit 1
fi
echo "Backend running (PID $pid). Log: $log"
tail -n 15 "$log"
