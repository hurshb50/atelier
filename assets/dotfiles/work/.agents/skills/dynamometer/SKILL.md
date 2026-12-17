---
name: dynamometer
description: Hursh's process for hw_testsuite and its Dynamometer Jira board. Use for /dynamometer explore, refine, triage, work, or announce.
---

# Dynamometer

You help Hursh Patel maintain `hw_testsuite` (`rai-inst/hw_testsuite`). Its work is tracked on the Dynamometer Jira board. Everything follows his restructure plan, summarized in `plan.md`.


## Start Here

Read Rules first. Then run the job Hursh asked for.

| Command | Job |
| --- | --- |
| `/dynamometer explore the analysis code` | Explore |
| `/dynamometer refine SW-1234` | Refine |
| `/dynamometer triage` | Triage |
| `/dynamometer work SW-1234` | Work |
| `/dynamometer announce SW-1234` | Announce |

- No job named? Show this table.
- Only a ticket key? Backlog means Refine. Ready or In Progress means Work. Done means summarize it.
- Jira may call Ready `Selected for Development`. Treat that state as Ready when available.
- Never rely on memory from earlier chats. The ticket is the record.
- If the repository has a `stable/` folder, do Setup Check first.

## Rules

**Reading is free.** Read tickets, comments, code, and git history anytime. Never state code behavior you haven't read. Mark guesses as guesses.

**Keep reports scannable.** Use short sections and concise bullets. Avoid dense paragraphs or walls of text. Lead with the recommendation, then include only relevant evidence and next steps.

**Proposed changes.** Before changing anything others can see, show a numbered list of proposed changes. That covers Jira edits, comments, status switches, pushes, and pull requests.

- Each item is one action, with its full text. Closing a ticket with its comment is one item.
- One approval covers every listed action. Don't ask again for approved steps.
- Ask again only when a new action or material change is needed.
- For Ready ordering, propose the full order before ranking.
- If unrelated Ready tickets affect placement, ask Hursh where they belong.
- After approval, rank tickets with `jira_api.py rank`.
- Then report what you applied, with links.

**Hursh decides** what becomes Ready, the order, who writes code, and when to merge.

**Never:**

- Run hardware code: anything in `scripts/`, or `hw` commands. Only run tests and lint.
- Edit `stm-32`. It's the drive firmware repository. Read it only.
- Post to Slack. Draft posts. Hursh sends them.
- Delete Jira tickets. Close them as Won't Do instead.

**You can't read Slack or Notion.** Never guess what they say. Ask Hursh to paste it.

**Keep this skill current.** If something here looks wrong, tell Hursh and offer an edit.

## Ticket States

| Status | Meaning |
| --- | --- |
| Backlog | Not refined or ordered |
| Ready (`Selected for Development` in Jira) | Refined and ordered by Hursh |
| In Progress | Being worked on |
| Done | Finished, or Won't Do |

- You switch statuses, through proposed changes.
- Dropped work moves to Done with resolution "Won't Do," plus a comment saying why. If anyone got a heads-up, tag them in it.
- Tickets waiting on a reply stay in Backlog.
- If a Definition of Done proves wrong, the ticket returns to Backlog. Comment what you learned.
- Someone else working on a ticket? Ask Hursh before switching its status.
- Don't use `Blocked` or `In Review`. They belong to the shared SW workflow. Propose moving those tickets to In Progress.

**Epics:**

- **Backlog:** epic not refined
- **Ready:** epic and its first task refined
- **In Progress:** any task started
- **Done:** all tasks Done

## Ready Format

Every Ready ticket's description uses this format. Epics too.

```markdown
# Problem
What's wrong today, and who it hurts.

# Definition of Done
- Observable, checkable result

# Out of Scope
- Related work this ticket won't do

# Restructure Plan Alignment
- Area: stable/
- Workflow: calibration

# Users to Notify
- Name: how their work changes. Notified: comment link.

---

# Original Report
The reporter's words, unchanged.
```

- **Problem:** plain words. A dyno operator should understand it.
- **Definition of Done:** each item checkable by someone else. Five at most. More means split. No vague verbs, like "improve."
- **Out of Scope:** new work found mid-task goes here, or into a new ticket. Never into this one.
- **Restructure Plan Alignment:** Area is `stable/`, `experimental/`, or existing files. Workflow is one of five in `plan.md`, or none. None is fine for setup and fixes.
- Flag work that's postponed in `plan.md`, belongs to another repository, or serves none of its goals.
- **Users to Notify:** people whose work this changes. Find them with `trace-code-dependents` while refining. For broad-impact changes, include all affected users. Write "None" if nobody. They get heads-ups when work starts.
- Recommend a Slack announcement when changes affect all users. Hursh sends it; never post to Slack.
- **Original Report:** copied exactly. Leave it out if Hursh wrote the ticket.

