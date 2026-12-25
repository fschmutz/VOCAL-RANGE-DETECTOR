#!/usr/bin/env bash
#
# attribution-guard-test.sh: the fixtures scripts/attribution-guard.sh has to
# get right, and the ones it has to leave alone.
#
# Plain bash on purpose: bats would be a dependency for one script, and this
# runs in CI on a runner that has nothing installed but jq and gh.
#
# Each case feeds the guard a recorded `gh api .../commits` payload and a pull
# request body file, then asserts the exit status and one line of the output.
# The pairs that matter are the ones that look alike: a `Co-authored-by:`
# trailer naming the owner passes while one naming anybody else fails, and a
# commit about a database cursor passes while an agent footer fails.
#
#   scripts/tests/attribution-guard-test.sh
#
# Exit 0 when every case holds, 1 otherwise.
#
set -uo pipefail

cd "$(dirname "$0")/../.." || exit 1

readonly GUARD="scripts/attribution-guard.sh"
readonly FIXTURES="scripts/tests/fixtures"

# shellcheck source=lib.sh
. scripts/tests/lib.sh

# Stock macOS has no timeout(1). A stand-in that fails, first on PATH, keeps the
# suite and the guard from needing it again.
mkdir -p "${scratch}/stock-macos"
printf '#!/bin/sh\necho "timeout: not on stock macOS" >&2\nexit 127\n' >"${scratch}/stock-macos/timeout"
chmod +x "${scratch}/stock-macos/timeout"
PATH="${scratch}/stock-macos:${PATH}"

case_allow=""

# bounded COMMAND...: COMMAND with no input and ten seconds of processor time. An
# argument loop that never ends is killed there and fails its case, instead of
# holding the job. The limit is per process and stays in this subshell.
bounded() (
  ulimit -t 10
  exec "$@" </dev/null
)

# check_outcome NAME STATUS WANT_STATUS WANT_TEXT: judges one run on its exit
# status and on $last_output holding WANT_TEXT (empty: any output).
check_outcome() {
  if [ "$2" -ne "$3" ]; then
    fail "$1: exit $2, expected $3" "${last_output}"
  elif [[ "${last_output}" != *"$4"* ]]; then
    fail "$1: output does not mention \"$4\"" "${last_output}"
  else
    ok "$1"
  fi
}

# run_case NAME WANT_STATUS WANT_TEXT -- ARGS...  (WANT_TEXT empty: any output)
#
# Every case runs without the live runner context. Inside a workflow the
# runner's GITHUB_EVENT_PATH and GITHUB_REPOSITORY would otherwise reach the
# guard, and an `edited` event turns on the title and body re-read against a
# fixture pull request number that does not exist. A case that tests the
# re-read passes -R, --pr and --refresh-text itself.
#
# Every case reads the fixture allow file (owner@example.com) unless it passes
# --allow-file: the repository's own .github/attribution-allow.txt names its
# real owner, differs from one repository to the next, and never reaches a case.
run_case() {
  local name="$1" want_status="$2" want_text="$3"
  shift 3
  last_output="$(bounded env -u GITHUB_EVENT_PATH -u GITHUB_EVENT_NAME -u GITHUB_REPOSITORY \
    -u GITHUB_BASE_REF -u GH_TOKEN -u GITHUB_TOKEN \
    GITHUB_ACTIONS=false ATTRIBUTION_ALLOW="${case_allow}" \
    ATTRIBUTION_ALLOW_FILE="${FIXTURES}/allow-owner.txt" "${GUARD}" "$@" 2>&1)"
  check_outcome "${name}" $? "${want_status}" "${want_text}"
  case_allow=""
}

# --- identity -----------------------------------------------------------------

run_case "clean commits and a clean body pass" 0 "no foreign attribution" \
  --commits-file "${FIXTURES}/commits-clean.json" \
  --body-file "${FIXTURES}/body-clean.md"

run_case "an author nobody vouched for fails" 1 "author <somebody@example.com>" \
  --commits-file "${FIXTURES}/commits-foreign-author.json" --commits-only

