#!/usr/bin/env bash
# Offline rehearsal. Pass the original GitHub v2.11.0 archive; build 3.2.0 locally.
set -euo pipefail
cd "$(dirname "$0")/../.."
archive=${1:?Provide ticketmailer-2.11.0.tar.gz}
test "$(sha256sum < "$archive" | cut -d' ' -f1)" = b47644c1ffcdea193251eadff67f82b7f4056d3305f350b058aedca1e6073932
mkdir -p .cache
work=$(mktemp -d "$PWD/.cache/upgrade-211-XXXXXX")
export SP_PACKAGES="$work/plugins" RELEASE_PLUGIN_DIR="$work/plugins" RELEASE_FIXTURE_DIR="$PWD/docker/glpi"
export RELEASE_HTTP_PORT=0 RELEASE_MAIL_PORT=0
mkdir "$SP_PACKAGES"
dc() {
    docker --context "${SUPERPOWERS_DOCKER_CONTEXT:-rootless}" compose --env-file /dev/null -p "upgrade-211-$$" \
        -f scripts/release/compose.yml -f scripts/integration/compose.yml "$@"
}
php() { dc exec -T --user www-data glpi php "$@"; }
plugin() { php bin/console --no-interaction "plugin:$@"; }
fixture() { php -- "$1" < plugins/superpowers/tests/upgrade-211.php; }
sql() { dc exec -T db mariadb -uglpi -pglpi --batch --skip-column-names glpi -e "$1"; }
migrate() { php plugins/superpowers/bin/migrate.php "$@"; }
unchanged() {
    dc exec -T db mariadb-dump -uglpi -pglpi --no-create-info --skip-comments --order-by-primary glpi \
        glpi_tickets glpi_itilfollowups glpi_documents glpi_documents_items glpi_profilerights glpi_profiles_users \
        glpi_queuednotifications glpi_plugin_ticketmailer_logs glpi_plugin_ticketmailer_configs glpi_plugin_ticketmailer_reply_policies \
        glpi_plugin_agentnotifications_preferences | sha256sum
}
cleanup() {
    dc down --volumes --rmi local >"$work/cleanup" 2>&1 || { echo "Check cleanup: $work" >&2; exit 1; }
    rm -rf -- "$work"
}
dc config -q
test -z "$(dc ps -aq)"
trap cleanup EXIT
python3 scripts/release/release.py build --out "$work/dist"
python3 scripts/release/release.py verify --out "$work/dist"
tar -xzf "$archive" -C "$SP_PACKAGES"
dc up -d --build --wait --wait-timeout 120 >"$work/start" 2>&1 || { tail -15 "$work/start"; exit 1; }
plugin install ticketmailer --username=glpi
plugin activate ticketmailer
fixture defaults
if [[ ${2:-} == --defaults ]]; then
    plugin deactivate ticketmailer
    mv "$SP_PACKAGES/ticketmailer" "$work/"
    tar -xzf "$work/dist/superpowers-3.2.0.tar.gz" -C "$SP_PACKAGES"
    plugin install superpowers --username=glpi
    migrate check
    migrate import --offline
    plugin activate superpowers
    fixture verify-defaults
    exit 0
fi
id=$(fixture seed)
[[ $id =~ ^[1-9][0-9]*$ ]] || { echo "$id"; exit 1; }
before=$(unchanged)
dc exec -T db mariadb-dump -uglpi -pglpi --single-transaction glpi >"$work/backup.sql"
dc exec -T glpi tar -cf - files/_plugins/ticketmailer >"$work/documents.tar"
plugin deactivate ticketmailer
mv "$SP_PACKAGES/ticketmailer" "$work/"
tar -xzf "$work/dist/superpowers-3.2.0.tar.gz" -C "$SP_PACKAGES"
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
! grep -Eq ':[1-9]' "$work/repeat" || exit 1
migrate check
plugin activate superpowers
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
