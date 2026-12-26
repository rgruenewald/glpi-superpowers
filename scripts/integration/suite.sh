#!/usr/bin/env bash
# Disposable GLPI 12 package integration. No shared dev volumes or external SMTP.
set -euo pipefail
cd "$(dirname "$0")/../.."
source scripts/release/ci-network.sh
mkdir -p .cache
work=$(mktemp -d "$PWD/.cache/superpowers-test-XXXXXX")
export SP_PACKAGES="$work/plugins"
mkdir "$SP_PACKAGES"
# Base compose interpolation precedes !override; only the overlay mounts plugins.
export RELEASE_PLUGIN_DIR="$SP_PACKAGES" RELEASE_FIXTURE_DIR="$PWD/docker/glpi"
export RELEASE_HTTP_PORT=${SP_HTTP_PORT:-18763} RELEASE_MAIL_PORT=${SP_MAIL_PORT:-18764}
source scripts/toolchain.env
export RELEASE_GLPI_VERSION="$GLPI_PRIMARY" RELEASE_GLPI_SHA256="$GLPI_PRIMARY_SHA256"
source scripts/release/stack-exec.sh
stack_docker=(docker --context "${RELEASE_DOCKER_CONTEXT:-${SUPERPOWERS_DOCKER_CONTEXT:-rootless}}")
project="superpowers-test-$(od -An -N8 -tx1 /dev/urandom | tr -d ' ')"
overlay=()
build=--build
cleanup_images=(--rmi local)
if [[ -n $image_id ]]; then
    use_glpi_image "$work/image.yml"
    overlay=(-f "$work/image.yml")
    build=--no-build
    cleanup_images=()
fi
dc() {
    if [[ $1 == exec && $2 == -T && -n $stack_glpi_id ]]; then
        stack_exec "${@:3}"
        return
    fi
    "${stack_docker[@]}" compose --env-file /dev/null -p "$project" \
        -f scripts/release/compose.yml -f scripts/integration/compose.yml "${overlay[@]}" "$@"
}
cleanup() {
    if [[ -n ${SUPERPOWERS_EVIDENCE_DIR:-} ]]; then
      python3 scripts/ci-containers.py superpowers-integration "${RELEASE_DOCKER_CONTEXT:-${SUPERPOWERS_DOCKER_CONTEXT:-rootless}}" "$project" || echo 'Container metrics unavailable' >&2
    fi
    timed suite-cleanup dc down --volumes "${cleanup_images[@]}" >"$work/cleanup.log" 2>&1 || { echo "Check cleanup: $work" >&2; exit 1; }
    rm -rf -- "$work"
}
php() { dc exec -T --user www-data glpi php "$@"; }
plugin() { local op=$1; shift; php bin/console --no-interaction "plugin:$op" "$@"; }
lifecycle() { php -- "$@" < scripts/release/lifecycle.php; }
install() {
    plugin install "$1" --username=glpi
    plugin activate "$1"
}
source scripts/ci-timing.sh
ui() { timed "suite-ui-$*" node scripts/integration/ui.cjs "$@"; }
queue() { timed "suite-queue-$1" php /opt/suite/queue.php "$1"; }

dc config -q >/dev/null 2>&1
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
source scripts/release/extract.sh
if [[ $# == 0 ]]; then
    RELEASE_ASSET_DIR="$work/mail"
    unset RELEASE_ARCHIVE_HASHES
    python3 scripts/release/release.py build --out "$RELEASE_ASSET_DIR"
elif [[ $* != --ci ]]; then
    echo "Usage: $0 [--ci]" >&2
    exit 2
else
    test -s "${RELEASE_ARCHIVE_HASHES:?CI archive hashes required}"
fi
python3 scripts/release/release.py verify --out "$RELEASE_ASSET_DIR"
extract_package "$RELEASE_ASSET_DIR/superpowers-$(<plugins/superpowers/VERSION).tar.gz" "$SP_PACKAGES"
# Only the verified package mount must be readable by www-data, even with umask 077.
chmod -R a+rX "$SP_PACKAGES"
register_stack "${stack_docker[2]}" "$project"
timed suite-startup dc up -d "$build" --wait --wait-timeout 120 >"$work/start.log" 2>&1 || {
    python3 scripts/verify/stack_failure.py "$work/start.log" "${stack_docker[2]}" "$project"
    exit 1
}
stack_bind dc glpi
timed suite-install install superpowers
lifecycle superpowers:active
SP_FIXTURE='{}' ui fresh
check_upgrade() {
    php -- seed < plugins/superpowers/tests/upgrade.php
    plugin deactivate superpowers
    plugin install superpowers --username=glpi --force
    plugin activate superpowers
    php -- verify < plugins/superpowers/tests/upgrade.php
    plugin deactivate superpowers
    plugin uninstall superpowers
    lifecycle superpowers:uninstalled
}
timed suite-upgrade check_upgrade
check_legacy() {
    plugin install superpowers --username=glpi
    php -- seed < scripts/integration/legacy.php
    php plugins/superpowers/bin/migrate.php check
    php plugins/superpowers/bin/migrate.php import --offline
    php plugins/superpowers/bin/migrate.php import --offline
    php -- verify < scripts/integration/legacy.php
    plugin activate superpowers
}
timed suite-legacy check_legacy
SP_FIXTURE=$(timed suite-fixture php /opt/suite/fixture.php)
export SP_FIXTURE
ui on
timed suite-activity php < plugins/superpowers/tests/ticket-activity.php
queue off
ui both fallback
timed suite-standard php /opt/suite/fixture.php standard
ui both fallback disable
queue enable
queue on
ui preferences
plugin deactivate superpowers
lifecycle superpowers:disabled
ui off
plugin activate superpowers
queue on
plugin deactivate superpowers
plugin uninstall superpowers
lifecycle superpowers:uninstalled
# Keep the synthetic mail rules and tickets out of the upgrade and queue fixtures.
install superpowers
timed suite-spam source scripts/integration/spam.sh
ui spam-switches
plugin deactivate superpowers
plugin uninstall superpowers
lifecycle superpowers:uninstalled
echo 'Packaged Superpowers integration OK'