run_case "an agent as committer fails" 1 "committer <cursoragent@cursor.com>" \
  --commits-file "${FIXTURES}/commits-foreign-committer.json" --commits-only

run_case "a GitHub web merge passes" 0 "no foreign attribution" \
  --commits-file "${FIXTURES}/commits-web-merge.json" \
  --body-file "${FIXTURES}/body-clean.md"

run_case "dependabot and github-actions pass" 0 "no foreign attribution" \
  --commits-file "${FIXTURES}/commits-bot-author.json" \
  --body-file "${FIXTURES}/body-clean.md"

# The name beside the address is its own check: the address here is the
# owner's and is on the list, and the commit still fails.
run_case "a tool as the author name fails" 1 "author name \"Cursor Agent\" reads as a tool" \
  --commits-file "${FIXTURES}/commits-tool-name.json" --commits-only

run_case "a tool as the committer name fails" 1 "committer name \"Claude\" reads as a tool" \
  --commits-file "${FIXTURES}/commits-tool-name.json" --commits-only

run_case "a human whose name collides fails by default" 1 "author name \"Jean-Claude Dubois\" reads as a tool" \
  --commits-file "${FIXTURES}/commits-human-name.json" --commits-only

case_allow="jc.dubois@example.com,name:Jean-Claude Dubois"
run_case "a name: entry exempts that human" 0 "no foreign attribution" \
  --commits-file "${FIXTURES}/commits-human-name.json" \
  --body-file "${FIXTURES}/body-clean.md"

# A tool's name written as one word, whatever its case, is still that tool's
# name, in every place a name is read. A person's name that only starts or ends
# like one is not.
# name_case WANT_STATUS NAME: one commit authored by NAME at the owner's address.
name_case() {
  local want_text="author name \"$2\" reads as a tool" verdict="a tool"
  [ "$1" -eq 1 ] || { want_text="no foreign attribution" verdict="a person"; }
  jq -n --arg name "$2" '[{sha: "c1c1c1c1c1c1", commit: {message: "fix: x",
    author: {name: $name, email: "owner@example.com"},
    committer: {name: "owner", email: "owner@example.com"}}}]' >"${scratch}/name.json"
  run_case "\"$2\" is ${verdict}" "$1" "${want_text}" --commits-file "${scratch}/name.json" --commits-only
}

for name in OpenAIBot openaibot OPENAIBOT ClaudeBot ClaudeCode CursorAgent CopilotAgent GitHubCopilot \
  ChatGPTBot GeminiAI DevinAI OpenAICodex GPT4 gpt4o Claude3Opus "Release OpenAIBot" \
  ClaudeOpus ClaudeSonnet GeminiPro CursorIDE Claude37Sonnet GPT35Turbo \
  AIAssistant AIAgent BackgroundAgent "AI Assistant" "Background Agent"; do
  name_case 1 "${name}"
done
for name in "Claudette Dupont" "Marie CLAUDEL" "Claudia Rossi" "Devinder Singh" "Sandra Devine" \
  "Nina Devinci" claude75 devin99 "Rita Geminiani" "Aidan Botsford" "Kai Agerholm" "Gptman Codey"; do
  name_case 0 "${name}"
done

jq -n '[{sha: "c2c2c2c2c2c2", commit: {
  message: "fix: x\n\nCo-authored-by: OpenAIBot <owner@example.com>",
  author: {name: "owner", email: "owner@example.com"},
  committer: {name: "OpenAIBot", email: "owner@example.com"}}}]' >"${scratch}/name.json"
run_case "a one-word tool name as the committer fails" 1 "committer name \"OpenAIBot\" reads as a tool" \
  --commits-file "${scratch}/name.json" --commits-only
run_case "a one-word tool name in a trailer fails" 1 "Co-authored-by name \"OpenAIBot\" reads as a tool" \
  --commits-file "${scratch}/name.json" --commits-only
case_allow="name:OpenAIBot"
run_case "a name: entry exempts a one-word name too" 0 "no foreign attribution" \
  --commits-file "${scratch}/name.json" --commits-only

