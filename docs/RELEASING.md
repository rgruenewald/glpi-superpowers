# Release management

## GLPI Superpowers release contract

Run commands from the repository root. [GLPI Superpowers](../plugins/superpowers/README.md)
is one plugin with key `superpowers`, one VERSION, one Release Please package,
tags `vX.Y.Z` and one set of assets in `dist/`. Appearance, navigation, workspace,
mailer, agent notifications and knowledge base ship together. All modules default to off.
Version 3.0.0 is the first Superpowers baseline, not evidence of publication.
Superpowers does not import data from standalone plugins. Do not overwrite or
uninstall a predecessor to switch products. Back up the database and files and
follow the [installation guide](../plugins/superpowers/docs/INSTALLATION.md).

For ordinary changes, merge a short-lived branch directly into `main` or use a
squash PR, subject to the [integration rules](../CONTRIBUTING.md#integrating-changes).
Use Conventional Commits for the commits on the branch when merging directly
or for the squash commit when using a PR: `fix` for patches, `feat` for minor
versions, and a breaking-change footer or `!` for major versions.

Review the release PR's changelog, compatibility,
migration notes and required checks before merging. No automatic merge.

Keep VERSION, setup.php, CHANGELOG.md and the version manifest aligned. The
retained Release Please configuration is metadata/history, not an Actions
dependency of the local release publisher.
The original Ticketmailer development baseline was 2.3.1 at commit
3c940f2db6c710dd556a6871eb08439366634187. There were no remote tags or releases
when this process was introduced. The baseline is not a historical published
release. The next version follows new Conventional Commits. Never invent old tags.
The bootstrap SHA is ignored after the first managed release.

GLPI Superpowers 4.x advertises GLPI 12.0.0 through 12.0.99 only (ADR 0003).
Packaged integration targets GLPI 12.0.3 / PHP 8.6. Unit CI covers PHP 8.3–8.6.
PHP 8.3 is the plugin minimum; GLPI host requirements also apply. Consult run
evidence for actual verification.

## Local CI and repository protection

Dependency audits, CodeQL source-security analysis, builds and tests run locally,
not in GitHub Actions. See [local security gates](verification/local-security.md)
for the pinned installation, default query suites, high/critical threshold,
coverage limitations and failure tests. No release-only Actions workflow is
introduced: actual release approval is the explicit local publish command.

Preserve PR requirements and unrelated protections. Changing former Actions-backed
Dependency Review/CodeQL requirements is a separate, explicitly authorized
repository-administration operation after the replacement gates and exact commit
have passed. The local scripts never change rulesets or upload analysis artifacts.
Local hooks are bypassable; removing hosted checks means GitHub can no longer
enforce their successful local equivalents.

Repository administration is not performed by release scripts. No release or
marketplace submission is authorized merely by running local checks.

## Daily process

- Routine dependency maintenance covers npm, Composer and the reviewed
dev/test image pins (PHP, Composer, MariaDB, Mailpit) plus the GLPI and shared toolchain pins. Use the latest compatible stable releases,
including major updates, without dropping supported versions. GLPI updates require
the official archive hash, release notes and successful packaged integration.
The advertised compatibility range remains unchanged.
- For development, run `make ci` or `./scripts/ci all` (PHP matrix 8.3–8.6,
  dependency audits, local CodeQL, score.sh, UI performance, and disposable GLPI
  integration). Before a release dry-run, do not additionally run this identical
  full pipeline on the same candidate: the publisher already invokes it. The
  [pre-push profiles](#pre-push-profiles) never apply to publication.
- `scripts/check-local` is wired into `.githooks/pre-push` to prevent pushing unverified commits.
- Update `VERSION`, `setup.php` and `CHANGELOG.md` in `plugins/superpowers/` and its entry in `.release-please-manifest.json`.
- Review practical changes, upgrade notes, migration behavior, and known limitations.
- Build and verify release assets, including one full CI pass, with dry-run protection:
  `python3 scripts/release/publish.py --dry-run`
- When verified and authorized, publish to GitHub:
  `python3 scripts/release/publish.py --publish --ci-mode all`
- `--dry-run` and `--publish` are mutually exclusive. Option names must be spelled out. Publication targets the verified
  commit in the canonical repository. An existing tag must resolve to that commit;
  a failed remote tag lookup stops publication. If the tag is absent, the publisher
  uses GitHub's create-only Git refs API to create it at the verified SHA. A conflict
  stops publication. It rechecks the tag before `gh release create --verify-tag`.
  Protect release tags against updates and deletion: separate API calls cannot
  prevent another writer from moving a tag after verification.
- Publisher dry-run and publication default to all local gates. Explicit
  `--dry-run --ci-mode quick` omits packaged integration, not security analysis.
  Publication refuses both `--ci-mode quick` and `--skip-ci`; neither a
  dry-run nor a successful PR grants release authorization.
- Only after every gate succeeds are assets uploaded and the release published.
  Do not publish manually around failed gates.

Assets: superpowers-X.Y.Z.tar.gz, superpowers.xml, superpowers.spdx.json, SHA256SUMS. The archive has a
single superpowers/ runtime tree (including src/), no vendor/dev/test/agent files, and includes
the shared license and security documentation. Repository tooling, including
root composer.json, is not shipped. No runtime Composer packages are currently
needed; adding one deliberately blocks packaging until its inclusion is designed.

## Release-PR review checklist

Record the following in a review comment or linked verification record. Preserve
Release Please's generated PR body and machine-readable markers. Do not apply the
normal change-PR template by overwriting a generated release PR.

- Administrator impact: practical changes, fixes and known limitations.
- Version consistency: VERSION, setup.php, manifest, documentation and changelog.
- Compatibility: exact GLPI/PHP versions actually tested, separately from the
  advertised range. Never widen compatibility based on unit tests alone.
- Upgrade: backup, migration, configuration changes and any manual steps; explicitly
  state when no special action is needed and why.
- Evidence: release commit/candidate, required CI results, packaged installation,
  migration and delivery checks. Re-run affected checks after candidate changes.
- Security/privacy: permissions, duplicate-send/failure semantics and safe artifacts.
- Package/catalog: expected assets, checksums and XML download/version consistency.

Only mark completed checks as passed. Distinguish unrun checks, existing failures
and uncertainties. Human-readable release notes must remain useful without video.
Optional media follows [Release media](RELEASE-MEDIA.md); it is not a release gate.

## Deterministic offline checks

From the repository root, use Python 3.11+ with the pinned tools on PATH.
The logging tests invoke the CI entry point, which checks the pinned Python,
Node and npm versions. Use `mise exec --` before each command if needed.

    python3 -m unittest discover -s plugins/superpowers/tests/release -v
    python3 scripts/release/release.py check
    python3 scripts/release/release.py build
    python3 scripts/release/release.py verify

Build time defaults to the commit timestamp. Set SOURCE_DATE_EPOCH explicitly to
reproduce a historical build. Sorted paths, fixed ownership/mode and timestamp,
USTAR and a timestamped gzip stream make repeat builds byte-identical on the same
Python/zlib toolchain and inputs. Cross-version compression identity is not promised.
Local CI uses the installed Python version, not a pinned operating-system/compression stack.
Checksums provide integrity, not a cryptographic identity signature. The deterministic
SPDX 2.3 SBOM inventories the runtime package files and their SHA-256 hashes; it is
not an inventory of external GLPI, container OS packages or development dependencies.
The verifier rejects a modified SBOM even if its checksum is recomputed. Local CI
evidence is not signed, independently attested provenance or a SLSA-level claim.
Release signing requires a separately selected identity and key-management policy.

    RELEASE_DOCKER_CONTEXT=rootless bash scripts/release/integration.sh

### COMPUTE WINS: shared local capacity and evidence

Use one checkout per concurrent CI run. Linked worktrees running this CI share
four disposable stack slots (including both extra suites) and one CodeQL slot.
The per-run job limits below still apply. The matrix reserves each slot before
releasing its ports and passes the lock to the worker through teardown. The
scanner locks before snapshotting. Other gates need no slot. Locks use local
POSIX flock in the private superpowers-ci-slots directory under the common Git
directory. Leave the files in place: the open descriptors hold the locks, not
the files' existence. Before Compose starts, each worker records its Docker
context and random project name in the locked slot. On reuse, the scheduler
checks for remaining containers (including stopped ones) in that context.
If any remain or Docker cannot confirm absence, it skips the slot. A failed
teardown fails the gate. Investigate the named disposable project and its
context before manual cleanup; never prune other stacks or delete slot files.
A peer failure while waiting prevents new launches. Already running workers
finish and clean up. A one-hour slot timeout fails the run. Standalone shell
fixtures, other clones and manual development stacks are outside this budget.

For agent work, assign one owner for final verification. Prefer focused checks
while editing and avoid an optional full run immediately before an equivalent
mandatory one. Never omit required pre-push, integration or publication checks.
Set `SUPERPOWERS_CI_TRIGGER=agent` on direct agent invocations. The summary
records a bounded trigger label (including pre-push and publisher), not an
identity. Compare revision, source and toolchain fingerprints, mode, jobs and
shards when investigating repeats. A match is not permission to reuse a pass.

To schedule ordinary background agent runs locally, set `superpowers.agentLauncher`
with `git config --local` to a trusted absolute executable path. This setting is
shared by linked worktrees. The launcher receives `scripts/ci` followed by the
original arguments and must execute that command synchronously, preserving the
environment and exit status. Write diagnostics only to stderr. Remove the setting
with `git config --local --unset superpowers.agentLauncher` to restore direct runs.
Only agent runs of the default profile, all, quick, integration, matrix and security
use this path. Explicit job/shard counts, browser or performance overrides, workers,
pre-push and publication are excluded. Use a separate clone for comparisons
or set explicit concurrency for them.

Read these additional fields in each private `summary.json`:

- `timings`: wall time, waited-for child user/system CPU seconds and largest
  individual child RSS (KiB on Linux), not concurrent total RAM. Parent timers
  include nested work. Host PSI some seconds measure concurrent CPU, memory
  and I/O pressure where available, not delays attributable to this job.
- `reservations`: slot, step, status and shared queue seconds. These waits are
  included in the containing gate. Do not sum overlapping durations or interpret
  wall time minus CPU as network/model latency. Online audits are timed separately
  but their times also include local work. No model sessions are inspected.
- `containers`: running count and local cgroup v2 CPU seconds and peak bytes per
  service immediately before teardown. Values cover the current container
  lifetime, not earlier restarts or transient Docker runs. Missing or null
  counters mean unavailable, not zero. Peaks need not be simultaneous.
- `build_cache`: recognized PHP and GLPI Docker RUN/COPY/ADD steps, explicit hits
  and executed layers. No recognized vertices means unknown, not a cold cache.

UI performance runs the fixed reference and candidate in separate browsers.
After each scenario's warm-up, nine sample pairs alternate which browser runs
first. Before timing either browser, both must show the initial active compose
state and reach the next animation frame. Each measured sample still includes
400 ms after its 30 frames. The log includes both script-time series. All samples count toward the
existing median budgets; a breach fails the gate without a retry.

In parallel full runs, the UI worker runs the unmeasured timeline interactions
and optional screenshots in fresh browsers after the isolated measurements.
The sample files mark these checks as `separate`. Check the mandatory
`ui-timeline` step in the same run for their result. Serial and standalone
benchmarks still run both parts together.

Disposable stack startup failures report a bounded reason and the state and
health of each service before cleanup. Raw startup output is temporary; the
worker log retains the allowlisted summary even when inspection fails.

### Pre-push profiles

The hook compares the entire outgoing tree with the destination commit, not
just the last commit. Only modifications to existing regular files on one
fast-forward branch update qualify. The CI summary records the selected mode;
the log explains the reduced scope. A reduced pass is not a full CI pass.

- `handbook`: Markdown pages directly under `docs/handbook/`,
  `plugins/superpowers/docs/wiki/` or `docs/wiki/`. Run Pages synchronization,
  link checks, their regression tests and the handbook language-navigation test.
  Edit the source and regenerate the Pages copy, never edit the copy directly.
- `catalogs`: only existing plugin translation catalogs (language PO/MO files
  and runtime MO aliases). Omit CodeQL and the isolated UI benchmark: neither
  reads translation catalogs. Keep both PHP and GLPI matrices.
- `styles` or `scripts`: a single group of listed CSS or JavaScript files,
  including listed workspace tests and browser translations. Skip only the
  isolated UI benchmark. Keep CodeQL and both matrices. Review the allowlist
  in `scripts/ci_profile.py` if the benchmark inputs change. Its own
  `ticket-timeline.js` and `superpowers.css` always require full CI.
- `php-runtime`: PHP files under the plugin's `src/`, `inc/`, `front/` or
  `ajax/` only. Omit CodeQL, which analyzes JavaScript/TypeScript and Python.
  Retain PHPStan, dependency audits, packaging, UI checks and both matrices.
- `php-tests`: only top-level PHPUnit classes (`tests/*Test.php`). As above,
  but omit disposable GLPI stacks too. Neither the package nor GLPI fixtures
  consume these classes. Changes to shared fixtures still use full CI.

Mixed or unknown paths, additions, removals, renames, file mode changes,
unknown bases, tags, multiple destinations and explicit screenshot requests
keep the full pipeline. Direct `scripts/ci all` and publisher runs never use
these shortcuts. No prior success is reused.

### Reading local timing history

Run `python3 scripts/ci-history.py .cache/ci` from the checkout. Additional CI
roots or individual run directories are accepted. Keep the JSON private. Only
successful runs with unchanged inputs contribute timings. Groups distinguish
source, toolchain, tool versions, platform/architecture/CPU count, mode, slots,
shards and screenshot capture. Runs with a custom Chromium executable or
benchmark candidate stay separate because their contents are not tracked.
Missing group metadata keeps legacy runs separate. Failed steps are
counted once per run; failure signatures group the complete set of failed
steps per run, not independent causes or proof of flakiness.

Times are seconds: median, median absolute deviation (MAD), nearest-rank p90
and sample count. Compare wall and integration-matrix time, not the sum of
nested steps. Repeated labels are summed within a run. The last stack to
finish includes cleanup and can differ from the longest stack. Only GLPI and
DB counters contribute to `glpi_db_cpu` and `largest_glpi_db_peak_bytes`.
Mailpit restarts during SMTP outage tests can reset its cgroup counters, so
whole-stack totals are unknown. The largest GLPI or DB service peak (bytes)
is not concurrent memory use. Matrix
PSI measures host-wide pressure, not load caused by this job alone. Missing
metrics are unknown. Inspect queue waits and host pressure before
attributing changes to code. Phase samples distinguish browser batches, the
`on` workflow and setup versus interaction in creation and recovery tests.

To compare isolated stacks run `scripts/ci integration` sequentially with
`SUPERPOWERS_INTEGRATION_JOBS=4` and `SUPERPOWERS_INTEGRATION_SHARDS=2` or
`4`. Keep inputs fixed, alternate order and verify each inventory. Four shards
occupy all four slots initially, delaying module and smoke checks. Do not infer
full CI savings from this standalone comparison or change the default on one run.

### COMPUTE WINS: isolated reuse within CI

- Syntax lint and the nine standalone PHP checks share one read-only container per
  PHP version. Each runs in a separate interpreter with its own temporary and
  session directory and individual timing. The container is removed at exit;
  its 30-minute lifetime also bounds orphaned containers. PHPUnit still runs
  between lint and the standalone checks in a separate container with a
  writable JUnit mount. The first failure stops the gate.
- Disposable suites bind running GLPI and database IDs once per needed service
  after startup. Non-interactive fixture commands keep stdin, user, environment
  and Docker context. Missing or ambiguous IDs fail closed. A lost container
  fails the operation without retry. Compose still owns lifecycle and teardown.
- Every security run executes PHPStan. The last successful result cache lives
  in the private `superpowers-phpstan/snapshot` under this worktree's absolute
  Git directory. Only use trusted checkouts. A checksum detects accidental
  corruption; it is not authentication. Lockfile, toolchain, configuration,
  baseline and stub changes invalidate the seed. PHPStan handles source and
  dependency invalidation. Each run uses private scratch space; replacement is
  atomic and reports stay separate. Remove the snapshot between runs to force
  a cold analysis. Verbose diagnostics go to stderr, not the JSON report.

### Timing and parallel integration

Local CI records monotonic durations and exit codes per step in the private
`.cache/ci/run-*/timings/` directory and collects them in `summary.json` alongside
wall-clock elapsed duration (`duration_seconds`, not the sum of overlapping steps).
Command arguments are not recorded in timing files. PHPStan JSON stays separate
from timing diagnostics. The CI entrypoint duplicates output to the console and
private `ci.log` without relying on system tee. It waits for the logger before
finalizing evidence. A failed output stream fails the run, even if the tests
passed. On failure, the article editor check reports only readiness flags in
its additional diagnostic, never article contents, URLs or JavaScript errors.

Each full run builds and verifies a single candidate under `package/`. It records
its SHA-256 digest in `archives.sha256` and asset hashes in `summary.json` under
`release_assets`. Every shard and the module suite verify the package and compare
the digest before extraction. A missing or changed candidate fails the run;
workers never rebuild it. The standalone `scripts/ci integration` command prepares
the candidate once. Offline packaging tests use separate disposable fixtures.

The publisher copies only the four verified assets from the CI run
it just launched to `dist/` (or `--out`), compares their hashes with that run's
summary and verifies the staged assets. It does not rebuild or accept an old
run. Only the explicit dry-run-only `--skip-ci` path builds its own assets.
The publisher checks an existing output directory before CI and again before
staging. Keep it empty or use only regular files from this release.
Standalone Superpowers builds still default to `dist/`.

In `all` and `quick`, Composer and npm install and audit independently. npm
prefers its download cache but still does a clean lockfile install and an
explicit online audit. PHPStan runs once immediately after both dependency
workers succeed. Its failure stops the run before browser setup, CodeQL or
stack startup; see `phpstan.json` and the step status. The standalone
`security` command runs both PHPStan and CodeQL.

In parallel `all` runs, CI builds and verifies the package and runs the UI
performance benchmark in isolation (except for the restricted pre-push profiles
above). CodeQL, the PHP matrix and integration start next. As workers finish,
the same three slots take the release, UI and offline contracts without waiting
for integration. These contracts use the checkout and private test outputs, not
the integration stack. A contract failure can therefore surface after stack
startup. In serial runs, `quick` and `package`, contracts still run before the
package build. The offline worker takes both archive-building modules
(`test_release` and `test_package_handoff`) in sequence; the release worker runs
the rest of the same discovered test inventory. Their logs are in `gate-*.log`.

PHP 8.3+ checks multiple files per lint invocation. Each gate must succeed;
a failing peer does not hide other results. CI reports failed workers and their
log paths as they finish, even while integration is still running. It still
waits for all workers and cleanup. Workers share the parent evidence
directory but never initialize or finalize its summary. Interruption terminates
their process groups and allows cleanup before escalating to SIGKILL after 60
seconds per worker. Set `SUPERPOWERS_GATE_JOBS=1` to serialize the worker groups
(default: `3`). No publication can precede successful completion of all gates.

### COMPUTE WINS: disposable integration

The `glpi-image-build` step resolves one GLPI image per matrix using the pinned
version and SHA-256. It records the immutable ID in `glpi.iid` and labels the
image with a fingerprint of both arguments and the full Docker context, including
the Dockerfile and pinned base. Each consumer verifies the inputs and ID, uses
Compose without rebuilding or pulling GLPI, and checks the running container's
image before executing fixtures. A mismatch fails the run; rerun from the start
with consistent inputs. No application state or mutable tag is shared. Standalone
suite scripts retain their own builds. Only the matrix image uses a read-only
PHP CLI bytecode cache seeded from the pinned GLPI source and vendor tree
before plugin mounts or database setup. Apache and standalone images keep their
defaults. Every command still runs in a fresh process, including plugin
installation and migrations. On Engine 25+ and Compose 2.25+, the
matrix polls readiness every second during startup only. Every database
still starts empty. The health checks and steady-state intervals are unchanged. Build timing measures the Docker client
and helper processes, not the daemon's CPU consumption.

The packaged suite shares Chromium only between adjacent `both` and `fallback`
checks and the immediately following `disable` check. Every scenario logs in
anew in a fresh context. All contexts close before the next scenario, including
on failure. A fixture change starts a new process. See `suite-ui-*` timers and
`superpowers-integration.log` for launches and the ordered scenario results.

The `integration-matrix` timer covers the subsequent matrix, including
inventory discovery, the packaged module suite and the separate source-tree
workspace smoke. Each has a separate log. GLPI 12 uses one E2E shard with a single
stack slot, two with two or three slots and four with four slots. With one
slot the full suite runs in one fresh stack instead of repeating setup and
migration serially. Module and smoke stacks stay separate.
Each stack has its own Compose project, database, Mailpit, ports and
reports. Tests within each stack stay serial because they mutate shared state.
Dependencies are ready before startup. CI installs Chromium's headless shell
and FFmpeg, not the unused headed browser. With a `CHROMIUM` benchmark override
CI keeps the full install because the path may point at Playwright's Chrome.
Packaged and workspace Playwright workers inherit
the GLPI and database IDs bound by their launch script. Fixture commands fail
on lost bindings instead of resolving a replacement. Mailpit lifecycle commands
still use Compose. Shard logs are named
`integration-VERSION-shard-N.log` (or `integration-VERSION.log` with one shard).
Any failure blocks CI; running peers finish and clean up. Interrupts target
process groups.

- `SUPERPOWERS_INTEGRATION_SHARDS` explicitly selects `1`, `2` or `4` and overrides automatic selection.
- `SUPERPOWERS_INTEGRATION_JOBS` caps concurrent stacks at `1` through `4`,
  **including** module and smoke stacks. CI defaults to two slots, or four
  with at least 12 available CPUs and 8 GiB available memory when gate groups
  are parallel. Free slots take the next queued stack without a batch barrier.
  Lower the cap on busy hosts. More shards add setup work.
- If Docker has exhausted its default network pools, optionally reserve an
  unused private /16 for disposable CI networks and set
  `SUPERPOWERS_CI_NETWORK_PREFIX=10.N` (replace N with the second octet).
  Each stack requests a separate PID-derived /28. Docker rejects collisions;
  do not prune unrelated networks. Leave unset for Docker allocation.

The matrix groups spec files by estimated duration (rounded local JUnit
seconds per case, seven for new files). When two or four shards fill all
slots, the scheduler budgets 220 and 75 seconds for the queued module and
smoke suites when assigning files. With four explicit shards on two or three
slots it also accounts for queued shards before the suites. These estimates never change the inventory.
Review the weights in scripts/release/integration-matrix.py when timings drift.
Discovery and execution share the private shard-N.txt Playwright test lists.
If there are too few files to fill the groups, Playwright partitions individual
tests instead. Tests run serially inside each stack. No session state is cached. For tests that go straight to a ticket or
compose page, the page's isolated request context submits the GLPI login
form and verifies the redirect without rendering the dashboard. Role switches in the compose suite, portal branding and the first compose
scenario still use browser login.
Before startup, JSON discovery checks that the shards are nonempty, disjoint
and exhaustively cover the unsharded suite; the private `e2e-inventory.json`
records this mapping. Each worker checks JUnit file/title pairs against its
assigned IDs. Workspace smoke uses a separate, fixed eight-case contract in
`scripts/verify/e2e_report.py`. Review that list when changing smoke scenarios.
Missing, extra, duplicate, skipped or failed cases and inconsistent counts fail CI.
Reports and timings include the version and shard number.
See [Playwright sharding](https://playwright.dev/docs/test-sharding) for partition
semantics. More stacks require additional CPU and memory; no tests are omitted.

For a serial run, use
`SUPERPOWERS_GATE_JOBS=1 SUPERPOWERS_INTEGRATION_JOBS=1 ./scripts/ci all`
with no shard override. Set `SUPERPOWERS_INTEGRATION_SHARDS=2` to reproduce
the two-shard partition serially, for example to investigate order dependence.
All settings retain every gate. Compare the same source snapshot,
toolchain and warm cache without concurrent unrelated test workloads. No CI
evidence is reused to bypass publication gates.

The standalone integration command creates its own
randomly named disposable Compose project, database and loopback ports 18080 and
18025. It never reuses scripts/dev volumes. Ports can be changed with
RELEASE_HTTP_PORT / RELEASE_MAIL_PORT. It removes only its own containers and data
on exit. It downloads dependencies and browser binaries and needs Docker, Node/npm
and Playwright host libraries. Install browser system dependencies explicitly when
needed: npx playwright install --with-deps chromium.

The isolated shards check activation after installation, enable the mailer for
browser tests, then deactivate and uninstall the plugin. Fresh GLPI processes
check plugin status, schema retention on deactivation, and removal of plugin
tables and configuration on uninstall. The separate module suite uses the same
archive and exercises Superpowers upgrades and module interactions. Run it standalone with `bash scripts/integration/suite.sh`
to build a disposable candidate instead.

### Superpowers upgrades

The module suite verifies the Superpowers upgrade lifecycle and a clean
reinstall. No standalone plugin code, data or archive is required. Historical
CI summaries retain their original stack names for comparisons only.

The six wiki regression cases belong to the standalone `scripts/sync-wiki --dry-run`
check alongside Pages comparison and link validation, not release discovery.

The migration fixture removes legacy columns from a fresh disposable schema,
runs the real migrations twice, and compares columns to the clean installation.
It is a real migration/idempotency test, not a previous-release upgrade test.
Before the second public release, add an upgrade check installing the actual
previous published package and preserving representative data. Do not claim this
fixture proves preservation of every historical database layout or index.

## Failures and recovery

No gate may be bypassed. The local publisher runs every gate and builds/verifies
assets before invoking `gh release create`. It does not create a preliminary
release or maintain a separate approval state. HEAD and checkout cleanliness are
checked again after local CI and immediately before the create command. Do not
edit the checkout concurrently: without a global lock, a small final race remains.

Before the first write (creating a missing tag or creating the release), failures
leave GitHub unchanged. Once tag creation has started, even a timeout may leave a
tag without a release. Inspect the remote ref and its peeled commit read-only.
Do not retry automatically or move a tag. After resolving the cause, rerun all
gates on the exact clean candidate for a separately authorized publication.

A failure or timeout during `gh release create` has an uncertain remote outcome:
the tag, release or some assets may already exist. Inspect the exact remote tag,
release state and four expected assets read-only before doing anything else.
Do not blindly repeat create, move/delete tags, overwrite assets with `--clobber`
or assume the operation rolled back. The publisher has no automatic recovery or
resume mode. Any completion of a partial remote operation needs separate approval,
verification of the exact candidate/tag and checksums, and all local gates. If
public code or assets are defective, prepare a corrected patch release instead of
replacing published artifacts. Catalog refresh/notification is a separate local
operation and must not advertise an incomplete release.

## GLPI directory / Marketplace

The package builder generates XML from the same setup.php compatibility constants
and VERSION as the archive. `<compatibility>` is one scalar string per release,
because the directory imports nested `<min>`/`<max>` children as empty text. The
builder states the supported GLPI release lines as Composer-style tilde ranges,
for example `~12.0.0` for GLPI 12.0.x.
`~X.Y.Z` covers `X.Y.Z` up to the end of that minor line, `~X.Y` covers the
major line from `X.Y.0` onwards, and the `99` bounds in setup.php mark the end of
a patch, minor or major line. Per endpoint major only a whole patch or minor line
can be stated; any other range, including exactly representable adjacent minor
lines such as `11.0.0` to `11.1.99`, fails the build instead of being
approximated.

### Stable catalog and history

`dist/superpowers.xml` describes one candidate. Do not commit it as release history.
After publication, run `python3 scripts/release/catalog.py` (authenticated GitHub CLI)
to generate `catalog/superpowers.xml`. Review and commit that file. Its proposed
stable URL after merge is:
https://raw.githubusercontent.com/rgruenewald/glpi-superpowers/main/catalog/superpowers.xml

Only public stable `vX.Y.Z` tags starting at v3.0.0 are eligible. The refresh
checks published XML and archive bytes against SHA256SUMS, validates the
Superpowers key, version and asset URL, and preserves each published compatibility
range. Missing or invalid assets or no eligible release abort the refresh without
replacing the catalog. Use `--output PATH` for a separate preview.
The directory corrects the incomplete v3.0.0 language list and descriptions
without changing the published files. Verify historical assets using the
builder at their release tag, not the current development branch.

Earlier tags belong to Ticketmailer. Both `catalog/ticketmailer.xml` and the root
`ticketmailer.xml` are frozen historical records. Never repurpose the old listing
or its token for Superpowers. A generated XML file does not establish registration,
moderation approval or Marketplace availability.

### Registration and refresh notification

Register through https://plugins.glpi-project.org/ and confirm that the directory
accepts the stable XML URL and historical entries. Registration and moderation
require a human account. The notification workflow follows:

1. Store the directory-issued API key in the environment as `GLPI_CATALOG_TOKEN`.
   Never commit the token or include it in plain logs.
2. Run `scripts/release/notify-catalog.sh` to request directory refresh.
   Use `scripts/release/notify-catalog.sh --dry-run` to preview the request without contacting the service.

The POST to /api/plugin/update has a timeout and fails on HTTP errors. It is not
automatically retried, because a timed-out request may have reached the server.
Check directory status before manually rerunning. HTTP success does not prove
moderation approval or Marketplace availability. Local catalog generation does
not register a plugin, provision secrets, call that API or modify a listing.

References:
- https://github.com/googleapis/release-please-action
- https://github.com/googleapis/release-please/blob/main/docs/manifest-releaser.md
- https://glpi-developer-documentation.readthedocs.io/en/latest/plugins/packaging.html
- https://github.com/pluginsGLPI/example/blob/main/example.xml
