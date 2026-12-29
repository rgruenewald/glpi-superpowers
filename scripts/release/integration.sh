#!/usr/bin/env bash
# Disposable, separately named environment. Never touches scripts/dev volumes.
set -euo pipefail
cd "$(dirname "$0")/../.."
source scripts/release/ci-network.sh
source scripts/ci-timing.sh
asset_dir=${RELEASE_ASSET_DIR:-dist}
shards=${RELEASE_E2E_SHARDS:-1}
shard=${RELEASE_E2E_SHARD:-1}
case "$shards:$shard" in
  1:1|2:1|2:2|4:[1-4]) ;;
  *) echo "Invalid E2E shard" >&2; exit 1 ;;
esac
prefix="glpi-${RELEASE_GLPI_VERSION:-12.0.3}"
if [ "$shards" -gt 1 ]; then prefix="$prefix-shard-$shard"; fi
timed "$prefix-package-verify" python3 scripts/release/release.py verify --out "$asset_dir"
version=$(tr -d '\n' < plugins/superpowers/VERSION)
context=${RELEASE_DOCKER_CONTEXT:-${SUPERPOWERS_DOCKER_CONTEXT:-}}
if [ -z "$context" ]; then
  if docker context inspect rootless >/dev/null 2>&1; then
    context=rootless
  else
    context=default
  fi
fi
export COMPOSE_FILE="$PWD/scripts/release/compose.yml"
COMPOSE_PROJECT_NAME="superpowers-release-$(od -An -N8 -tu8 /dev/urandom | tr -d ' ')"
export COMPOSE_PROJECT_NAME
if [ -n "${SUPERPOWERS_EVIDENCE_DIR:-}" ]; then
  export SUPERPOWERS_E2E_REPORT_DIR="$SUPERPOWERS_EVIDENCE_DIR/$prefix"
  mkdir -p "$SUPERPOWERS_E2E_REPORT_DIR"