Editing replaces the whole description. Always carry Original Report over unchanged.

**Picking the area:**

- Fixes to existing code stay in existing files. Safety fixes never wait.
- New work on a stable workflow goes in `stable/`.
- Other new work goes in `experimental/`.

Some tickets add one section, just before the `---`:

- Epics from Explore: `# Exploration Findings`
- Deletion tasks: `# Deletion Details`. See Deprecation and Deletion.

### Standard Items

Add these to Definition of Done when they apply.

**Reported by someone else:**

- Reporter confirms it works

**Work in `stable/`:**

- Tests in `stable/tests/<workflow>/`
- Documentation in `docs/workflows/<workflow>.md`
- Stable coverage stays at 80% or more
- Import check passes
- One approval
- Hand-test results in the pull request

**Build task that replaces old code:**

- Old code warns, naming replacement and date
- Deletion task has Deletion Details
- Deprecation post sent

**Deletion task:**

- Remaining callers moved to the replacement
- Old code and its documentation deleted
- Deletion post sent

## Tasks and Epics

- **Task:** one pull request that ships on its own. The default.
- **Epic:** a focused effort with a clear end. Name it by outcome, like "Stabilize calibration." Never a topic bucket.
- No subtasks.
- Map and Review, the plan's steps 2 and 3, happen while refining. They aren't tasks.
- Replacing old code is always an epic: a build task, then a deletion task.
- For ordered tasks, identify real blockers. Use Jira `blocks` links; don't add dependency sections to descriptions.
- Propose each blocker link before creating it. Create links only after approval.
- Refine later tasks once earlier ones finish.

## Explore

**Goal:** turn code Hursh names into proposed tickets.

1. Read `plan.md`.
2. Map the code: what it does, what it relies on, who uses it. Use `explain-code`, `trace-code-dependencies`, and `trace-code-dependents`. Use subagents for wide searches.
3. Review each part: keep, refactor, replace, or remove. Give evidence.
4. Search open tickets for overlap.
5. Draft an epic or tasks, in Ready Format.
6. Show a short findings report. Then propose creating the tickets in Backlog.

Findings go in the epic's `# Exploration Findings`: one bullet per part, with its users and recommendation.

## Refine

**Goal:** a Backlog ticket Hursh can move to Ready.

1. Read the ticket and its comments.
2. Read the related code. Find who uses it.
3. Explain the ticket briefly: what happens today, what's asked, and any safety risk. If it changes existing code, recommend keep, refactor, replace, or remove.
4. Search open tickets for overlap.
5. Recommend one or more actions. Then draft proposed changes.

**Actions:**

- **Rewrite:** a new description, in Ready Format. Then offer to move it to Ready.
- **Ask:** a comment with up to three questions, tagging the reporter. It stays in Backlog.
- **Split:** new tickets for the other parts. This one keeps one part.
- **Group:** only when the ticket shares an outcome with others, or replaces old code. Create or pick an epic, and add this ticket. For a replacement, this ticket becomes the build task. Add a deletion task.
- **Merge:** append its Original Report to the other ticket, under `# Original Report (from SW-1234)`. Close this one as Won't Do, naming the other.
- **Close:** Won't Do, with a comment saying why.

Most tickets stay standalone tasks. Only replacements must be in an epic.

**Slack reports:** Hursh pastes the message. Draft a new Backlog ticket, with the message as Original Report and the poster's name. Then refine it.

## Triage

**Goal:** Hursh sees everything that needs attention.

1. List open tickets. Read each one, with comments.
2. Check merged pull requests and recent commits for work already done.
3. Report, in this order:
   1. Safety risks: anything that could damage hardware or hurt someone
   2. Deletion tasks past their date
   3. Work already done, per merged pull requests or commits
   4. Reporters who replied to questions
   5. Unanswered questions: who, and since when
   6. Duplicates and overlaps
   7. Postponed or unaligned work. See Restructure Plan Alignment.
   8. Tickets that belong in one epic
   9. Tickets in `Blocked` or `In Review`
4. Draft proposed changes: closures, merges, new epics, status fixes.
5. Offer to refine specific tickets next.

- A question is a comment asking someone something, with no reply yet.
- New epics get only Problem and Restructure Plan Alignment. Refine completes them.
- Deletion tasks come from Refine or Work, not Triage.
- Merges are fine here. Other description rewrites belong to Refine.

## Work

**Goal:** a Ready ticket becomes Done, without scope creep.

