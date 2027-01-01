# Consolidated brief — Indie Game Developer Community forum

One static, zero-dependency website (`python3 -m http.server 8000` in
`03_reference/`, no build step, no npm, no CDN, no external images or fonts)
implementing a four-board indie game developer community:

| Board | Core behaviour |
|---|---|
| Showcase | Build posts with original generated cover art, tags, views, replies |
| Devlog | Versioned entries (semantic version + milestone + progress) on a filterable timeline |
| Q&A Help | `open -> answered -> accepted`; OP-only acceptance; at most one accepted answer |
| Team & Polls | Single-choice polls; re-voting moves one vote; percentages sum to exactly 100% |

Cross-cutting requirements, in priority order:

1. **State/count correctness over animation.** Four coupled state machines
   (acceptance, poll ballots, notification lifecycle, report/hide/undo) plus a
   derived reputation formula, specified in `02_inputs/state_transitions.md`.
2. **Multi-view sync.** Header badge, mobile bottom-nav badge, and notification
   drawer always show the same unread count; user cards and leaderboard always
   show the same reputation.
3. **Responsive layout.** Desktop three columns at 1440x900; single column with
   bottom navigation at <= 640px (reference 390x844), no overlap.
4. **Accessibility.** WCAG contrast >= 4.5:1 for all text pairs in
   `02_inputs/design_tokens.json`; visible focus; labelled controls.
5. **Original synthetic content only.** 4 boards, 10 fictional members,
   24 threads, 72 replies, 3 polls, devlog entries with versions/milestones —
   all in `02_inputs/seed.json`, mirrored to `03_reference/data/seed.json`.
6. **Verifiability.** `?selftest=1` runs the invariants in-browser and exposes a
   deterministic JSON pass/fail report; `verification/` re-checks the same
   rules headlessly, including negative controls that must fail.

Out of scope: real accounts, a backend, real-time sync, deployment. A demo
persona switcher stands in for sign-in so OP-only rules can be exercised.
