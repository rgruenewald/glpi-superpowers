#!/usr/bin/env bash
# Disposable source-tree patch smoke, separate from packaged release verification.
# For another patch, supply RELEASE_GLPI_VERSION and RELEASE_GLPI_SHA256 together.
set -euo pipefail
cd "$(dirname "$0")/../.."
source scripts/release/ci-network.sh
source scripts/toolchain.env
if [[ $# == 1 && $1 == --previous ]]; then
    # Last reviewed 12.0.2 archive (081ed86^:scripts/toolchain.env).
    RELEASE_GLPI_VERSION=12.0.2
    RELEASE_GLPI_SHA256=028d9d275cf747600bbbefe072fd0724c1d4e7eee18378e696fea60a73d50359
    shift
elif [[ -z ${RELEASE_GLPI_VERSION:-} && -z ${RELEASE_GLPI_SHA256:-} ]]; then
    RELEASE_GLPI_VERSION=$GLPI_PRIMARY
    RELEASE_GLPI_SHA256=$GLPI_PRIMARY_SHA256
fi
[[ ${RELEASE_GLPI_VERSION:-} =~ ^12[.]0[.][0-9]+$ && ${RELEASE_GLPI_SHA256:-} =~ ^[0-9a-f]{64}$ ]] || {
    echo 'Supply both GLPI 12.0.x version and reviewed SHA256.' >&2; exit 2;
}
export RELEASE_GLPI_VERSION RELEASE_GLPI_SHA256 RELEASE_HTTP_PORT=0 RELEASE_MAIL_PORT=0
export SUPERPOWERS_DOCKER_CONTEXT=${SUPERPOWERS_DOCKER_CONTEXT:-rootless}
export COMPOSE_DISABLE_ENV_FILE=1 COMPOSE_FILE="$PWD/scripts/release/compose.yml"
unset COMPOSE_PROFILES COMPOSE_ENV_FILES
COMPOSE_PROJECT_NAME="workspace-$(od -An -N8 -tx1 /dev/urandom | tr -d ' ')-sp2"
export COMPOSE_PROJECT_NAME
export SUPERPOWERS_E2E_REPORT_DIR="${SUPERPOWERS_EVIDENCE_DIR:-$PWD/.cache}/$COMPOSE_PROJECT_NAME"
work=$(mktemp -d)
export RELEASE_PLUGIN_DIR="$work/superpowers" RELEASE_FIXTURE_DIR="$work/fixtures"
source scripts/release/stack-exec.sh
stack_docker=(timeout 600 docker --context "$SUPERPOWERS_DOCKER_CONTEXT")
dc() {
    if [[ $1 == exec && $2 == -T && -n $stack_glpi_id ]]; then
        stack_exec "${@:3}"
        return
    fi
    "${stack_docker[@]}" compose "$@"
}
php() { dc exec -T --user www-data glpi php "$@"; }
started=0
cleanup_images=(--rmi local)
cleanup() {
    if [[ -n ${SUPERPOWERS_EVIDENCE_DIR:-} ]]; then
      python3 scripts/ci-containers.py workspace-smoke "$SUPERPOWERS_DOCKER_CONTEXT" "$COMPOSE_PROJECT_NAME" || echo 'Container metrics unavailable' >&2
    fi
    if (( started )) && ! dc down --volumes "${cleanup_images[@]}" >"$work/down" 2>&1; then
        echo "Check cleanup of $COMPOSE_PROJECT_NAME: $work" >&2
        exit 1
    fi
    rm -rf -- "$work"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
mkdir "$RELEASE_PLUGIN_DIR" "$RELEASE_FIXTURE_DIR"
cp -R plugins/superpowers/{ajax,front,inc,locales,public,sql,src,templates,hook.php,setup.php,logo.png} "$RELEASE_PLUGIN_DIR/"
cp docker/glpi/e2e-fixture.php scripts/release/migration.php "$RELEASE_FIXTURE_DIR/"
chmod -R a+rX "$work"
build=--build
if [[ -n $image_id ]]; then
    [[ $# == 0 && $RELEASE_GLPI_VERSION != 12.0.2 ]] || exit 2
    use_glpi_image "$work/image.yml"
    COMPOSE_FILE+=":$work/image.yml"
    cleanup_images=()
    build=--no-build
elif [[ $# == 1 && $1 == --local-image ]]; then
    # Reuse only an existing GLPI image, never a running stack or its volumes.
    printf 'services:\n  glpi:\n    image: glpi-sp-local:%s\n' "$RELEASE_GLPI_VERSION" >"$work/local.yml"
    COMPOSE_FILE+=":$work/local.yml"
    build=--no-build
elif (( $# )); then
    echo "Usage: $0 [--local-image|--previous]" >&2; exit 2
elif [[ $RELEASE_GLPI_VERSION == 12.0.2 ]]; then
    # 12.0.2 refuses PHP 8.6. Use the reviewed PHP 8.5 Apache image.
    base=php:8.5-apache@sha256:482f5e761acf3dae9115046094165205ec33f6492de9d0f1fc714a634f2b2d5e
    sed "s|^FROM php:.*-apache@sha256:.*|FROM $base AS glpi|" docker/glpi/Dockerfile >"$work/Dockerfile"
    grep -Fxq "FROM $base AS glpi" "$work/Dockerfile"
    printf 'services:\n  glpi:\n    build:\n      dockerfile: "%s/Dockerfile"\n' "$work" >"$work/php85.yml"
    COMPOSE_FILE+=":$work/php85.yml"
fi
dc config -q >/dev/null 2>&1 || { echo 'Invalid Compose model' >&2; exit 1; }
echo "$COMPOSE_PROJECT_NAME: $SUPERPOWERS_E2E_REPORT_DIR"
register_stack "$SUPERPOWERS_DOCKER_CONTEXT" "$COMPOSE_PROJECT_NAME"
started=1
start_log=$(mktemp "$work/start.XXXXXXXX")
dc up -d "$build" --wait --wait-timeout 240 >"$start_log" 2>&1 || {
    python3 scripts/verify/stack_failure.py "$start_log" "$SUPERPOWERS_DOCKER_CONTEXT" "$COMPOSE_PROJECT_NAME"
    exit 1
}
stack_bind_e2e dc
php --version | grep -F 'PHP 8.'
php bin/console --version | grep -Fx "GLPI CLI $RELEASE_GLPI_VERSION"
php bin/console plugin:install superpowers --username=glpi --no-interaction
php bin/console plugin:activate superpowers --no-interaction
SP_WORKSPACE_FIXTURE=$(dc exec -T --user www-data -e SP_DISPOSABLE_WORKSPACE="$COMPOSE_PROJECT_NAME" glpi php <docker/glpi/workspace-fixture.php)
SUPERPOWERS_BASE_URL="http://$(dc port glpi 80)"
SUPERPOWERS_MAIL_URL="http://$(dc port mailpit 8025)"
export SP_WORKSPACE_FIXTURE SUPERPOWERS_BASE_URL SUPERPOWERS_MAIL_URL
timeout 360 node_modules/.bin/playwright test workspace-smoke.spec.js --workers=1
python3 scripts/verify/e2e_report.py "$SUPERPOWERS_E2E_REPORT_DIR/junit.xml"
