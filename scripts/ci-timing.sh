# Shared by local CI and disposable integration; timings never contain arguments.
timed() {
  local stamp
  stamp=$(python3 -S scripts/ci-timing.py start)
  timed_subshell "$stamp" "$@"
}

# Keep the timer identity inside this subshell: a nested failure can trigger
# EXIT before Bash unwinds the inner function's dynamically scoped locals.
# exec preserves waited-for child usage, excluding the clock probe above.
timed_subshell() (
  ci_started=$1 ci_step=$2
  shift 2
  trap 'exec python3 -S scripts/ci-timing.py "$ci_step" "$ci_started" "$?"' EXIT
  "$@"
)

# Also wrap external processes scheduled directly by the integration matrix.
if [[ ${BASH_SOURCE[0]} == "$0" ]]; then
  set -euo pipefail
  timed "$@"
fi