# --- the allow file is missing, empty, or unreadable ---------------------------

# There is no built-in owner to fall back on: with no address configured the
# guard refuses to run, so a deleted allow file is an error, never a pass.
run_case "a missing allow file and no ATTRIBUTION_ALLOW is an error" 2 "no address on the allow-list" \
  --allow-file "${FIXTURES}/no-such-allow-file.txt" \
  --commits-file "${FIXTURES}/commits-clean.json" --commits-only

case_allow="owner@example.com"
run_case "a missing allow file warns when ATTRIBUTION_ALLOW carries the run" 0 "is missing" \
  --allow-file "${FIXTURES}/no-such-allow-file.txt" \
  --commits-file "${FIXTURES}/commits-clean.json" --commits-only

case_allow="owner@example.com"
run_case "a missing allow file still fails a foreign author" 1 "author <somebody@example.com>" \
  --allow-file "${FIXTURES}/no-such-allow-file.txt" \
  --commits-file "${FIXTURES}/commits-foreign-author.json" --commits-only

run_case "a comment-only allow file is an error" 2 "no address on the allow-list" \
  --allow-file "${FIXTURES}/allow-comments-only.txt" \
  --commits-file "${FIXTURES}/commits-clean.json" --commits-only

# chmod 000 means nothing to root, so this one only runs where it can.
if [ "$(id -u)" -ne 0 ]; then
  unreadable="$(mktemp)"
  printf '%s\n' "owner@example.com" >"${unreadable}"
  chmod 000 "${unreadable}"
  run_case "an unreadable allow file is an error when it is the only source" 2 "is not readable" \
    --allow-file "${unreadable}" \
    --commits-file "${FIXTURES}/commits-clean.json" --commits-only
  rm -f "${unreadable}"
else
  echo "skip an unreadable allow file is an error (running as root)"
fi

# GitHub sends `"author": null` for an email it cannot map to an account. The
# name check must still see the name: an empty login once shifted every later
# field one slot left, and "Claude" was read as a committer login.
run_case "a tool-named author is caught when the author login is absent" 1 "author name \"Claude\"" \
  --commits-file "${FIXTURES}/commits-tool-name-no-login.json" --commits-only

# A refresh that cannot reach the API must fail, not fall back to the payload.
stub="$(mktemp -d)"
printf '#!/bin/sh\nexit 1\n' >"${stub}/gh"
chmod +x "${stub}/gh"
saved_path="${PATH}"
PATH="${stub}:${PATH}"
run_case "a failed re-read of the title and body is an error" 2 "could not re-read" \
  -R owner/repo --pr 1 --refresh-text \
  --commits-file "${FIXTURES}/commits-clean.json"
PATH="${saved_path}"
rm -rf "${stub}"

# A refresh with no pull request to re-read is the same failure: skipping it
# would check whatever title and body the payload or the files carried.
run_case "a refresh with no repository or pull request is an error" 2 "cannot re-read" \
  --refresh-text --commits-file "${FIXTURES}/commits-clean.json"

# --- the allow-list is configurable -------------------------------------------

run_case "an address off the list fails" 1 "author <deputy@example.com>" \
  --commits-file "${FIXTURES}/commits-env-allowed.json" --commits-only

case_allow="deputy@example.com"
run_case "ATTRIBUTION_ALLOW adds an address" 0 "no foreign attribution" \
  --commits-file "${FIXTURES}/commits-env-allowed.json" \
  --body-file "${FIXTURES}/body-clean.md"

# --- commit messages ----------------------------------------------------------

run_case "a trailer naming someone else fails" 1 \
  "Co-authored-by: <somebody@example.com> is not on the attribution allow-list (${FIXTURES}/allow-owner.txt)" \
  --commits-file "${FIXTURES}/commits-foreign-trailer.json" --commits-only

run_case "a trailer naming the owner passes" 0 "no foreign attribution" \
  --commits-file "${FIXTURES}/commits-owner-trailer.json" \
  --body-file "${FIXTURES}/body-clean.md"

