# AGENTS.md

The house contract for every AI assistant working in this repository: Cursor,
Claude Code, Copilot, Codex, and whatever replaces them next.

This file is the single contract. `CLAUDE.md` is a pointer to it, not a second
opinion. When it disagrees with this file, this file wins; fix the pointer.

Humans: the same rules apply to you. [`CONTRIBUTING.md`](CONTRIBUTING.md) says
how to run the app and where its parts live.

**Multi-branch repositories.** In a repository with several deploy branches
(`dev`, `preprod`, `prod`, where a push deploys), `main` in this file means
every deploy branch, kept at one SHA.

**Repository names are UPPERCASE** (letters, digits, dashes); exceptions:
`.github`, `.github-private`. GitHub Pages paths are case-sensitive, so
`test/self-urls.test.mjs` fails any other casing of this repository's name in a
tracked file.

## 1. Start from the remote tip, never from what is on disk

Several people and several assistants share these repositories, and a cloned
working copy is stale the moment it is made.

```bash
git fetch origin main
git log --oneline origin/main -5
```

Read `origin/main`, branch from `origin/main`, and diff against `origin/main`.
If a file you were told about is missing from the checkout, the checkout is
behind: fetch before you conclude the file does not exist.

Before you write anything, check whether someone else already has uncommitted
work in the tree. `git status` costs nothing and prevents the worst class of
collision.

## 2. Direct to `main` for the owner, pull requests for everyone else

- **The owner pushes directly to `main`.** That is the norm in house
  repositories. An assistant working for the owner commits atomically on `main`
  and hands the owner the push; it does not push on its own initiative. A push
  to `main` also publishes the live site (section 10).
- **Everyone else uses a branch and a pull request**: contributors other than
  the owner, and anyone at all if a ruleset without an admin bypass protects
  `main`. Branch off `main` and name the branch for the change: `feat/<slug>`,
  `fix/<slug>`, `docs/<slug>`, `chore/<slug>`. One pull request per concern; a
  diff nobody can hold in their head gets approved on trust, and trust is not
  review.
- Never force-push `main`, and never force-push a branch that someone else may
  have pulled.
- Do not merge your own pull request, do not enable auto-merge, and do not
  dismiss a review. A human decides when something lands.

## 3. Respect CODEOWNERS

`.github/CODEOWNERS` says who reviews what. Changing a file under `/.github/`,
`SECURITY.md`, `LICENSE`, `.github/gitleaks.toml`, or `.pre-commit-config.yaml`
changes the rules everyone else works under, so those paths are reviewed
separately and deliberately.

Never edit `CODEOWNERS` to route a review around its owner, and never weaken a
ruleset, a required check, or a secret-scanning gate to make a pull request
mergeable. If a gate blocks the change, the gate has found something.

## 4. No secrets, ever

- No credentials, tokens, private keys, AWS access keys, connection strings, or
  customer identifiers in the tree, in a workflow file, in an issue, or in a
  commit message.
- `gitleaks` is a hard gate, at commit (staged changes) and in CI (the whole
  history). A finding is the bug: fix the change, never relax the config to land
  it.
- Secrets live in AWS Secrets Manager or SSM Parameter Store and are referenced
  by name. Workflows read them through `secrets.*` only.
- If a secret does reach a commit, stop and report it: see
  [`SECURITY.md`](SECURITY.md). Deleting it in a later commit does not remove it
  from history.

Example and placeholder values must be unmistakably fake. `EXAMPLE-NOT-A-REAL-SECRET`
is a placeholder; a plausible-looking key is a liability even when it is invalid.

## 5. Point at doctrine, do not clone it

House doctrine, platform runbooks, and the production CI estate live in the
repositories that own them. Link to them.

- Do not copy a production platform's workflow estate into this repository. It
  is sized for a production platform and bills runner minutes for nothing here.
- Do not copy customer trees, customer configuration, or customer names into
  this repository or into anything generated from it.
- Do not vendor another repository's documentation here so it can drift. A link
  that is occasionally stale beats a copy that is silently wrong.

## 6. Write in English

Every file, comment, commit message, pull request description, issue, and wiki
page in this repository is written in English, regardless of the language of the
conversation that produced it. The owner reads and reviews these repositories
in English, and a mixed-language tree is unreviewable.

Write plainly. Explain _why_ where the diff cannot. Skip the marketing voice.

## 7. Commits

