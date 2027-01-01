# Manual verification checklist

Serve the reference app (`cd 03_reference && python3 -m http.server 8000`),
open `http://127.0.0.1:8000`, and work through each step. Every step has a
binary expected outcome.

## Q&A acceptance

- [ ] Q&A Help board shows Open, Answered, and Accepted pills across its 7 questions.
- [ ] Open "Why does my coyote-time jump fire twice after landing?" acting as
      Jun Park: Ada Nowak's answer carries the green Accepted badge; the other
      answers show enabled "Accept answer" buttons.
- [ ] Accept Theo Alvarez's answer: exactly one badge exists afterwards, now on
      Theo's answer; Theo's reputation on his card rises by 15.
- [ ] Switch "Acting as" to Theo Alvarez: accept controls read
      "Accept (OP only)" and are disabled. Switch back to Jun Park.

## Poll integrity

- [ ] In the spring jam poll, note the four percentages; they sum to 100%.
- [ ] Vote for a different option: the old option loses exactly one vote, the
      new option gains exactly one, "9 voters" is unchanged, percentages still
      sum to 100%.
- [ ] Vote for the same option again: nothing changes.

## Devlog timeline

- [ ] Open Devlog timeline: entries show version, milestone pill, and progress bar.
- [ ] Click Beta: only beta entries remain, and the chip count matches the list.
- [ ] Click All milestones: every entry returns; poll and acceptance state from
      earlier steps is unchanged when you navigate back.

## Notifications and moderation

- [ ] Header bell badge, notification drawer count, and (at ≤640px width)
      bottom-navigation Alerts badge all show the same number.
- [ ] Mark one notification read: all three numbers drop by one together.
- [ ] Mark all read: all three show no badge / zero unread.
- [ ] Report/hide the accepted answer in the coyote-time thread: the question
      returns to Answered and the reply count drops by one.
- [ ] Click Undo in the toast: the reply, its Accepted badge, and the count
      return exactly.

## Layout and self-test

- [ ] At 1440×900 the layout is three columns (boards / threads / highlights)
      with no overlap or horizontal scrolling.
- [ ] At 390×844 the layout is one column with a bottom navigation bar that
      does not cover content (scroll to the page end to confirm).
- [ ] Open `http://127.0.0.1:8000/?selftest=1`: the report title says PASS and
      the JSON shows `"ok": true` with every check `"pass": true`.
- [ ] Browser console shows zero errors throughout.
