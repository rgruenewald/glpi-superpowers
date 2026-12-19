.PHONY: dev test e2e status logs stop ci ci-quick matrix package-check integration release-dry-run release-build wiki-sync
.DEFAULT_GOAL := dev
.PHONY: package catalog test-integration test-workspace workspace-smoke

# Fast source checks, not a substitute for the packaged integration gate.
WORKSPACE_PHP ?= php
test-workspace:
	@$(WORKSPACE_PHP) plugins/superpowers/tests/board.php
	@$(WORKSPACE_PHP) plugins/superpowers/tests/standard-filters.php
	@$(WORKSPACE_PHP) plugins/superpowers/tests/modules.php
	@node --test plugins/superpowers/tests/*.test.mjs plugins/superpowers/tests/worklist.test.js \
	  plugins/superpowers/tests/overview-counts.test.js \
	  plugins/superpowers/tests/ticket-list.test.js \
	  plugins/superpowers/tests/sidebar.test.js \
	  plugins/superpowers/tests/detail-settings.test.js \
	  plugins/superpowers/tests/detail-timeline.test.js \
	  plugins/superpowers/tests/standard-filters.test.js \
	  plugins/superpowers/tests/settings.test.js

workspace-smoke:
	@bash scripts/verify/workspace-smoke.sh

dev:
	@./scripts/dev interactive

test:
	@./scripts/dev test

e2e:
	@./scripts/dev e2e

status:
	@./scripts/dev status

logs:
	@./scripts/dev logs

stop:
	@./scripts/dev stop

# Local CI / CD entrypoints
ci:
	@./scripts/ci all

ci-quick:
	@./scripts/ci quick

matrix:
	@./scripts/ci matrix

package-check:
	@./scripts/ci package

integration test-integration:
	@./scripts/ci integration

package: release-build

catalog:
	@python3 scripts/release/catalog.py

release-dry-run:
	@python3 scripts/release/publish.py --dry-run

release-build:
	@python3 scripts/release/release.py build && python3 scripts/release/release.py verify

wiki-sync:
	@./scripts/sync-wiki --dry-run