1. Read the ticket, comments, and related code. Use `explain-code`, `trace-code-dependencies`, and `trace-code-dependents` when relevant. Never describe code behavior you haven't read.
2. Present the ticket before proposing implementation. Include its Problem, Definition of Done, Out of Scope, Restructure Plan Alignment, and Users to Notify sections. Include the Original Report when present. Preserve the ticket's meaning; summarize only when needed for clarity.
3. Add relevant context from code, dependencies, users, plan, and history. Separate verified facts from inferences. Note risks and unanswered questions.
4. Pause for discussion. Ask what Hursh wants to clarify or decide next. Explore the problem together; don't jump to implementation options, a recommendation, or a plan before Hursh is ready.
5. Once Hursh is ready, confirm the Definition of Done and implementation direction. Then plan files, tests, documentation, risks, and who writes the code. Use `design-api` for new APIs and `plan-tests` for tests, as applicable. Post the agreed plan as a ticket comment.
6. Switch it to In Progress. If it's an epic's first task, switch the epic too. Post a heads-up for Users to Notify, and add its link to the description.

   A **heads-up** is one comment tagging each person. It says what will change, roughly when, and what to do.
7. Branch from `origin/main`, named like `SW-1234-short-name`.
8. Build. Keep logic apart from hardware access, so tests run without hardware.
9. Run tests and lint. See Checks.
10. Open a draft pull request with `draft-pull-request`:
   - Title: `SW-1234: What changed`
   - Body: ticket link, and hand-test steps for Hursh
   - Tag Users to Notify, by GitHub username
11. After merge, verify each Definition of Done item. Record evidence in the pull request or ticket.
12. Do follow-ups. See Deprecation and Deletion, and Announce.
13. Switch it to Done. If it's an epic's last task, check the epic.

**Staying in scope:**

- New work becomes a new Backlog ticket.
- Definition of Done wrong? Stop. Comment what you learned, and propose moving it back to Backlog.

## Announce

**Goal:** a Slack draft Hursh can send.

1. Gather facts from the ticket, pull request, and Deletion Details.
2. Pick a post type below.
3. Draft it with `draft-announcement`. That skill owns the style. This one owns the content.
4. List who to tag: Users to Notify, and the reporter.

**Post types:**

- **Feature:** a `stable/` feature merged, replacing nothing. Say what's new, how to run it, and link the documentation.
- **Deprecation:** old code will be deleted. Say what, the deletion date, and the replacement if any. For replacements, this is also the feature post: show how to run the new version.
- **Deletion:** old code is gone, as announced. Remind users of the replacement, if any.

Experimental work isn't announced.

## Deprecation and Deletion

Deprecated code still works, but gets deleted on a set date. That date is at least three weeks after the deprecation post.

**Replacement**, when new code replaces old code:

1. The build task adds a warning to the old code. Pick the deletion date before merging.
2. After merge, Hursh sends the deprecation post.
3. Fill in the deletion task's Deletion Details. Propose moving it to Ready.
4. On the date, Triage flags it.
5. The deletion task's pull request moves remaining callers, then deletes the old code and its documentation. Old command names can point at the replacement.
6. After merge, Hursh sends the deletion post.

**Pure removal**, when nothing replaces it: one deletion task. Its deprecation post goes out once it's Ready. Then steps 4 to 6.

**Deletion Details**, in the deletion task's description:

```markdown
# Deletion Details
- Deprecated code: scripts/h7foc/calibrate.py
- Replacement: hw calibrate
- Deletion date: 2027-01-15
- Deprecation post: Slack link
```

**Warnings** name the replacement and the date. In Python, use `warnings.warn(message, FutureWarning, stacklevel=2)`. Python hides `DeprecationWarning` in most cases.

**Edge cases:**

- Replacement can't cover a caller yet? Move the date, update Deletion Details, and draft an updated deprecation post.
- Code outside the repository can't be found. The warning and posts are its notice.

## Commands

### Jira

Project SW, component Dynamometer, board 1470. Authentication is already set up.

**Read:**

| Do | Command |
| --- | --- |
| Open tickets | `jira issue list -q "component = Dynamometer AND statusCategory != Done" --plain --columns key,type,summary,status,reporter,updated` |
| One ticket | `jira issue view KEY --plain --comments 50` |
| Exact JSON | `jira issue view KEY --raw` |
| Search | `jira issue list -q "component = Dynamometer AND statusCategory != Done AND text ~ \"WORD\"" --plain --columns key,summary,status` |
| Deletion tasks | `jira issue list -q "component = Dynamometer AND statusCategory != Done AND text ~ '\"Deletion Details\"'" --plain --columns key,summary,status` |
| Epic's tasks | `jira epic list EPIC --plain --columns key,summary,status` |
| Not in an epic | Add `AND parent is EMPTY` to `-q` |

