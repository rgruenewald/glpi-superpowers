# One disposable, read-only container per version for the standalone scripts.
# Each docker exec starts a fresh PHP interpreter with its own temporary tree.
run_php_scripts() (
  local ver=$1 id test
  local -a engine=(docker --context "$context")
  id=$("${engine[@]}" run -d --rm --read-only --tmpfs /tmp:rw,nosuid,nodev \
    -v "$PWD:/app:ro" -w /app "superpowers/test-php:$ver" sleep 1800)
  [[ $id =~ ^[0-9a-f]{64}$ ]] || { echo 'Missing PHP test container ID' >&2; exit 1; }
  trap '"${engine[@]}" rm -f "$id" >/dev/null || exit 1' EXIT
  trap 'exit 130' INT
  trap 'exit 143' TERM
  for test in board standard-filters notifications knowledge modules quick-settings quick-write ticket-rules forwarded-requester legacy-migration; do
    timed "php-$ver-$test" "${engine[@]}" exec "$id" bash -euc '
      export TMPDIR=/tmp/"$1"
      mkdir -m 700 "$TMPDIR"
      exec php -d sys_temp_dir="$TMPDIR" -d session.save_path="$TMPDIR" "plugins/superpowers/tests/$1.php"
    ' test "$test"
  done
)