run_case "a trailer naming an agent fails" 1 "Co-authored-by: <cursoragent@cursor.com>" \
  --commits-file "${FIXTURES}/commits-agent-trailer.json" --commits-only

# An allow-listed address does not make a tool a co-author: the name beside it
# is checked as it is for the author and the committer, and a human whose name
# collides is exempted the same way, by a name: entry.
run_case "a trailer with an allowed address under a tool name fails" 1 "Co-authored-by name \"Claude\" reads as a tool" \
  --commits-file "${FIXTURES}/commits-tool-coauthor.json" --commits-only

run_case "a trailer naming a colliding human fails by default" 1 "Co-authored-by name \"Jean-Claude Dubois\" reads as a tool" \
  --commits-file "${FIXTURES}/commits-human-coauthor.json" --commits-only

case_allow="name:Jean-Claude Dubois"
run_case "a name: entry exempts that co-author" 0 "no foreign attribution" \
  --commits-file "${FIXTURES}/commits-human-coauthor.json" --commits-only

run_case "an agent footer in a commit message fails" 1 "link to an assistant product page" \
  --commits-file "${FIXTURES}/commits-agent-footer.json" --commits-only

# The footer rules overlap, the usual footer trips four of them at once, so
# these two carry nothing but the rule they are named after. Delete the rule
# and the case goes red instead of being covered by a neighbour.
run_case "a robot emoji on its own fails" 1 "robot-emoji attribution footer" \
  --commits-file "${FIXTURES}/commits-robot-emoji.json" --commits-only

run_case "\"Generated with\" plus a tool name on its own fails" 1 "\"generated with\" assistant footer" \
  --commits-file "${FIXTURES}/commits-generated-with.json" --commits-only

# One tool list feeds the name check and the footer check: a tool the name
# check knew and the footer check did not ("Devin") once passed as a footer.
run_case "\"Generated with\" naming any listed tool fails" 1 "PR body: \"generated with\" assistant footer" \
  --commits-file "${FIXTURES}/commits-clean.json" \
  --body-file "${FIXTURES}/body-generated-with-devin.md"

# The false-positive case, and the reason the patterns are footer-shaped: a
# database cursor, a fixture generated with Playwright, and a cursor.com URL
# that is not an agent run.
run_case "ordinary prose about a cursor passes" 0 "no foreign attribution" \
  --commits-file "${FIXTURES}/commits-ordinary-prose.json" \
  --body-file "${FIXTURES}/body-clean.md"

# A commit message that names the tools mid-sentence (which is what a commit
# changing this guard looks like) is prose, not a footer.
run_case "a message that names tools mid-sentence passes" 0 "no foreign attribution" \
  --commits-file "${FIXTURES}/commits-prose-names-a-tool.json" \
  --body-file "${FIXTURES}/body-clean.md"

# --- the pull request title and body ------------------------------------------

run_case "a clean title and body pass" 0 "no foreign attribution" \
  --commits-file "${FIXTURES}/commits-clean.json" \
  --title-file "${FIXTURES}/title-clean.txt" \
  --body-file "${FIXTURES}/body-clean.md"

run_case "an agent in the title fails" 1 "PR title: agent attribution" \
  --commits-file "${FIXTURES}/commits-clean.json" \
  --title-file "${FIXTURES}/title-agent.txt" \
  --body-file "${FIXTURES}/body-clean.md"

run_case "the agent body markers fail" 1 "PR body: Cursor agent pull request body marker" \
  --commits-file "${FIXTURES}/commits-clean.json" \
  --body-file "${FIXTURES}/body-markers.md"

run_case "an \"Open in ...\" footer fails" 1 "PR body:" \
  --commits-file "${FIXTURES}/commits-clean.json" \
  --body-file "${FIXTURES}/body-agent-footer.md"

run_case "a \"Generated with\" footer fails" 1 "PR body:" \
  --commits-file "${FIXTURES}/commits-clean.json" \
  --body-file "${FIXTURES}/body-generated-with.md"

# --- the runner's own context -------------------------------------------------

