# Isolated GLPI development stacks

Run commands at the repository root in a trusted checkout. Use Linux, Git,
Python 3.11+ with PyYAML, ACL tools and Docker Compose v2 with the local
**rootless** context. If your pinned Python lacks PyYAML, set
`SUPERPOWERS_DEV_PYTHON` to an interpreter with PyYAML installed. No global
CLI installation is required. The first run may build the local GLPI image.

## Work on a feature

~~~sh
scripts/dev worktree start
scripts/dev worktree status --json
scripts/dev worktree stop
~~~

Run `scripts/dev` for help. Use `scripts/dev doctor` for setup or troubleshooting,
not before every start: it checks all registered stacks, not just this checkout.

### T3 workflow

Create a separate worktree for each independent topic. No service is needed
for documentation or other offline work. In the local T3 project, **Dev starten & öffnen**
starts or resumes that checkout, checks readiness and opens GLPI in the host's
browser. For T3's own preview use the printed URL (the action's automatic
preview requires a fixed URL before ports have been assigned). **Dev: GLPI-Link**
and **Dev: Mailpit-Link** print the current addresses without starting services.
These actions use the host's `~/.local/bin/glpi-sp` wrapper, not a plugin dependency.

New hostnames include a sanitized branch label and unique suffix. The address
is fixed at creation even if the branch changes; status shows the current branch.
Older stacks retain their original addresses. Start also synchronizes the local
GLPI application name (including the tab title) with the branch label and a
short instance ID. After switching back from an older controller, use start
once to restore the branch-specific base URL. Changes to bind-mounted sources
need no deployment. Restart after version or migration changes. Keep the main
worktree as a separate reference, not a destination for unmerged changes.

On settle, the local T3 stop action runs `scripts/dev worktree settle` in managed
feature checkouts. It stops services without removing persistent volumes and
skips absent stacks. Older checkouts without this action require manual stop.
Use the overview to identify abandoned paths before confirming any removal.

### COMPUTE WINS: protect active work during settle

For continued use or a parallel manual session, take a hold on the current
feature stack before the other task settles. Use its ID from status and a
unique, non-sensitive label (letters, digits, underscores or hyphens, up to 48).

~~~sh
scripts/dev worktree hold --expect-id ID --holder my-check
scripts/dev worktree status --json
scripts/dev worktree release --expect-id ID --holder my-check
scripts/dev worktree settle --expect-id ID
scripts/dev worktree status --json
~~~

Run the last settle only as the owner after confirming no one still needs the
stack. A changed ID is rejected. Repeating a hold with the same label is
idempotent. Holds persist until explicitly released; release does not itself
stop anything. Both automatic and explicit settle skip held stacks. Check
`settle_holds` and `services` in JSON status. Holds do not block deliberate
stop, maintenance or removal commands. They are coordination, not access
control or automatic detection of browser activity.

Use the printed GLPI and Mailpit URLs in a browser supporting *.localhost.
Unique hostnames isolate login cookies; changing ports alone does not.
Only loopback ports are published. Never forward these services to a public
interface. Use synthetic data only. The local administrator is glpi / glpi.

With Docker Engine 25+ and Compose 2.25+, newly created stacks check database
and GLPI readiness every second during startup. Normal health intervals and
existing stacks stay unchanged. There is no need to reset existing data.

On an existing database, the GLPI entrypoint runs `db:update` before starting
the web server. A nonzero exit stops startup. Check the migration error before
retrying. An up-to-date database returns zero and needs no intervention.

Each worktree has its own Compose project, ports, database, config, files and
Mailpit. Starting again resumes the existing stack. Stop retains the volumes;
Mailpit messages are ephemeral. Use `worktree restart` to restart services,
`worktree reset` to replace all local data with a fresh copy (new URLs), and
`worktree finish` to remove that stack without deleting the Git checkout.
Replacement and removal require typing `delete`. They remove stack-local
pre-update backups too. A failed replacement import leaves the old stack intact.

`scripts/bootstrap-worktree --managed` also installs dependencies and the
pre-push hook. The legacy bootstrap without this flag still uses its own
project/port overrides and may copy the shared database. The legacy shared
stack and its test commands are separate; see the [E2E recipe](../verification/docker-e2e.md).
Do not point destructive test suites at curated stacks.

## Build a reusable template

Use a stable checkout (normally main) for these steps. The template retains
its original checkout's bind mounts. Finish it before removing that checkout.

~~~sh
scripts/dev fixtures seed
scripts/dev fixtures status --json
# Edit synthetic records in the template's GLPI instance.
scripts/dev snapshot create
scripts/dev snapshot list
scripts/dev fixtures stop
~~~

The generator creates 35 demo users, 150 tickets, 50 documents, 30 knowledge
articles and sample groups, templates and assets. It enables all modules only
in this demo database. Try demo01 (technician) or demo02 (self-service),
password Nordlicht!42. The first 20 tickets are reference cases: DEMO-003
has multiple attachments, DEMO-004 an inline image, DEMO-005 a private note,
DEMO-007 a long timeline and DEMO-017 an overdue ticket. The original IDs are
in catalog.json. No database or uploaded documents are versioned.

