# State transitions — Indie Game Developer Community

State and count correctness outranks animation. Every rule below is implemented in
`03_reference/src/` and exercised by `verification/` and the in-browser `?selftest=1` mode.
The machine-readable twin of this document is `state_transitions.json`.

## 1. Q&A acceptance: `open -> answered -> accepted`

Status is derived, never stored separately: a question is `accepted` when
`thread.acceptedReplyId` is set, else `answered` when it has at least one visible
reply, else `open`.

| From | Event | Guard | To | Side effects |
|---|---|---|---|---|
| open | first visible reply added | any persona | answered | OP notified (unless replier is OP) |
| answered | accept(reply) | actor is the OP; reply belongs to thread; reply visible | accepted | badge on reply; answer author notified; reputations re-derived |
| accepted | accept(other reply) | actor is the OP | accepted | `acceptedReplyId` replaced atomically; old badge removed in the same step |
| accepted | accepted reply hidden | moderation | answered | `acceptedReplyId` cleared in the same transition |
| any | accept(reply) | actor is **not** the OP | unchanged | rejected (`not_op`); no badge, reputation, or notification change |

Invariants: at most one accepted answer per thread; the accepted reply belongs to
that thread; switching the demo persona is how a reviewer proves non-OP rejection.

## 2. Poll integrity

Ballots are the single source of truth: `poll.ballots` maps each voter to exactly
one option, and option counts are derived from ballots.

| From | Event | Effect |
|---|---|---|
| not voted | vote(option) | ballot recorded; that option +1 |
| voted(a) | vote(b), b != a | a -1 and b +1 atomically; total votes unchanged |
| voted(a) | vote(a) | idempotent no-op |

Percentages use the **largest remainder method** (Hamilton): floor each exact
share, then hand the remaining points to the largest fractional remainders
(ties broken by larger vote count, then option order). Percentages therefore sum
to exactly 100 whenever at least one vote exists, and are all 0 with no votes.
Invariant: `sum(option counts) == number of unique voters`.

## 3. Devlog milestone timeline

Entries carry a semantic version (`0.9.0`), a milestone tag
(`prototype | alpha | beta | release`), and a progress percentage. The timeline
sorts newest first, orders versions semantically within a project, and filters by
milestone chips. Filtering is a pure view operation: it never mutates entries,
and switching views preserves poll, acceptance, notification, and filter state.

## 4. Notification lifecycle and multi-view sync

| From | Event | To |
|---|---|---|
| (none) | someone replies to your thread, accepts your answer, or mentions you | unread |
| unread | mark read (single) | read |
| unread | mark all read | read (all of that user's) |

A notification is never created for the actor themself. The header badge, the
mobile bottom-navigation badge, and the notification drawer count are all derived
from the same notification list for the current persona, so they cannot drift:
`unread badge == unread items` in every view, after every transition.

## 5. Report / hide / undo

`visible -> hidden` removes a reply or thread from lists, counts, answered
status, and reputation, and records an undo snapshot. `hidden -> visible` via
undo restores the exact prior visibility, acceptance, and counts. Hiding the
accepted reply clears acceptance in the same transition (see section 1).

## 6. Reputation

Reputation is a pure derivation, never stored:

```
reputation(user) = 25
  + 5  * visible threads authored
  + 2  * visible replies authored
  + 15 * accepted answers authored
  + total likes on visible replies authored
```

User cards and the leaderboard call the same derivation, so changing an accepted
answer moves both views by exactly the formula amount.