# This suite runs inside the `edited` workflow too. The runner exports its
# event and repository; they must not reach a fixture case, or every case that
# reads the title and body tries the API for a pull request that is not there.
runner_event="$(mktemp)"
printf '%s\n' '{"action":"edited","pull_request":{"number":45,"title":"x","body":""}}' >"${runner_event}"
saved_event_path="${GITHUB_EVENT_PATH-}" saved_event_set="${GITHUB_EVENT_PATH+set}"
saved_repository="${GITHUB_REPOSITORY-}" saved_repository_set="${GITHUB_REPOSITORY+set}"
export GITHUB_EVENT_PATH="${runner_event}" GITHUB_REPOSITORY="owner/repo"
run_case "an edited event in the runner's env does not reach a case" 0 "no foreign attribution" \
  --commits-file "${FIXTURES}/commits-clean.json" \
  --body-file "${FIXTURES}/body-clean.md"
if [ -n "${saved_event_set}" ]; then export GITHUB_EVENT_PATH="${saved_event_path}"; else unset GITHUB_EVENT_PATH; fi
if [ -n "${saved_repository_set}" ]; then export GITHUB_REPOSITORY="${saved_repository}"; else unset GITHUB_REPOSITORY; fi
rm -f "${runner_event}"

# --- a tool's name at the head of a line ---------------------------------------

# A line that is the footer alone fails, and so does the tag an agent puts in
# front of its own title. A sentence that starts with the name is prose.
# line_case WANT_STATUS LINE: one commit of the owner's whose body holds LINE.
line_case() {
  local want_text="attribution; \"$2\"" verdict="a footer"
  [ "$1" -eq 1 ] || { want_text="no foreign attribution" verdict="prose"; }
  jq -n --arg line "$2" '[{sha: "c3c3c3c3c3c3", commit: {message: "docs: x\n\n\($line)\n",
    author: {name: "owner", email: "owner@example.com"},
    committer: {name: "owner", email: "owner@example.com"}}}]' >"${scratch}/line.json"
  run_case "\"$2\" is ${verdict}" "$1" "${want_text}" --commits-file "${scratch}/line.json" --commits-only
}

for line in "Claude Code" "claude code" "CLAUDE CODE" "Claude Code." "- **Claude Code**" \
  "[Claude Code](https://claude.com/claude-code)" "Claude Code: https://claude.com/claude-code" \
  "Claude Code <noreply@example.com>" "Cursor Agent" "_Background Agent_" \
  "[Cursor Agent] close the cursor" "- [claude code] close the cursor" \
  "Claude Code (Opus 4.5)" "Claude Code, Opus 4.5" "Claude Code v2.0.14" "Claude Code: claude-opus-4-5" \
  "Cursor Agent (composer-1)" "Cursor Agent (gpt-4o)" "Cursor Agent (gemini-2.5-pro)" \
  "Claude Code (claude-sonnet-4-5[1m])" "Claude Code v2.0.14 (Opus 4.5)" \
  "Claude Code (www.claude.com/claude-code)" "Claude Code (claude.com)"; do
  line_case 1 "${line}"
done
for line in "Claude Code reads CLAUDE.md" "CLAUDE CODE READS CLAUDE.md" "- Claude Code loads the rule by itself" \
  "Claude Code, Copilot and Cursor read AGENTS.md" "Claude Code's settings moved" \
  "[Claude Code](https://claude.com/claude-code) reads CLAUDE.md" \
  "Claude Code 2.0 reads CLAUDE.md" "Claude Code (Opus 4.5) reads CLAUDE.md" \
  "Claude Code: read CLAUDE.md first" "Claude Code, Copilot, Cursor" "Claude Code, Gemini" \
  "| Claude Code | 12 | 34 |" "- Claude Code: 42" "- Claude Code (#42)" "Claude Code: 100%" \
  "Claude Code 2026-10-05" \
  "Cursor agent settings moved to wiki/" "Background agent retries are bounded"; do
  line_case 0 "${line}"
done

# --- on a pull request, the default branch's allow-list decides -----------------

