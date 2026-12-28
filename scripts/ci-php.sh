# One disposable, read-only container per version for the standalone scripts.
# Each docker exec starts a fresh PHP interpreter with its own temporary tree.
run_php_scripts() (
  local ver=$1 image=$2 id test
  local -a engine=(docker --context "$context")
  id=$("${engine[@]}" run -d --rm --read-only --tmpfs /tmp:rw,nosuid,nodev \
    -v "$PWD:/app:ro" -w /app "$image" sleep 1800)
  [[ $id =~ ^[0-9a-f]{64}$ ]] || { echo 'Missing PHP test container ID' >&2; exit 1; }
  cleanup_php() {
    local status=$?
    if ! "${engine[@]}" rm -f "$id" >/dev/null; then
      echo "PHP $ver container cleanup failed" >&2 || :
      if (( status == 0 )); then status=1; fi
    fi
    exit "$status"
  }
  trap cleanup_php EXIT
  trap 'exit 130' INT
  trap 'exit 143' TERM
  echo "--- PHP $ver Syntax Lint ---"
  timed "php-$ver-lint" "${engine[@]}" exec "$id" bash -euc '
    export TMPDIR=/tmp/lint
    mkdir -m 700 "$TMPDIR"
    exec find plugins -name "*.php" -exec php -d sys_temp_dir="$TMPDIR" -d session.save_path="$TMPDIR" -l {} +
  ' lint
  # Only PHPUnit needs a writable JUnit mount. Keep it in its own container.
  timed "php-$ver-unit" run_php_unit "$ver" "$image"
  for test in board standard-filters notifications knowledge modules quick-settings quick-write ticket-rules forwarded-requester; do
    timed "php-$ver-$test" "${engine[@]}" exec "$id" bash -euc '
      export TMPDIR=/tmp/"$1"
      mkdir -m 700 "$TMPDIR"
      exec php -d sys_temp_dir="$TMPDIR" -d session.save_path="$TMPDIR" "plugins/superpowers/tests/$1.php"
    ' test "$test"
  done
)
