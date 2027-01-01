# Round 1 — Showcase and devlog community (original client brief)

We are a small collective of indie game developers. Our Discord is great for chat
but terrible for anything we want to find again: build announcements scroll away,
devlogs have no structure, and good answers vanish. We want a small community
forum website we can host as static files.

## What we asked for first

- A **Showcase** board where members post playable builds with cover art, tags,
  view counts, and replies.
- A **Devlog** board where each project posts versioned updates. Every entry
  needs a semantic version (like `0.9.0`), a milestone tag (prototype, alpha,
  beta, release), and a progress indicator, shown as a timeline we can filter
  by milestone.
- Member cards with a display name, handle, role, and a short bio.
- A desktop layout that uses the width well (we pictured three columns: boards
  on the left, threads in the centre, community highlights on the right) and a
  mobile layout that collapses to one column.
- Original cover art only — generated shapes and gradients, no screenshots from
  real games, no stock photos, no external fonts or CDNs. The whole thing must
  run from a plain static file server with no build step.

## Priorities we stated explicitly

Correct counts and state over flashy animation. If a number on screen can be
wrong, that is worse than a plain transition. Keep it fast, keep it legible
(we care about contrast), and make the demo data feel like a real community:
a handful of boards, about ten members, a couple of dozen threads.
