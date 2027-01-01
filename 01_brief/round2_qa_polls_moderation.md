# Round 2 — Q&A acceptance, polls, and moderation

The showcase/devlog direction looks right. Now the parts that make it a
community rather than a noticeboard.

## Q&A Help board with accepted answers

- Questions move through **open -> answered -> accepted**.
- Only the person who asked (the OP) can accept an answer. We will test this by
  switching who we are acting as: a non-OP must not be able to accept, full stop.
- At most **one** accepted answer per question. If the OP changes their mind,
  the badge moves to the new answer and the old one loses it — never two badges.
- Accepted answers should be visually unmistakable in the thread.

## Team & Polls board

- Polls are single-choice. Members can change their vote: the old option loses
  one, the new option gains one, and the total never changes on a re-vote.
- Percentages must always add up to exactly 100%. We have seen forums show
  99% or 101% and it undermines trust in every other number on the page.
  Use a rounding method that guarantees the total (largest remainder is fine).

## Moderation

- Any member can report/hide a reply or thread; hidden content leaves lists
  and counts immediately.
- Hiding must be undoable, restoring exactly what was there before — including
  if the hidden reply was the accepted answer.

As before: state and count correctness first, animation second.
