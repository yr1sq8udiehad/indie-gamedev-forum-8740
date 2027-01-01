# Round 3 — Notifications, reputation, and mobile navigation

Final round of requirements before we call this done.

## Notifications that stay in sync everywhere

- A new reply to your thread, or your answer being accepted, creates a
  notification for you (never for yourself).
- The unread count appears in three places: the header, the mobile bottom
  navigation, and the notification drawer. All three must agree after every
  action — mark one read, mark all read, switch who you are acting as.
  `badge == unread items`, always, in every view.

## Reputation from a stated formula

- Reputation is derived, not stored: base points plus contributions for
  threads, replies, accepted answers, and likes (exact formula in the state
  transition document).
- The same number must appear on the member card and the leaderboard, and
  changing an accepted answer must move it by exactly the formula amount.

## Mobile and view switching

- At phone width (<= 640px) the layout is a single column with a bottom
  navigation bar that never overlaps content.
- Switching between boards, a thread, the devlog timeline, notifications, and
  the leaderboard must not lose state: votes, acceptance, read/unread, and
  milestone filters all survive navigation.
- Text contrast at least 4.5:1 everywhere, per the design tokens.

## How we will check it

We will click through acceptance as OP and non-OP, re-vote in polls and add up
the percentages, filter the devlog timeline, hide and undo content, and watch
the three unread badges while marking notifications read. A built-in self-test
page that reports these invariants as pass/fail JSON would make our review —
and yours — much faster.
