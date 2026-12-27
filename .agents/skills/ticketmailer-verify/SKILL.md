---
name: ticketmailer-verify
description: How to verify ticketmailer changes — v2 score.sh, PHPUnit, and Docker/SMTP smoke checks.
---

# Skill: ticketmailer-verify

## When to use

After any non-trivial code, SQL, template, locale, or contract-surface change. Before claiming done.

## 1. Structural verifier (canonical)

From the repository root (not plugins/superpowers/):

```bash
ROOT=. bash scripts/verify/score.sh
```

Expect `PASS: N, FAIL: 0` and exit 0.

- Covers required files, key patterns, and forbidden notification-delivery greps.
- **v1** `plugins/superpowers/docs/archive/contracts/ticket-mailer/score.sh` is **legacy** — do not treat as gate when it conflicts with v2.

## 2. PHPUnit

```bash
composer install   # if vendor/ missing
vendor/bin/phpunit
```

- Config: `phpunit.xml`, suite under `plugins/superpowers/tests/`
- Bootstrap: `plugins/superpowers/tests/bootstrap.php`
- Acceptance coverage lives mainly in `plugins/superpowers/tests/AcceptanceTest.php`

If PHP/GLPI stubs are incomplete in a bare checkout, still keep score.sh green; note PHPUnit blockers honestly.

## 3. Real Docker / browser verification

For automated integration checks, run disposable stacks from the repository root:

```bash
SUPERPOWERS_CI_TRIGGER=agent scripts/ci integration
```

For manual T3 checks, follow the [isolated worktree lifecycle](../../../docs/development/local-environment.md)
and the repository AGENTS.md. Do not switch a shared instance or run data-changing
tests against a developer stack or template.

Use rootless Docker, synthetic data and loopback-only services. Never point tests
at a real SMTP server. SMTP-outage checks restart Mailpit and clear captured mail.
Keep mutable mail state isolated between stacks.

The browser suite covers login, ticket composition, To/CC/BCC, attachment
upload/download, one captured delivery, audit and timeline, denied access and
SMTP failure, public-history privacy, CID images, mailbox override, entity
boundaries and entity/profile policy precedence. See the [E2E recipe](../../../docs/verification/docker-e2e.md) for coverage limits. PHPUnit and JS
checks are separate from browser tests; report each result explicitly.

### Diagnose a failed CI run

Set `run` to the evidence directory printed by CI. Start with the tested
revision, source stability and failed steps:

```sh
jq '{revision, status, exit_code, source_unchanged,
     failed: [.timings[] | select(.exit_code != 0)
              | {step, exit_code}]}' "$run/summary.json"
```

Inspect only the matching gate and step logs first. For integration startup
failures, check the affected shard logs before other gates. Keep raw logs
private and report only sanitized findings.

### CI scripts and disposable fixtures

When adding imports or sourced helpers, check which tests copy the CI scripts
into temporary trees. Include their dependencies and run the affected dispatch
tests before declaring the integration scope complete.

If no services start, distinguish exhausted Docker address pools from subnet
collisions. Follow the [network prefix guidance](../../../docs/RELEASING.md#compute-wins-disposable-integration).
Never hard-code a shared prefix or prune unrelated networks.

### Workspace smoke inventory

Before full CI, check additions, removals, renames and parameter changes in
the workspace smoke suite against all three sources:

- `plugins/superpowers/tests/e2e/workspace-smoke.spec.js` (expanded case names)
- `scripts/verify/e2e_report.py` (exact inventory)
- `plugins/superpowers/tests/release/test_execution_evidence.py` (count and pinned cases)

Run `mise exec -- python3 -m unittest plugins.superpowers.tests.release.test_execution_evidence`
first. This checks the report contract, not the live suite. Compare actual case
identities via the disposable workspace smoke gate; preserve rejection of
missing, skipped, duplicate and unexpected cases.

## Ticket dock and layout checks

Use the ticket dock acceptance checks in the E2E recipe above. Exercise both
entry actions, mode isolation, narrow-screen switching, recipient validation,
status permissions and the native private note. The direct compose page tests
only the fallback, not the normal ticket path. For solution templates, verify
clipboard output without changing editor content or the selected status.

For side-by-side controls, assert both horizontal order and the same vertical
row. For stacked mobile controls, assert vertical order. A CSS-source assertion
or increasing X coordinates alone does not prove the rendered layout.

Before/after screenshots must use the same entry path, mode, language, viewport,
and comparable synthetic fixture. Record the source revision for each image.
Capture the dock, not the fallback page. State the GLPI version and distinguish actual browser checks from
static checks or previously recorded evidence.

## UI performance regression gate

For UI/JavaScript/CSS changes also run:

~~~sh
npm ci
npx playwright install chromium
npm run test:ui
npm run test:performance
~~~

See plugins/superpowers/docs/performance/regression-tests.md for fixed JS/CSS references, timing tolerances,
negative-case evidence and scope limits. Local CI runs these via `scripts/ci package` (or `make package-check` / `make ci`).
`./scripts/install-hooks` enables the fail-closed pre-push gate;
`./scripts/check-local` runs these plus offline checks and disposable full E2E.
Do not automatically refresh references or increase budgets after a failure.

## Handbooks

Edit plugin wiki sources, not docs/wiki/. Run scripts/sync-wiki --refresh-pages
then scripts/sync-wiki --dry-run. See ../../../docs/repository-layout.md.

## Release surfaces

For release tooling also load ../ticketmailer-release/SKILL.md and run the offline
Python contract tests, package build/verify and disposable packaged integration
documented in ../../../docs/RELEASING.md. Source-tree smoke tests do not replace
the packaged-code gate.
