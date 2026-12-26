#!/usr/bin/env bash
# Sourced only by suite.sh in its disposable project. No host mail or credentials.
spam_sink() {
    curl --fail --silent --show-error --max-time 5 "http://127.0.0.1:$RELEASE_MAIL_PORT/api/v1/messages?limit=1" |
        node -p 'JSON.parse(require("fs").readFileSync(0)).total'
}
spam_checks() {
    local before dir name
    before=$(spam_sink)
    [[ $before =~ ^[0-9]+$ ]]
    dir=$(dc exec -T --user www-data glpi mktemp -d /tmp/spam.XXXXXXXX)
    [[ $dir == /tmp/spam.???????? ]]
    dc exec -T --user www-data glpi openssl req -x509 -newkey rsa:2048 -nodes -days 1 \
        -subj /CN=127.0.0.1 -addext subjectAltName=IP:127.0.0.1 -keyout "$dir/key" -out "$dir/cert" 2>"$work/cert.log"
    for name in policy mark transport collector inbound; do
        dc exec -T --user www-data glpi tee "$dir/$name.php" <"plugins/superpowers/tests/spam-$name.php" >/dev/null
        dc exec -T --user www-data glpi timeout 40 php -d openssl.cafile="$dir/cert" "$dir/$name.php" | tee "$work/spam-$name.log"
    done
    grep -q '^OK rollback clean' "$work/spam-policy.log"
    grep -q '^OK mark audit' "$work/spam-mark.log"
    grep -q '^OK Laminas' "$work/spam-transport.log"
    grep -q '^OK native attachment' "$work/spam-collector.log"
    grep -q '^OK disable guard' "$work/spam-inbound.log"
    grep -q '^OK purge source while disabled' "$work/spam-inbound.log"
    [[ $(spam_sink) == "$before" ]]
    echo 'Packaged spam checks OK, Mailpit unchanged'
}
spam_checks
