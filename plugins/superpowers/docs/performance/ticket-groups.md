# Ticket groups and sidebar counts

Run from the repository root with the local GLPI 12.0.3 image and pinned database
and Mailpit images already present. Use only a **new disposable** rootless Compose
project. The PHP fixture requires the default admin, one database connection and
MariaDB sequence tables. Temporary tables shadow tickets and actors for the CLI
connection. No plugin activation or imported data is required.

~~~bash
set -euo pipefail
export SUPERPOWERS_HTTP_PORT=0 SUPERPOWERS_MAIL_PORT=0
project="groups-$(date +%s)-$$-sp1"
stack() { docker --context rootless compose --env-file /dev/null -f docker-compose.yml -p "$project" "$@"; }
stack config -q
trap 'stack down -v' EXIT
stack up -d --wait --wait-timeout 600 --no-build --pull never
bench=plugins/superpowers/tests/performance/ticket-groups.php
git show 96b0a64:plugins/superpowers/src/TicketGroups.php | stack exec -T glpi tee /tmp/TicketGroups-before.php >/dev/null
stack exec -T -e SP_GROUPS_BASELINE=1 glpi php < "$bench"
stack exec -T glpi php < "$bench"
node --test plugins/superpowers/tests/{overview-counts,ticket-list}.test.js
~~~

## Local comparison

GLPI 12.0.3, PHP 8.6.0, MariaDB 13.1.2. One warm-up, then seven samples
per case. Median [min, max] in ms. 30,000 synthetic tickets plus one deleted
record; one in three tickets assigned. The baseline uses the original group
implementation and the count sequence from 96b0a64 with the same preset
criteria as the candidate. Times include GLPI search construction, database
work and PHP result processing, not login, HTTP or browser rendering.

| Work | Before | After |
| --- | ---: | ---: |
| Status ascending | 74.78 [63.69, 86.22] | 17.04 [15.59, 21.87] |
| Priority descending | 71.61 [65.85, 83.88] | 19.31 [17.51, 24.05] |
| Assignee (fallback) | 160.10 [153.38, 176.52] | 186.33 [151.27, 210.03] |
| All count | 8.38 [8.14, 9.36] | 7.18 [6.95, 7.44] |
| My open count | 23.24 [21.71, 24.27] | 19.19 [18.89, 26.54] |
| Only My tickets expanded (11 vs 3 presets computed) | 138.57 [132.83, 149.34] | 60.02 [51.77, 71.41] |

All six output hashes matched, including sorted page membership, jump offsets
and the visible subset of badges. A separate restricted central profile check
returned only the single requested ticket it could read. The sidebar measurement
models the open section, not subsequent expansion of other sections. The browser
fixture separately verifies that a hidden panel sends no requests, opening a
section requests its own keys and native saved-search badges remain intact.

The database still evaluates the permission-filtered result. For simple status
and priority primary sorts, it returns aggregated counts plus requested member
IDs instead of every row. Last-sample incremental PHP peak usage fell from
2,425,496 to 61,720 bytes for status and from 2,507,608 to 61,504 for priority.
Date grouping also has an aggregate path (below). Other dimensions, complex
filters, unsupported sorts and pages with more than
1,000 requested IDs retain the full native ordered scan. No speedup is claimed
for that fallback or for individual counts under varying host load. Separate
native count SQL is used only when GLPI would itself use that total; otherwise
GLPI computes it. No result or permission cache is introduced.

## Date grouping

Use the same fixture with the pre-date-aggregation version of TicketGroups.php
from 90de445. The fixture distributes creation and update timestamps across
14 days and checks both directions against an equivalent nested filter that
uses the native ordered scan. GLPI 12.0.3, PHP 8.6.1, 30,000 tickets, one
warm-up and seven samples. Median in ms for the summary, not page load:

| Primary sort | Before | After |
| --- | ---: | ---: |
| Updated ascending | 54.80 | 20.29 |
| Updated descending | 59.32 | 17.15 |
| Created ascending | 53.74 | 17.07 |
| Created descending | 51.90 | 17.27 |

All four output hashes matched. Last-sample incremental PHP peak usage dropped
from 2,425,872 to 57,800 bytes. The database still evaluates the native search
and returns period counts and membership for requested IDs.
