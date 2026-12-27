#!/usr/bin/env bash
# Offline rehearsal. Pass the original GitHub v2.11.0 archive; use the verified Superpowers candidate.
set -euo pipefail
cd "$(dirname "$0")/../.."
[[ $# == 1 || ( $# == 2 && ( $2 == --defaults || $2 == --check-only ) ) ]] || exit 2
case_name=upgrade-211
if [[ ${2:-} == --defaults ]]; then case_name+=-defaults; fi
version=$(<plugins/superpowers/VERSION)
source scripts/release/ci-network.sh
source scripts/release/extract.sh
mkdir -p .cache
work=$(mktemp -d "$PWD/.cache/upgrade-211-XXXXXX")
# Hash the private copy we actually extract. Never fetch a missing predecessor.
archive="$work/ticketmailer.tar.gz"
trap 'rm -rf -- "$work"' EXIT
if ! [[ -f $1 ]] || ! cp -- "$1" "$archive" ||
    [[ $(sha256sum < "$archive" | cut -d' ' -f1) != b47644c1ffcdea193251eadff67f82b7f4056d3305f350b058aedca1e6073932 ]]; then
    echo 'Missing or invalid Ticketmailer 2.11.0 archive; set SUPERPOWERS_TICKETMAILER_211_ARCHIVE' >&2
    exit 1
fi
echo "Ticketmailer 2.11.0 SHA-256 verified for $case_name -> $version"
if [[ ${2:-} == --check-only ]]; then exit 0; fi
export SP_PACKAGES="$work/plugins" RELEASE_PLUGIN_DIR="$work/plugins" RELEASE_FIXTURE_DIR="$PWD/docker/glpi"
export RELEASE_HTTP_PORT=${SP_HTTP_PORT:-0} RELEASE_MAIL_PORT=${SP_MAIL_PORT:-0}
source scripts/toolchain.env
export RELEASE_GLPI_VERSION="$GLPI_PRIMARY" RELEASE_GLPI_SHA256="$GLPI_PRIMARY_SHA256"
source scripts/release/stack-exec.sh
stack_docker=(docker --context "${RELEASE_DOCKER_CONTEXT:-${SUPERPOWERS_DOCKER_CONTEXT:-rootless}}")
project="upgrade-211-$(od -An -N8 -tx1 /dev/urandom | tr -d ' ')"
overlay=()
build=--build
cleanup_images=(--rmi local)
if [[ -n $image_id ]]; then
    use_glpi_image "$work/image.yml"
    overlay=(-f "$work/image.yml")
    build=--no-build
    cleanup_images=()
fi

mkdir "$SP_PACKAGES"
dc() {
    "${stack_docker[@]}" compose --env-file /dev/null -p "$project" \
        -f scripts/release/compose.yml -f scripts/integration/compose.yml "${overlay[@]}" "$@"
}
php() { dc exec -T --user www-data glpi php "$@"; }
plugin() { php bin/console --no-interaction "plugin:$@"; }
fixture() { php -- "$1" "$version" < plugins/superpowers/tests/upgrade-211.php; }
sql() { dc exec -T db mariadb -uglpi -pglpi --batch --skip-column-names glpi -e "$1"; }
migrate() { php plugins/superpowers/bin/migrate.php "$@"; }
unchanged() {
    dc exec -T db mariadb-dump -uglpi -pglpi --no-create-info --skip-comments --order-by-primary glpi \
        glpi_tickets glpi_itilfollowups glpi_documents glpi_documents_items glpi_profilerights glpi_profiles_users \
        glpi_queuednotifications glpi_plugin_ticketmailer_logs glpi_plugin_ticketmailer_configs glpi_plugin_ticketmailer_reply_policies \
        glpi_plugin_agentnotifications_preferences | sha256sum
}
cleanup() {
    # The GLPI restart resets its cgroup counters; do not report a partial total.
    if [[ $case_name == upgrade-211-defaults && -n ${SUPERPOWERS_EVIDENCE_DIR:-} ]]; then
        python3 scripts/ci-containers.py "$case_name" "${stack_docker[2]}" "$project" || echo 'Container metrics unavailable' >&2
    fi
    dc down --volumes "${cleanup_images[@]}" >"$work/cleanup" 2>&1 || { echo "Check cleanup: $work" >&2; exit 1; }
    rm -rf -- "$work"
}
assets=${RELEASE_ASSET_DIR:-$work/dist}
if [[ -z ${RELEASE_ASSET_DIR:-} ]]; then
    python3 scripts/release/release.py build --out "$assets"
fi
python3 scripts/release/release.py verify --out "$assets"
tar -xzf "$archive" -C "$SP_PACKAGES"
chmod -R a+rX "$SP_PACKAGES"
dc config -q
existing=$(dc ps -aq)
test -z "$existing"
register_stack "${stack_docker[2]}" "$project"
trap cleanup EXIT
dc up -d "$build" --wait --wait-timeout 120 >"$work/start" 2>&1 || {
    python3 scripts/verify/stack_failure.py "$work/start" "${stack_docker[2]}" "$project"
    exit 1
}
plugin install ticketmailer --username=glpi
plugin activate ticketmailer
fixture defaults
if [[ ${2:-} == --defaults ]]; then
    plugin deactivate ticketmailer
    mv "$SP_PACKAGES/ticketmailer" "$work/"
    extract_package "$assets/superpowers-$version.tar.gz" "$SP_PACKAGES"
    chmod -R a+rX "$SP_PACKAGES/superpowers"
    plugin install superpowers --username=glpi
    migrate check
    migrate import --offline
    plugin activate superpowers
    fixture verify-defaults
    curl --max-time 5 -fsS "http://$(dc port mailpit 8025)/api/v1/info" >"$work/mail"
    grep -Eq '"Messages"[[:space:]]*:[[:space:]]*0[,}]' "$work/mail"
    exit 0
fi
id=$(fixture seed)
[[ $id =~ ^[1-9][0-9]*$ ]] || { echo "$id"; exit 1; }
before=$(unchanged)
dc exec -T db mariadb-dump -uglpi -pglpi --single-transaction glpi >"$work/backup.sql"
dc exec -T glpi tar -cf - files/_plugins/ticketmailer >"$work/documents.tar"
plugin deactivate ticketmailer
mv "$SP_PACKAGES/ticketmailer" "$work/"
extract_package "$assets/superpowers-$version.tar.gz" "$SP_PACKAGES"
chmod -R a+rX "$SP_PACKAGES/superpowers"
plugin install superpowers --username=glpi
migrate check
sql "INSERT INTO glpi_configs(context,name,value) VALUES ('plugin:superpowers','creation_0_4','standard')"
if migrate import --offline >"$work/conflict" 2>&1; then exit 1; fi
grep -F 'Conflicting target configuration: creation_0_4' "$work/conflict"
sql "DELETE FROM glpi_configs WHERE context='plugin:superpowers' AND name='creation_0_4'"
sql "CREATE TRIGGER stop_copy BEFORE INSERT ON glpi_plugin_superpowers_logs FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='simulated write failure'"
if migrate import --offline >"$work/error" 2>&1; then exit 1; fi
grep -F 'simulated write failure' "$work/error" | cut -c1-90
sql 'DROP TRIGGER stop_copy'
test "$(sql 'SELECT COUNT(*) FROM glpi_plugin_superpowers_notification_preferences')" = 0
test "$(sql "SELECT COUNT(*) FROM glpi_configs WHERE context='plugin:superpowers' AND name='creation_0_4'")" = 0
migrate import --offline
migrate import --offline | tee "$work/repeat"
grep -F 'import OK' "$work/repeat"
if grep -Eq ':[[:space:]]*[1-9]' "$work/repeat"; then exit 1; fi
migrate check
plugin activate superpowers
# Reboot GLPI without recreating the container or resetting the database.
instance=$(dc ps -q glpi)
test -n "$instance"
dc restart glpi
dc up -d --no-build --no-recreate --wait --wait-timeout 120
test "$(dc ps -q glpi)" = "$instance"
fixture verify
test "$(unchanged)" = "$before"
sql "UPDATE glpi_configs SET value='{\"mailer\":true}' WHERE context='plugin:superpowers' AND name='modules'"
node scripts/integration/upgrade-211.cjs "http://$(dc port glpi 80)" "$id"
plugin deactivate superpowers
mv "$SP_PACKAGES/superpowers" "$work/"
mv "$work/ticketmailer" "$SP_PACKAGES/"
# Restore only this new project's disposable database and plugin documents.
sql 'DROP DATABASE glpi; CREATE DATABASE glpi CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci'
dc exec -T db mariadb -uglpi -pglpi glpi <"$work/backup.sql"
dc exec -T glpi rm -rf files/_plugins/superpowers files/_plugins/ticketmailer
dc exec -T glpi tar -xf - <"$work/documents.tar"
fixture restore
test "$(unchanged)" = "$before"
curl --max-time 5 -fsS "http://$(dc port mailpit 8025)/api/v1/info" >"$work/mail"
grep -Eq '"Messages"[[:space:]]*:[[:space:]]*0[,}]' "$work/mail"
echo 'Ticketmailer 2.11.0 direct upgrade, restart and restore OK; Mailpit empty'
