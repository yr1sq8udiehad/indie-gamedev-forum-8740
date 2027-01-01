# Indie Game Developer Community — Visual Coding Expert Task Package

A complete, self-contained B1 Visual Coding (community forum, expert) task:
**Q&A acceptance state machine + poll integrity + devlog milestone timeline +
multi-view notification sync**, in one repository with the brief, inputs,
a runnable reference implementation, a binary rubric, and an automated
verifier with negative controls.

## Run the reference forum

Zero dependencies, zero build step, zero network:

```sh
cd 03_reference
python3 -m http.server 8000
# open http://127.0.0.1:8000
```

Any static file server works. The app is native HTML/CSS/ES-module
JavaScript (`<script type="module" src="./src/app.js"></script>`); there is
no `package.json`, no CDN, no external font or image. The favicon is an
original inline SVG data URI in `03_reference/index.html`, so browsers do
not request `/favicon.ico`.

## Try the four state machines

1. **Q&A acceptance** — Open the coyote-time question (Q&A Help board).
   Acting as Jun Park (the OP), accept a different answer: the badge moves
   atomically, reputation shifts by exactly +15/−15, and the new author is
   notified. Switch the demo persona (header, "Acting as") to Theo Alvarez:
   accept controls become disabled "Accept (OP only)".
2. **Poll integrity** — Vote in the spring jam poll (right column or the
   Team & Polls thread), then change your vote: old option −1, new option
   +1, total unchanged, percentages (largest remainder) always sum to 100%.
3. **Devlog timeline** — Open the Devlog timeline and filter by milestone
   chips (prototype/alpha/beta/release); versions order semantically.
4. **Notification sync + moderation** — The unread badge in the header, the
   mobile bottom navigation (narrow the window to ≤640px), and the
   notification drawer always agree. Mark one/all read and watch all three.
   Report/hide a reply (even the accepted one), then Undo: visibility,
   acceptance, and counts return exactly.

## Self-test mode

Open `http://127.0.0.1:8000/?selftest=1` — all quantitative and
state-machine invariants run in-browser against a fresh store and render a
deterministic JSON PASS/FAIL report (`window.__SELFTEST_REPORT__` and
`<pre id="selftest-json">`).

## Verify headlessly

```sh
node verification/verify_forum.mjs                    # full suite
node verification/verify_forum.mjs --negative-controls # broken snapshots detected
node verification/verify_forum.mjs --baseline          # broken baseline rejected (exit 1)
python3 verification/test_state_machines.py            # independent recomputation
```

Or in a container with no network at run time:

```sh
docker build -t indie-gamedev-forum-8740 .
docker run --rm --network=none indie-gamedev-forum-8740
```

## Host-audit browser evidence

Real headless-Chromium captures of this reference app are kept with the
verification material:

- `verification/screenshots/desktop_1440x900.png` — 1440×900 desktop layout
- `verification/screenshots/mobile_390x844.png` — 390×844 mobile layout
  with bottom navigation
- `verification/selftest_chromium_report.json` — Chromium `?selftest=1`
  report (23/23 passed)
- `verification/blind_trial_summary.json` — isolated clean-room blind-trial
  summary: a solver given only `01_brief/` and `02_inputs/` reached 20/20,
  matching the derived reputations exactly

## Repository layout

| Path | Contents |
|---|---|
| `01_brief/` | Three-round client brief evolution + consolidated brief |
| `02_inputs/` | Desktop 1440×900 and mobile 390×844 reference mockups (SVG + PNG, original synthetic art), `design_tokens.json` (WCAG ≥ 4.5:1 pairs), `seed.json` (4 boards, 10 users, 24 threads, 72 replies, 3 polls, devlogs), `state_transitions.md/.json` |
| `03_reference/` | Zero-dependency reference app: `index.html`, `styles.css`, `data/seed.json`, 14 coupled ES modules in `src/` |
| `04_rubric/` | Binary pass/fail `rubric.yaml` (mirrored at repo root) |
| `verification/` | Node + Python verifiers, manual checklist, negative-control snapshots, real Chromium screenshots (`screenshots/desktop_1440x900.png`, `screenshots/mobile_390x844.png`), `selftest_chromium_report.json`, `blind_trial_summary.json` |
| `mapping.md` | Requirement → implementation → rubric check mapping |
| `uniqueness.md` | Five-point differentiation from other forum tasks |
| `provenance.md` | Itemised provenance and licence grant |
| `LICENSE` | MIT |
| `Dockerfile` | `node:22-alpine` + `python3` verification image |

## Architecture notes

Ballots are the single source of truth for polls; acceptance is a single
`acceptedReplyId` field replaced atomically; reputation and unread badges
are pure derivations, never stored. That is why the counts cannot drift:
there is no second copy to disagree with. See
`02_inputs/state_transitions.md` for the formal tables.