fi
export SUPERPOWERS_DOCKER_CONTEXT="$context"
export SUPERPOWERS_BASE_URL="http://127.0.0.1:${RELEASE_HTTP_PORT:-18080}"
export SUPERPOWERS_MAIL_URL="http://127.0.0.1:${RELEASE_MAIL_PORT:-18025}"
tmp=$(mktemp -d)
chmod 755 "$tmp"
export RELEASE_PLUGIN_DIR="$tmp/superpowers"
source scripts/release/stack-exec.sh
stack_docker=(docker --context "$context")
compose() {
    if [[ $1 == exec && $2 == -T && -n $stack_glpi_id ]]; then
        stack_exec "${@:3}"
        return
    fi
    "${stack_docker[@]}" compose "$@"
}
startup_failed=0
cleanup() {
  status=$?
  trap - EXIT
  if [ "$status" -ne 0 ] && (( ! startup_failed )); then
    compose logs --tail 20 glpi >&2 || true
    compose exec -T --user www-data glpi sh -c '
      for file in files/_log/php-errors.log files/_log/sql-errors.log; do
        if [ -f "$file" ]; then tail -40 "$file"; fi
      done
    ' >&2 || true
  fi
  if [[ -n ${SUPERPOWERS_EVIDENCE_DIR:-} ]]; then
    python3 scripts/ci-containers.py "$prefix" "$context" "$COMPOSE_PROJECT_NAME" || echo 'Container metrics unavailable' >&2
  fi
  if ! compose down --volumes --remove-orphans >/dev/null 2>&1; then
    echo "Stack cleanup failed: $COMPOSE_PROJECT_NAME" >&2
    if [[ $status == 0 ]]; then status=1; fi
  fi
  rm -rf "$tmp"
  exit "$status"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
# Candidate archive was validated above, including all paths and entry types.
source scripts/release/extract.sh
extract_package "$asset_dir/superpowers-$version.tar.gz" "$tmp"
export RELEASE_FIXTURE_DIR="$tmp/fixtures"
mkdir -p "$RELEASE_FIXTURE_DIR"
cp docker/glpi/e2e-fixture.php scripts/release/migration.php "$RELEASE_FIXTURE_DIR/"
chmod -R a+rX "$tmp"
build=--build
if [[ -n $image_id ]]; then
  use_glpi_image "$tmp/image.yml"
  COMPOSE_FILE+=":$tmp/image.yml"
  build=--no-build
fi
register_stack "$context" "$COMPOSE_PROJECT_NAME"
start_log=$(mktemp "$tmp/start.XXXXXXXX")
timed "$prefix-startup" compose up -d "$build" --wait --wait-timeout 360 glpi mailpit >"$start_log" 2>&1 || {
  startup_failed=1
  python3 scripts/verify/stack_failure.py "$start_log" "$context" "$COMPOSE_PROJECT_NAME"
  exit 1
}
stack_bind_e2e compose
# Read actual bindings, including Docker-assigned ports (requested port 0).
SUPERPOWERS_BASE_URL="http://$(compose port glpi 80)"
SUPERPOWERS_MAIL_URL="http://$(compose port mailpit 8025)"
# Record the actual installed runtime, not just the build argument.
compose exec -T --user www-data glpi php bin/console --version | tee "$tmp/runtime-version.txt"
grep -Fxq "GLPI CLI ${RELEASE_GLPI_VERSION:-12.0.3}" "$tmp/runtime-version.txt"
if [ -n "${SUPERPOWERS_E2E_REPORT_DIR:-}" ]; then
  cp "$tmp/runtime-version.txt" "$SUPERPOWERS_E2E_REPORT_DIR/runtime-version.txt"
fi
timed "$prefix-plugin-install" compose exec -T --user www-data glpi php bin/console plugin:install superpowers --username=glpi --no-interaction --force
timed "$prefix-plugin-activate" compose exec -T --user www-data glpi php bin/console plugin:activate superpowers --no-interaction
lifecycle() {
  compose exec -T --user www-data glpi php -- "superpowers:$1" < scripts/release/lifecycle.php
}
lifecycle active
# Exercise the GLPI migration from the legacy fixture and compare it with
# a clean installation.
timed "$prefix-schema-snapshot" compose exec -T --user www-data glpi php /usr/local/bin/release-migration.php --snapshot
compose exec -T db mariadb -uglpi -pglpi glpi < scripts/release/schema-3.0.0.sql
timed "$prefix-patch-upgrade" compose exec -T --user www-data glpi php /usr/local/bin/release-migration.php --patch
compose exec -T db mariadb -uglpi -pglpi glpi < scripts/release/legacy-schema.sql
timed "$prefix-migration" compose exec -T --user www-data glpi php /usr/local/bin/release-migration.php
timed "$prefix-migration-repeat" compose exec -T --user www-data glpi php /usr/local/bin/release-migration.php --cleanup
# Use the locked CLI directly in every shard, without npm resolution or fallback downloads.
playwright=(node node_modules/@playwright/test/cli.js)
if [ "${RELEASE_DEPS_READY:-0}" != 1 ]; then
  timed "$prefix-npm-install" npm ci --ignore-scripts
  timed "$prefix-browser-install" "${playwright[@]}" install --only-shell chromium
fi
e2e_args=()
# Test-level partitioning across isolated stacks, never parallel in one stack.
if [ "$shards" -gt 1 ]; then
  if [[ -n ${SP_E2E_INVENTORY:-} && -f $SUPERPOWERS_EVIDENCE_DIR/shard-$shard.txt ]]; then
    e2e_args+=(--fully-parallel --workers=1 --test-list "$SUPERPOWERS_EVIDENCE_DIR/shard-$shard.txt")
  else
    e2e_args+=(--fully-parallel --workers=1 --shard="$shard/$shards")
  fi
fi
if [ "${RELEASE_E2E_ALL:-0}" = 1 ]; then
  if [[ -n ${SP_E2E_INVENTORY:-} ]]; then rm -f -- "${SUPERPOWERS_E2E_REPORT_DIR:?}/junit.xml"; fi
  timed "$prefix-e2e" "${playwright[@]}" test "${e2e_args[@]}"
  if [[ -n ${SP_E2E_INVENTORY:-} ]]; then
    python3 scripts/verify/e2e_report.py "$SUPERPOWERS_E2E_REPORT_DIR/junit.xml" "$SP_E2E_INVENTORY" "$shard"
  fi
else
  timed "$prefix-e2e" "${playwright[@]}" test plugins/superpowers/tests/e2e/compose.spec.js plugins/superpowers/tests/e2e/exclusive-creation.spec.js "${e2e_args[@]}"
fi
timed "$prefix-plugin-deactivate" compose exec -T --user www-data glpi php bin/console plugin:deactivate superpowers --no-interaction
lifecycle disabled
timed "$prefix-plugin-uninstall" compose exec -T --user www-data glpi php bin/console plugin:uninstall superpowers --no-interaction
lifecycle uninstalled
