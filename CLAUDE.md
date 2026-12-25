# CLAUDE.md

**Follow [`AGENTS.md`](AGENTS.md).** It is the house contract for every assistant
in this repository, section 10 (this repository's own rules) included. Read it
first and in full: this page adds only the commands and does not restate it.

## Commands

```bash
python3 -m http.server 8080               # http://localhost:8080, ?demo=1 for a sample
node --test                               # classifier and repository-name suites
pre-commit run --all-files                # actionlint, hygiene; gitleaks reads staged changes only
gitleaks git --config .github/gitleaks.toml --redact .   # the whole history, as CI scans it
scripts/tests/attribution-guard-test.sh   # the attribution guard, against its fixtures
```