- `fixtures seed` refuses to replace an existing template. `fixtures start`
  resumes it, or creates one from the default snapshot or fresh fixtures.
  `fixtures finish` removes the template stack but keeps published snapshots.
- `snapshot create` briefly stops the template web service, exports SQL,
  config and files (excluding transient directories), then verifies a separate
  restore, record counts and active document hashes before changing the default.
- `snapshot validate [ID]` repeats the disposable restore. `snapshot restore [ID]`
  replaces the template, **not** the default. Omit ID for the current snapshot.
  Create another snapshot to publish edits. Existing worktrees do not change.
- Without a default snapshot, new worktrees and resets generate fresh fixtures.

### Automatic database cache

The first worktree created or reset from a snapshot imports the SQL dump.
Before GLPI starts, the controller shuts down that new database cleanly and
archives its data directory. Only a successful restore and validation publish
the cache. Subsequent worktrees unpack a private copy into a new volume.
They never share a running database, and changes made in one checkout are
not part of the cache. Existing stacks, template restores and snapshot
validation do not use it.

One local cache per repository is kept in the private state directory under
`instances/database.tar.gz` and `instances/database.json`. It contains database
contents and MariaDB system accounts; keep it private like the snapshot.
The cache is optional. When no controller is running, both files can be
removed without deleting snapshots or worktrees. A changed snapshot manifest,
pinned database image, database configuration or host architecture causes a
fresh SQL import. A damaged archive is ignored. If a cached restore fails,
the controller discards only the new stack and retries once from SQL on
fresh volumes. Use only trusted local snapshots and cache files.

## Maintenance

`scripts/dev environments` lists managed projects and resource usage.
`scripts/dev stop-all` stops all managed projects including the template.
`scripts/dev cleanup` asks before removing an orphan or incomplete build.
If a reset or template restore stops after publishing its replacement, run
`scripts/dev worktree status` or `scripts/dev fixtures status` respectively.
The controller verifies both stacks and uses the recorded predecessor ID and
owner to finish retirement. Recovery can be retried and does not stop or delete
the previous stack. Review its ID in `scripts/dev environments` before confirming
removal with `scripts/dev cleanup`. Unrelated or older duplicate ready entries
without a unique replacement link remain ambiguous; do not guess by age.

Different updated worktrees can start, stop and query services concurrently.
Commands within a worktree serialize. Image preparation and port reservation
use separate locks. Maintenance, snapshots, template operations and older
controllers still take the exclusive repository lock, so they can delay starts. Never run cleanup
with a temporarily unmounted checkout. Unmanaged Docker projects are out of scope.

Keep the private state directory outside Git. It defaults to
`$XDG_STATE_HOME/superpowers-worktrees/<repository-hash>/` (fallback
`~/.local/state`). It contains instance metadata, private diagnostics and
snapshots with database contents and encryption keys. Restore only trusted
local snapshots. Checksums detect corruption, not malicious replacements.
Do not edit Compose metadata or change the daemon behind a managed stack.
Schema changes trigger a private backup before plugin reinstallation; plugin
downgrades and edited recorded migrations are rejected.

Keep historical `sql/update-*.sql` files byte-for-byte unchanged. These are
historical records, not a sequence to replay: both 1.3.0 and 1.3.1 mention
`open_reply_on_ticket`. GLPI's guarded `migrateSchema()` adds missing fields
and indexes, including `idx_followup`. For schema changes keep that method and
`sql/install.sql` in sync, add a new versioned SQL file and append its SHA-256
and basename to `plugins/superpowers/tests/static/migrations.sha256`. Never
replace existing entries or edit snapshot manifests to make a check pass.

Two historical filenames do not match the plugin version. The 4.0.0 code
already includes both changes relative to 3.4.1:

| Immutable SQL record | Change applied by the GLPI update |
| --- | --- |
| `update-3.4.3.sql` | Spam events: `hold_message_id` and `idx_hold_message` |
| `update-3.4.4.sql` | Spam cursors: `cycle_max_uid` |

Do not wait for those version numbers or replay these files manually.
If 3.4.3 or 3.4.4 needs a new schema change, use `update-3.4.3-additional.sql`
or `update-3.4.4-additional.sql` respectively. Both names match the existing
`update-*.sql` inventory without replacing a recorded migration.

After Docker image
source changes rebuild the local tag with the version in docker/glpi/Dockerfile:

~~~sh
docker --context rootless build -t glpi-sp-local:12.0.3 docker/glpi
~~~

Run `python3 -m unittest discover -s scripts/development -v` for offline tests.
For a real smoke test use a separate temporary XDG_STATE_HOME, seed, create a
snapshot, start two worktrees and verify independent tickets and Mailpit inboxes.
Reset one, check the other is unchanged, then finish the two stacks and template
before removing the temporary state directory.