# The runner sets GITHUB_BASE_REF on a pull request. The allow-list is then read
# from the default branch through the API: never from the checkout, which is the
# pull request's own copy, and never from the branch the pull request targets,
# which need not be a protected one. Both of those name the deputy here, so a
# guard that reads either lets the deputy's commit through and goes red.
#
# The stub answers a read that names a branch with that poisoned list, and the
# default branch's file from $STUB_DEFAULT: its text (printf %b), `absent` when
# the branch has no such file, `unseen` for a repository the token cannot see,
# `directory` for a path that is no text file, `silent` for a call that succeeds
# and says nothing, unset for one that fails. It
# applies the guard's own --jq filter to an API-shaped answer, as gh does. For
# `unseen` gh fails by itself too; the stub leaves it to the filter, so that the
# filter alone has to tell that answer from `absent`.
pull_stub="${scratch}/gh-default"
pull_checkout="${scratch}/pr-checkout"
mkdir -p "${pull_stub}" "${pull_checkout}/.github"
printf 'owner@example.com\ndeputy@example.com\n' >"${pull_checkout}/.github/attribution-allow.txt"
cat >"${pull_stub}/gh" <<'STUB'
#!/bin/sh
case "$*" in
  *"?ref="*)
    printf 'owner@example.com\ndeputy@example.com\n'
    exit 0
    ;;
  "api graphql "*"owner=owner "*"name=repo "*"file=HEAD:.github/attribution-allow.txt "*) ;;
  *) exit 99 ;;
esac
filter="" previous=""
for arg in "$@"; do
  [ "${previous}" = --jq ] && filter="${arg}"
  previous="${arg}"
done
if [ -z "${STUB_DEFAULT+set}" ]; then
  echo "gh: Bad Gateway (HTTP 502)" >&2
  exit 1
fi
case "${STUB_DEFAULT}" in
  silent) ;;
  absent) echo '{"data":{"repository":{"object":null}}}' ;;
  unseen) echo '{"data":{"repository":null}}' ;;
  directory) echo '{"data":{"repository":{"object":{}}}}' ;;
  *) printf '%b' "${STUB_DEFAULT}" | jq -Rs '{data: {repository: {object: {text: .}}}}' ;;
esac | jq -r "${filter}"
STUB
chmod +x "${pull_stub}/gh"

# pull_case NAME WANT_STATUS WANT_TEXT [ATTRIBUTION_ALLOW]: the deputy's commit,
# run from the pull request's checkout with the runner's pull request context,
# into the branch $target (main unless a case sets it).
pull_case() {
  last_output="$(cd "${pull_checkout}" && bounded env -u GITHUB_EVENT_PATH -u GITHUB_EVENT_NAME \
    -u GH_TOKEN -u GITHUB_TOKEN -u ATTRIBUTION_ALLOW_FILE \
    PATH="${pull_stub}:${PATH}" GITHUB_ACTIONS=false GITHUB_BASE_REF="${target:-main}" \
    GITHUB_REPOSITORY=owner/repo ATTRIBUTION_ALLOW="${4:-}" \
    "${OLDPWD}/${GUARD}" \
    --commits-file "${OLDPWD}/${FIXTURES}/commits-env-allowed.json" --commits-only 2>&1)"
  check_outcome "$1" $? "$2" "$3"
}

readonly UNREAD="could not read .github/attribution-allow.txt from the default branch of owner/repo (see the error above)"

STUB_DEFAULT='owner@example.com\n' \
  pull_case "the default branch's allow-list decides, not the pull request's copy" 1 \
  "author <deputy@example.com> is not on the attribution allow-list (.github/attribution-allow.txt on the default branch)"
STUB_DEFAULT='owner@example.com\n' target=feature \
  pull_case "a pull request into another branch is held to the default branch's list" 1 "author <deputy@example.com>"
STUB_DEFAULT='owner@example.com\ndeputy@example.com\n' \
  pull_case "an address on the default branch's allow-list passes" 0 "no foreign attribution"
