# GLPI plugins

Read [CONTEXT.md](CONTEXT.md), the affected plugin’s AGENTS.md and CONTEXT.md, and the relevant skill in .agents/skills/ before changing behavior. Plugin-relative paths in product guidance start at plugins/<name>/. Run commands from the repository root.

- Ship one plugin, superpowers, with independently selectable modules off by default. Never apply Ticketmailer's direct-delivery restrictions to Agent Notifications queue events.
- Keep runtime, translations, tests and product documentation under plugins/superpowers/. Keep shared toolchains, scripts, dependency manifests, CI and release automation at the root.
- Keep public documentation in sync with relevant product changes. Exclude internal information. For handbooks, edit the product sources or shared navigation, never the generated docs/wiki copy. Follow [the sync procedure](docs/repository-layout.md).
- Local .agent/ state is not a source of project rules. Never commit secrets, _files/, vendor or local .agent/ state.

## Layout / git

- This repo is already bare+worktree style; active work is under `main/` (or a feature worktree beside it).
- New worktrees: create **inside** the project folder; path = branch name (`wt switch --create …` or absolute `git worktree add`).
- For ordinary changes, either merge a separate feature branch directly into
  `main` or use a pull request. Both routes require integration approval,
  passing checks and any required reviews. Use a PR if branch protection requires it.
- Push only the current worktree branch (`git push origin <branch>`). After an
  approved direct merge, push `main` from its worktree unless the request is
  local only. Never force-push.
- Do not override git author/committer env for commits.
- When a feature branch meets its acceptance criteria and integration is not
  already authorized, proactively recommend whether to merge it into `main`.
  Cite checks and blockers; if ready, ask for approval. A recommendation alone
  never authorizes a merge.

## Local development

- For manual checks in T3, use `scripts/dev worktree start` and `scripts/dev worktree status --json` from the current checkout. Do not switch a shared instance with `interactive`, `up` or legacy bootstrap. Use [isolated worktree stacks](docs/development/local-environment.md) for parallel manual checks. Keep data-changing automated tests on disposable stacks, not a developer's stack or template.
- Use synthetic scenarios. Never reset, replace or remove manually curated data without explicit approval. Test changes to development tooling with the corresponding lifecycle and isolation checks.

- After manual checks, settle only a feature stack you started for this task,
  after confirming it is no longer in use. Record the ID from status and run
  `scripts/dev worktree settle --expect-id ID`; verify stopped services with
  status. For continued or parallel use, register a distinct hold as described
  in the local environment guide. Never release someone else's hold, stop a
  pre-existing stack on your own, or infer inactivity from age.

## Coordinating checks (COMPUTE WINS)

- Assign one owner for final verification. Give each agent a distinct scope,
  acceptance criteria and targeted checks. Share revision, paths and concise
  evidence; recheck changed inputs and preserve independent reviews.
- Avoid voluntary duplicate full runs on unchanged inputs, especially before
  a mandatory pre-push or publisher run. Never skip a required check or use
  cached evidence as approval. Label direct agent runs with
  `SUPERPOWERS_CI_TRIGGER=agent`. Use separate worktrees for simultaneous CI.

## After changes

Run relevant plugin checks. For shared tooling changes, check all affected paths. Verify handbook changes with scripts/sync-wiki --dry-run. Automatic GitHub Pages updates from approved changes to `main` are intended and need no separate approval. Keep the existing Pages configuration. This does not authorize integration, separate Wiki publication, releases, tags or production deployment.

## Global vs project

Global harness skills (TDD, review, guardrails, herdr, etc.) stay global. Project skills hold only plugin-specific guidance.

## Releases

- For GLPI Superpowers use ticketmailer-release for release PRs, versioning and package checks.
- Use ticketmailer-marketplace for catalog preparation and submission.
- Process and GitHub setup: docs/RELEASING.md. Never bypass failed gates.

## Pull requests and optional media

- Use ticketmailer-pr for normal PR descriptions and evidence; keep the global
  pr-description skill for generic drafting and Git inspection.
- Generated release PRs use ticketmailer-release, not a replacement PR body.
- Use ticketmailer-release-media for UI evidence and optional change videos.
  HyperFrames is not integrated; verify a pilot before introducing renderer APIs.
- Standards: .github/pull_request_template.md, docs/RELEASING.md and
  docs/RELEASE-MEDIA.md. Media is never a mandatory release gate.
