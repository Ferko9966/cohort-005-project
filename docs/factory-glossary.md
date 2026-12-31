# Factory glossary

The words for this repository's software factory. Product words live in
[GLOSSARY.md](../GLOSSARY.md). The base vocabulary comes from the
[software-factory skill](../.agents/skills/software-factory/SKILL.md).

## Tasks and runs

**Task**:
A kind of work the factory performs, defined once and run many times.
_Avoid_: job, workflow, action, as names for the task.

**Trigger**:
The event that starts a Run.

**Run**:
One execution of a Task on one Runner. A Run never waits for a human.
_Avoid_: session

**Runner**:
The disposable machine a Run executes on. Nothing on it survives the Run.
_Avoid_: server, host, box, sandbox

**Target**:
What a Run works on: a Ticket, a PR or the codebase.
_Avoid_: item, object, subject

**Chain**:
A Run triggering the next one.
_Avoid_: loop

## Services

**Ticket tracker**:
Where Tickets live, and the factory's human interface. Here: GitHub Issues.
_Avoid_: issue tracker, project board

**Git host**:
Where branches, PRs and reviews live. Here: GitHub.
_Avoid_: forge, repo

**Orchestrator**:
The component that receives Triggers and starts Runs. Here: GitHub Actions, not
the agent running the `/implement-spec` skill.
_Avoid_: dispatcher, scheduler

**Observability platform**:
Where a human sees what happened inside each Run. Deferred here.
_Avoid_: logs, monitoring, dashboard

## Tickets

**Ticket**:
A unit of work in the Ticket tracker.
_Avoid_: item, task

**Spec**:
A Ticket that describes a whole deliverable and is split into Sub-tickets.
_Avoid_: PRD, epic

**Sub-ticket**:
A Ticket that belongs to a Spec, sized for one Run.
_Avoid_: sub-task

**Blocker**:
A Ticket that must be Done before another can start.
_Avoid_: dependency

**Agent ticket**:
A Sub-ticket labelled `ready-for-agent`.

**Human ticket**:
A Sub-ticket labelled `ready-for-human`. No Run takes it.

## Ticket states

**Integrated**:
Its code is on the Integration branch, not yet on `main` (`agent:integrated`).
_Avoid_: merged, finished

**Done**:
Integrated or closed. A Done Ticket no longer blocks others.

**Ready ticket**:
An Agent ticket that is not Done, not Parked, and whose Blockers are all Done.

**Frontier**:
The set of Ready tickets.
_Avoid_: queue

**Parked**:
A Ticket whose Run failed, waiting for a human (`agent:blocked`).
_Avoid_: blocked

## Exploring and judging

**Explore**:
Reading the codebase broadly to learn what a piece of work touches. Changes
nothing.

**Exploration notes**:
Facts shared by every Sub-ticket of a Spec: files, seams, conventions, traps.
No Verdict.

**Assess**:
The Task that explores open Tickets and decides what happens to each
(`agent-explore.yml`).

**Assessment**:
The result of Assess, one per Ticket: a Verdict and a comment.

**Verdict**:
A judgement from a closed set of values, returned by a Run. Assess:
`easy-call`, `needs-a-human`, `blocked`. Review: `PASS`, `CHANGES REQUESTED`.

## Delivering a Spec

**Survey**:
Orchestrator logic that reads a Spec's Sub-tickets and picks the next Task. Not
a Task itself.
_Avoid_: triage

**Integration branch**:
The branch where a Spec's Sub-tickets accumulate.
_Avoid_: feature branch

**Delivery PR**:
A PR from the Integration branch to `main`. A Spec can need more than one.
_Avoid_: final PR

## "Blocked" means three things

| Written               | Meaning                                     |
| --------------------- | ------------------------------------------- |
| Verdict `blocked`     | waiting on something outside the repository |
| label `agent:blocked` | a Run failed: the Ticket is **Parked**      |
| **Blocker**           | a Ticket to be Done before another          |