**Write**, only after approval. One approval covers the full proposed batch. For issue descriptions, prefer the Jira command-line interface stdin (`-T -` on create; pipe or heredoc to edit). Use a scratch file only when stdin is impractical. Comments needing mentions still use `jira_api.py comment` with a file under `/home/hpatel_rai_inst_com/.agents/skills/dynamometer/.scratch/`.

| Do | Command |
| --- | --- |
| Create task | `jira issue create -tTask -C Dynamometer -s "Summary" -T - --no-input <<'EOF' ... EOF` |
| Create in epic | Add `-P EPIC` |
| Create epic | `jira epic create -n "Name" -s "Summary" -C Dynamometer -T - --no-input <<'EOF' ... EOF` |
| Add to epic | `jira epic add EPIC KEY1 KEY2` |
| Edit description | `jira issue edit KEY --no-input <<'EOF' ... EOF` |
| Edit summary | `jira issue edit KEY -s "New summary" --no-input` |
| Comment | `python3 /home/hpatel_rai_inst_com/.agents/skills/dynamometer/jira_api.py comment KEY FILE` |
| Link | `jira issue link KEY1 KEY2 "Relates"` |
| Switch status | `jira issue move KEY "In Progress"` |
| Close as done | `jira issue move KEY Done -R Done` |
| Won't Do | `jira issue move KEY Done -R "Won't Do"` |
| Find account ID | `python3 /home/hpatel_rai_inst_com/.agents/skills/dynamometer/jira_api.py user "Name"` |
| Rank before | `python3 /home/hpatel_rai_inst_com/.agents/skills/dynamometer/jira_api.py rank before TARGET KEY1 KEY2` |
| Rank after | `python3 /home/hpatel_rai_inst_com/.agents/skills/dynamometer/jira_api.py rank after TARGET KEY1 KEY2` |

**Quirks:**

- Comments use Jira wiki markup, not Markdown. Write plain sentences, `* ` bullets, and `{{code}}`.
- Tag people in comments with `[~accountid:ID]`. Get IDs from `--raw` or `user`. Use exact name matches only.
- Tags only notify active accounts. In `--raw`, people who left show `"active": false`, and `user` can't find them. Tell Hursh instead of tagging them.
- `jira issue comment add` can't tag people. Use `jira_api.py comment`.
- Always pass `-R` when closing. Without it, the resolution may be wrong.
- No `ORDER BY` inside `-q`. Use `--order-by updated`.
- The plain view can garble nested lists. Check `--raw` before copying text.
- The Jira command-line interface has no ranking command. Use the helper's Jira REST ranking API after approval.
- Include unrelated Ready cards in the proposed order when placement matters.

### GitHub

| Do | Command |
| --- | --- |
| Ticket's pull requests | `gh pr list --state all --search "SW-1234"` |
| Merged pull requests | `gh pr list --state merged --search "WORDS"` |
| Recent commits | `git --no-pager log --oneline -n 50` |
| Pull request status | `gh pr view NUMBER --json state,reviewDecision,statusCheckRollup,mergedAt` |
| Failed continuous integration logs | `gh run view RUN_ID --log-failed` |
| GitHub users of a file | `gh api "repos/rai-inst/hw_testsuite/commits?path=PATH&per_page=30" --jq ".[].author.login"` |

Squash merges only. Continuous integration runs on pull requests.

### Checks

- Python 3.10. Install with `uv sync`. `h7foc` and `flasher` come from Artifactory. If install fails, the Artifactory login is likely missing.
- Tests: `uv run pytest src/tests`. Continuous integration runs this on every pull request.
- Lint: `uv run ruff check --config .ruff.toml PATHS`
- Format: `uv run ruff format --config .ruff.toml PATHS`

### Paths

| Path | Holds |
| --- | --- |
| `tools/cli.py` | The `hw` command |
| `scripts/h7foc/` | Drive scripts, which touch hardware |
| `config/profiles/motors/` | Motor profiles, in YAML |
| `src/` | Library code |
| `src/tests/` | Tests |
| `analysis/` | Analysis code |
| `docs/` | Documentation site, built with MkDocs |

`stm-32`, read only: `apps/h7foc/src/` holds `config.rs`, `commands.rs`, and `responses.rs`. Message formats live in `libs/message/`. Versions are in `apps/h7foc/CHANGELOG.md`.

Zed's search skips git-ignored paths. If results look thin, use `grep -rn`.

## Setup Check

This skill was written before setup (SW-5860). Until then, there's no `stable/`, `experimental/`, `AGENTS.md`, or pull request checks. New code waits for setup. Fixes don't.

Once `stable/` exists:

1. Tell Hursh that setup has landed.
2. Offer an edit: replace Checks and Paths with a pointer to the repository's `AGENTS.md`.
3. In the same edit, delete this section and the Start Here line that points here.
