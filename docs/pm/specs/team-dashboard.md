# Spec: the team dashboard

Owner: Engineer. Written by the product manager, 8 December 2026. Priority 2.

## Why
Ricco wants to manage the team on evidence: which role does its job well, which one costs the
most, where the problems come from. The PM uses it to fix agent files, and to decide where a
reviewer helps and where it only costs.

## Data (all already on disk; no new logging by the agents)
- **Runs and tokens:** Claude Code keeps every sub-agent's transcript in
  `~/.claude/projects/<this repo>/<session>/subagents/agent-<id>.jsonl`, with
  `agent-<id>.meta.json` naming the role (`agentType`, e.g. `tactics-reviewer`) and the model.
  Every assistant message has `usage` (input, cache creation, cache read, output tokens). Wall
  time comes from the message timestamps; tool calls from the tool-use blocks. Which reel a run
  belongs to: the reel id in its first prompt.
- **Outcomes:** `playbook/reviews/*.md` and `reels/<id>/reviews/*.md` (`PASS` or `REJECT`, round
  number, the rule broken and the owner), `reels/<id>/feedback-<n>.md` (Ricco's points, with
  owner), `reels/<id>/decisions.md` (Ricco's overrides), `reels/known-errors.md`, git log.
- Cost: tokens times the model's price, from one price table in a data file the PM can edit.

## KPIs, per role (and per role per reel)
| KPI | Meaning |
| --- | --- |
| Runs | how many times the role was started |
| First-pass rate | share of its work passed by its reviewer on round 1 (makers) |
| Rounds to pass | average review rounds before a pass |
| Escapes | Ricco's feedback points owned by this role: problems that got past the team (the most important number) |
| Known-error repeats | a known error appearing again in this role's work |
| Catches | reviewers: rejections that led to a real fix |
| Overruled | reviewers: rejections Ricco overruled (false alarms) |
| Missed | reviewers: Ricco's feedback in the area they review that they passed |
| Tokens / cost | per run and per reel, input, output and cache separately |
| Time | wall time per run |
| Escalations | three-rejection stops |

## Points (out of 100 per role per reel; the PM may retune, keep them in one data file)
Start at 100. Makers: −10 per rejection of their work, −20 per Escape, −30 per Known-error repeat.
Reviewers: +5 per Catch (cap 100), −15 per Overruled, −20 per Missed. Everyone: −5 if the role's
tokens for the reel are over 1.5x its median, +5 if under 0.75x. Show the formula next to the
score, so a score is never a mystery.

## Form
`pnpm team-stats` writes `out/team-stats.json`, and a **Team** page in the Studio (next to Reels)
shows it: one row per role with its score and KPIs, a filter by reel, and a click-through to the
review and feedback files behind each number. No charts the data doesn't need; a table first.

## Done when
- The numbers for the cover-shadow runs match a hand count of the review files (state the count
  in your report) and token totals match a sum over the transcripts.
- Tests for the parser of each file type.