STUB_DEFAULT='owner@example.com\ndeputy@example.com\n' target=feature \
  pull_case "an address on the default branch passes into any branch" 0 "no foreign attribution"
STUB_DEFAULT='# nobody yet\n' \
  pull_case "a comment-only list on the default branch is an error" 2 "no address on the allow-list"
pull_case "a failed read is an error, never the pull request's copy" 2 "${UNREAD}"
pull_case "a failed read is an error when ATTRIBUTION_ALLOW names the author too" 2 "${UNREAD}" "deputy@example.com"
STUB_DEFAULT=unseen \
  pull_case "a repository the token cannot see is a failed read" 2 "${UNREAD}" "deputy@example.com"
STUB_DEFAULT=directory \
  pull_case "an allow file that is no text file is a failed read" 2 "${UNREAD}" "deputy@example.com"
STUB_DEFAULT=silent \
  pull_case "an empty answer is a failed read" 2 "${UNREAD}" "deputy@example.com"
STUB_DEFAULT='owner@example.com\n' \
  pull_case "a message names both lists when both were read" 1 \
  "(.github/attribution-allow.txt on the default branch or ATTRIBUTION_ALLOW)" "somebody@example.com"

# The first pull request of a repository that adopts the guard brings the allow
# file with it, so the default branch has none. ATTRIBUTION_ALLOW, which takes
# write access to the repository to set, vouches for its author; the pull
# request's copy still never does.
STUB_DEFAULT=absent \
  pull_case "a first pull request passes when ATTRIBUTION_ALLOW names its author" 0 "no foreign attribution" "deputy@example.com"
STUB_DEFAULT=absent \
  pull_case "a first pull request says that ATTRIBUTION_ALLOW decided" 0 \
  "the default branch of owner/repo has no .github/attribution-allow.txt" "deputy@example.com"
STUB_DEFAULT=absent \
  pull_case "a first pull request fails when ATTRIBUTION_ALLOW names somebody else" 1 \
  "author <deputy@example.com> is not on the attribution allow-list (ATTRIBUTION_ALLOW)" "owner@example.com"
STUB_DEFAULT=absent \
  pull_case "a first pull request without ATTRIBUTION_ALLOW is told to set it" 2 "gh variable set ATTRIBUTION_ALLOW"

# --- the hint after a failure leads to a fix -----------------------------------

STUB_DEFAULT='owner@example.com\n' \
  pull_case "the hint sends a missing address to the default branch" 1 "allow-list is added on the default branch"
STUB_DEFAULT='owner@example.com\n' \
  pull_case "the hint says that the pull request's copy is not read" 1 "in this pull request is not read"
hint="${last_output}"
run_case "outside a pull request the hint names the file that was read" 1 \
  "allow-list is added to ${FIXTURES}/allow-owner.txt" \
  --commits-file "${FIXTURES}/commits-foreign-author.json" --commits-only

# The commands the hint prints for a wrong author, run as printed with their
# placeholders filled in, from a checkout whose git identity is still the
# agent's.
readonly OWNER="Owner Person <owner@example.com>"
readonly SECOND="Second Person <second@example.com>"
hint_git() {
  GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_SYSTEM=/dev/null git -C "${hint_repo}" "$@"
}

# hint_line PATTERN: the hint's lines that open with PATTERN, filled in.
hint_line() {
  sed -n "s/^ *\($1.*\)\$/\1/p" <<<"${hint}" |
    sed -e "s/NAME/${OWNER%% <*}/g" -e 's/ADDRESS/owner@example.com/g' -e 's#origin/BASE#main#g'
}

# hint_branch NAME [AUTHOR]: a repository whose branch holds an empty commit of
# the agent's, then one by AUTHOR (the agent when not given).
hint_branch() {
  hint_repo="${scratch}/$1"
  mkdir -p "${hint_repo}"
  hint_git init -q
  hint_git symbolic-ref HEAD refs/heads/main
  hint_git config user.name "Cursor Agent"
  hint_git config user.email cursoragent@cursor.com
  hint_git commit -q --allow-empty -m "base"
  hint_git checkout -q -b change
  hint_git commit -q --allow-empty -m "ci: run again"
  echo x >"${hint_repo}/x"
  hint_git add x
  hint_git commit -q -m "feat: x" ${2:+--author="$2"}
}