- Conventional commits: `feat(scope):`, `fix(scope):`, `docs(scope):`,
  `chore(scope):`, `ci(scope):`.
- Atomic, split by concern. One commit per concern.
- **No `Co-Authored-By` trailers and no assistant attribution.** Not in the
  commit message, not in the pull request body, not in a file header. The author
  of record is the human who owns the change.
- Never amend or force-push a commit that is already on `main`.

This one is enforced, not requested. The `attribution guard` job reads every
commit in the pull request, plus its title and body, and fails on an author or
committer address that is not in `.github/attribution-allow.txt`, on an author
or committer **name** that reads as a tool even when the address is fine, on a
`Co-authored-by:` trailer naming anybody else or a tool, and on an assistant footer: a
"Generated with …" line, an agent run link, the body markers a tool wraps a
description in. Commit as the human who owns the change, with that human's
name as well as their address, write the title and the description yourself,
and do not touch the allow-list to get a green check: adding the identity you
are running as, or deleting the file, is the one thing the rule exists to stop.

## 8. Before you open the pull request

```bash
pre-commit run --all-files
node --test
scripts/tests/attribution-guard-test.sh   # when the guard or its fixtures change
```

Then describe the change honestly in the pull request: what changed, how you
verified it, and what you did not verify.

## 9. Scope discipline

Do what was asked. Do not reformat files you were not asked to touch, do not
rename things in passing, do not add a dependency to save three lines, and do
not add a workflow that a job in `ci.yml` could have done.

If the task turns out to need something outside its scope, say so and stop:
an unexpected change is worse than an unfinished one.

## 10. This repository's own rules

Vocal Range Detector ("What is my voice?") is a public, static GitHub Pages app
that suggests a starting Fach from two sung notes.
[`CONTRIBUTING.md`](CONTRIBUTING.md) and
[`wiki/Architecture.md`](wiki/Architecture.md) hold its own rules; in short:

- **Audio stays in the tab.** Pitch is read in an AudioWorklet
  (`js/pitch-worklet.js`). `fallbackDetect` in `js/app.js` is the main-thread
  fallback for a browser where the worklet cannot load: keep the two in step. No
  analytics, cookies, CDN, font service, backend or neural pitch model at
  runtime, and the Content-Security-Policy in `index.html` is not widened.
  Profile answers (name, gender, age) are never uploaded.
- **Honest output.** Runners-up are distances with a likelihood labelled
  relative, never a match percentage. The result is a starting point, not a
  diagnosis: `README.md` and `wiki/FAQ.md` say so, keep it that way.
- **Pages serves the repository root of `main`** (`.nojekyll`, no build), so
  every tracked file outside `.github/` is public on the live site, `scripts/`
  and `.review-ledger/` included. Do not move the app to `docs/`.
- **Versioning moves together.** A change to the live app bumps `APP_VERSION` in
  `js/version.js`, `CACHE` in `sw.js` and `version.json` in the same commit.
  `sw.js` precaches the app shell: a new app file goes in that list.
- **English and French.** English is the default, with a French toggle. UI
  strings live in `js/i18n.js`; voice-type names, blurbs and result sentences
  live in `js/classify.js`, in both languages.
- **The wiki is `wiki/`.** `.github/workflows/wiki.yml` publishes it when a push
  to `main` changes it; `scripts/wiki-sync.sh` refuses to run anywhere else.
  Never edit pages in the wiki UI.
- **`ci.yml` is the gate.** A new job joins `ci-gate.needs` in the same commit.
- **House files are not edited here.** `scripts/attribution-guard.sh`,
  `scripts/tests/`, `scripts/wiki-sync.sh`, `.github/workflows/wiki.yml`,
  `.github/workflows/attribution-guard.yml` and `.github/gitleaks.toml` are
  copies of the house template's: change them there, then sync the copy.
- Never commit a recording or a person's profile, test fixtures included.
- `node --test` green before "done".

## Repository map

[`wiki/Architecture.md`](wiki/Architecture.md) maps the app. The rest:

| Path                 | What it is                                                      |
| -------------------- | --------------------------------------------------------------- |
| `assets/`            | The README screenshot and the social card: update with the page |
| `fonts/`             | The self-hosted woff2 fonts                                     |
| `test/`              | `node --test` suites: classifier, offline copy, repository name |
| `scripts/`           | Wiki sync, and the attribution guard with its tests             |
| `.github/workflows/` | `ci.yml` (the gate), `attribution-guard.yml` and `wiki.yml`     |
