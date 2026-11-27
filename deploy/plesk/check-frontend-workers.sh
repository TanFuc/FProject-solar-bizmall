#!/usr/bin/env bash
set -euo pipefail

root=$(cd -- "${1:?Usage: bash check-frontend-workers.sh /path/to/solar-frontend}" && pwd -P)
count=0
printf '%-9s %-9s %-8s %s\n' PID PPID THREADS COMMAND
while read -r pid ppid threads command; do
  case "$command" in
    next-server*|node*|lsnode*) ;;
    *) continue ;;
  esac
  cwd=$(readlink "/proc/$pid/cwd" 2>/dev/null) || continue
  [[ "$cwd" == "$root" ]] || continue
  printf '%-9s %-9s %-8s %s\n' "$pid" "$ppid" "$threads" "$command"
  ((count += 1))
done < <(ps -u "$(id -un)" -o pid=,ppid=,nlwp=,args=)
printf 'Solar processes visible in %s: %s\n' "$root" "$count"