# hint_case NAME WANT COMMANDS: COMMANDS leave the branch with the log WANT.
hint_case() {
  last_output="$(cd "${hint_repo}" && GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_SYSTEM=/dev/null \
    GIT_EDITOR=true GIT_SEQUENCE_EDITOR="${scratch}/mark-first" bash -e -c "$3" 2>&1)"
  if [ "$(hint_git log --format='%an <%ae>, %cn <%ce>: %s' main..change)" = "$2" ]; then
    ok "$1"
  else
    fail "$1" "$3
${last_output}"
  fi
}

# mark-first stands in for the person who marks the wrong commit, the first one.
cat >"${scratch}/mark-first" <<'MARK'
#!/bin/sh
sed '1s/^pick/edit/' "$1" >"$1.new" && mv "$1.new" "$1"
MARK
chmod +x "${scratch}/mark-first"

hint_branch hint-every
hint_case "the hint's commands give every commit back to its owner" \
  "${OWNER}, ${OWNER}: feat: x
${OWNER}, ${OWNER}: ci: run again" \
  "$(hint_line 'git config user\.')
$(hint_line 'git rebase --exec')"

hint_branch hint-one "${SECOND}"
hint_case "the hint's commands correct one commit and leave the other its author" \
  "${SECOND}, ${OWNER}: feat: x
${OWNER}, ${OWNER}: ci: run again" \
  "$(hint_line 'git config user\.')
$(hint_line 'git rebase -i')
$(hint_line 'git commit --amend')
$(hint_line 'git rebase --continue')"

# --- copied into repositories whose gates take ASCII only ---------------------

last_output="$(LC_ALL=C grep -n '[^[:print:][:blank:]]' "${GUARD}" scripts/tests/attribution-guard-test.sh)"
check_outcome "the guard and this suite are plain ASCII" $? 1 ""

# --- refusals -----------------------------------------------------------------

run_case "a pull request with no commits is an error" 2 "no commits" \
  --commits-file "${FIXTURES}/commits-empty.json" --commits-only

run_case "an unknown argument is an error" 2 "unknown argument" --nonsense

# An option that takes a value, given last, once looped forever (`shift 2`
# fails on one argument): `bounded` turns a hang back into a failure.
for option in --pr -R --commits-file --allow-file --title-file --body-file; do
  run_case "${option} with no value is an error" 2 "${option} needs a value" \
    --commits-file "${FIXTURES}/commits-clean.json" "${option}"
done

# --- the success line says what was checked -----------------------------------

run_case "--commits-only does not claim the title and body" 0 "title and body not checked" \
  --commits-file "${FIXTURES}/commits-clean.json" --commits-only
if grep -q "and the pull request title and body carry" <<<"${last_output}"; then
  fail "--commits-only success line names the title and body" "${last_output}"
fi

# --- a pull request longer than the API's commit list -------------------------

# GitHub stops /pulls/N/commits at 250 entries. The stub answers the list with
# the clean fixture (2 commits) and the pull request with its own count.
stub="${scratch}/gh-count"
mkdir -p "${stub}"
cat >"${stub}/gh" <<STUB
#!/bin/sh
case "\$2" in
  */commits) cat "${PWD}/${FIXTURES}/commits-clean.json" ;;
  */pulls/*) echo "\${STUB_COMMITS:-2}" ;;
  *) exit 99 ;;
esac
STUB
chmod +x "${stub}/gh"
saved_path="${PATH}"
PATH="${stub}:${PATH}"
STUB_COMMITS=2 run_case "a pull request the API lists in full passes" 0 "2 commit(s)" \
  -R owner/repo --pr 7 --commits-only
STUB_COMMITS=300 run_case "a pull request longer than the API's list is an error" 2 "listed 2 of the 300 commits" \
  -R owner/repo --pr 7 --commits-only
PATH="${saved_path}"

summary attribution-guard-test
