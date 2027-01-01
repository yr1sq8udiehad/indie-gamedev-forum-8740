# Uniqueness — why this task does not duplicate other forum tasks

Fingerprint: **indie game developer community + Q&A acceptance state machine
+ poll ballot integrity + devlog milestone timeline + multi-view
notification sync**. Five concrete differentiators:

1. **Acceptance is an authorisation problem, not a like button.** The core
   interaction is OP-only answer acceptance with atomic badge transfer,
   proven by switching demo personas. Tasks centred on feeds, hot-ranking,
   nested comment trees, or draft autosave do not exercise a guarded
   `open -> answered -> accepted` transition with total rejection for
   non-OP actors.
2. **Poll correctness is arithmetic, not rendering.** Ballots are the source
   of truth, re-voting is a −1/+1 atomic move, and percentages use the
   largest remainder (Hamilton) method so they sum to exactly 100%. The
   verifier includes a broken-rounding negative control that sums to 99 —
   a failure mode generic poll widgets never test.
3. **Devlogs are versioned artefacts.** Entries carry semantic versions,
   milestone tags (prototype/alpha/beta/release), and progress, ordered
   semantically per project and filtered by milestone chips. This is a
   release-engineering timeline, not a blog list or activity feed.
4. **The same derived numbers appear in three views at once.** Unread
   badges (header, mobile bottom navigation, drawer) and reputation
   (persona card, reply cards, leaderboard) are single derivations checked
   for cross-view equality after every transition, including mark-read,
   mark-all-read, persona switches, and acceptance transfers.
5. **Moderation undo must restore derived state exactly.** Hiding the
   accepted answer clears acceptance and moves reputation; undo restores
   visibility, acceptance, and counts byte-for-byte at the state level.
   Combined with the in-browser `?selftest=1` invariant report and
   headless negative controls, the grading surface is state-machine
   correctness rather than visual similarity alone.

All seed content (members, threads, replies, polls, devlogs), mockups,
cover art, and code were created for this order and are not reused from any
other order. No real game screenshots, third-party images, fonts, or data
appear anywhere in the package.
