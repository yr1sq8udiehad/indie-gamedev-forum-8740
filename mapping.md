# Requirement → implementation → rubric mapping

Every acceptance criterion maps 1-to-1 to an implementation location and a
binary rubric check in `rubric.yaml` (mirrored in `04_rubric/rubric.yaml`).

## Package completeness (criterion 1: four parts in one directory)

| Requirement | Implementation | Rubric check |
|---|---|---|
| Original demand with multi-round evolution | `01_brief/round1_showcase_devlog.md`, `round2_qa_polls_moderation.md`, `round3_notifications_reputation_mobile.md`, `brief_consolidated.md` | `structure-four-parts` |
| Input materials: reference mockups | `02_inputs/ref_desktop_1440x900.svg/.png`, `ref_mobile_390x844.svg/.png` | `structure-four-parts`, `visual-mockups` |
| Input materials: design tokens with contrast | `02_inputs/design_tokens.json` | `visual-contrast` |
| Input materials: seed data (4/10/24/72/3) | `02_inputs/seed.json`, mirrored to `03_reference/data/seed.json` | `quant-seed-counts` |
| Input materials: state transition tables | `02_inputs/state_transitions.md`, `state_transitions.json` | `structure-four-parts` |
| Reference implementation, runnable clean | `03_reference/` (zero-dependency, `python3 -m http.server 8000`) | `quant-node-verifier`, `quant-python-verifier` |
| Binary rubric (visual/functional/quantitative) | `04_rubric/rubric.yaml` + root `rubric.yaml` | `structure-rubric` |
| Provenance and licence | `provenance.md`, `LICENSE` (MIT) | `structure-four-parts` |
| Non-duplication statement | `uniqueness.md` | `structure-four-parts` |

## Functional requirements (criterion 2: runs and matches the brief)

| Requirement | Implementation | Rubric check |
|---|---|---|
| Q&A `open -> answered -> accepted` | `src/qaStateMachine.js` (`questionStatus`), `src/store.js` (`ADD_REPLY`, `ACCEPT`) | `func-qa-states`, `quant-node-verifier` |
| OP-only acceptance; non-OP rejected | `canAccept` guard (`not_op`), persona switcher in `src/domRenderer.js`/`src/app.js` | `func-op-only` |
| At most one accepted answer; atomic transfer | single `thread.acceptedReplyId` replacement in `acceptAnswer` | `func-single-accepted` |
| Acceptance recalculates reputation + notifies | `src/reputationEngine.js`, `notifyAcceptance` in `src/notificationSync.js` | `quant-node-verifier` |
| Poll single-choice voting and re-voting (−1/+1) | `src/pollEngine.js` (`vote`, ballots as source of truth) | `func-poll-revote` |
| Percentages sum to exactly 100% (largest remainder) | `largestRemainderPercentages` in `src/pollEngine.js` | `quant-poll-percentages` |
| Devlog semantic versions + milestone filter + progress | `src/devlogTimeline.js`, timeline view in `src/domRenderer.js` | `func-devlog-timeline` |
| Notifications on reply/acceptance, never to self | `src/notificationSync.js` (`createNotification`) | `func-notification-sync` |
| Unread badge sync: header + bottom nav + drawer | `badgeModel` derivation, `data-badge` surfaces in renderer | `func-notification-sync`, `quant-node-verifier` |
| Report/hide with exact undo | `src/moderationService.js` snapshot stack | `func-report-undo` |
| Reputation formula consistent card vs leaderboard | `reputationBreakdown` shared derivation | `quant-reputation` |
| State preserved across view switches | store-owned state, hash router in `src/router.js` | `quant-node-verifier` |
| Built-in `?selftest=1` JSON report | `src/selftestRunner.js`, `window.__SELFTEST_REPORT__`; Chromium run archived at `verification/selftest_chromium_report.json` (23/23) | `func-selftest` |
| No `/favicon.ico` request (zero 404s) | Original inline SVG data-URI `<link rel="icon">` in `03_reference/index.html`, zero external URLs | `visual-cover-art` |

## Visual requirements (criterion 3, visual part)

| Requirement | Implementation | Rubric check |
|---|---|---|
| Desktop 3-column layout at 1440×900 | `.layout` grid `248px minmax(0,1fr) 320px` in `styles.css`; real Chromium capture `verification/screenshots/desktop_1440x900.png` | `visual-desktop-layout` |
| Mobile ≤640px single column + bottom navigation, no overlap | `@media (max-width: 640px)`, fixed `.bottom-nav`, body bottom padding; real Chromium capture `verification/screenshots/mobile_390x844.png` | `visual-mobile-layout` |
| Hierarchy, accepted badges, poll bars recognisable | `.pill-accepted`, `.reply-card.is-accepted`, `.poll-bar` | `visual-badges-bars` |
| Contrast ≥ 4.5:1, token tolerances | `design_tokens.json` pairs, CSS variables mirror tokens | `visual-contrast` |
| Original inline SVG cover art + gradients | `src/svgArt.js` motif generators | `visual-cover-art` |

## Quantitative requirements (criterion 3, quantitative part)

| Invariant | Where enforced | Rubric check |
|---|---|---|
| `accepted <= 1` per thread | `validateAcceptance`, single-field acceptance | `quant-node-verifier`, `quant-baseline-rejected` |
| `sum(votes) == unique voters` | ballots-derived counts in `pollEngine.js` | `quant-poll-percentages` |
| `sum(pct) == 100%` when votes > 0 | largest remainder rounding | `quant-poll-percentages` |
| `unread_badge == unread_items` in all views | `badgeModel` single derivation | `func-notification-sync` |
| `reputation == formula` everywhere | `reputationBreakdown` derivation | `quant-reputation` |
| Negative controls detected; baseline rejected | `verification/negative_controls/` | `quant-negative-controls`, `quant-baseline-rejected` |
| Code substance: ≥11 modules, ≥1400 net LOC, ≥16 import edges | `03_reference/src/` (14 modules) | `quant-node-verifier` |
| Brief/inputs independently solvable (clean-room) | `verification/blind_trial_summary.json`: solver given only `01_brief/` + `02_inputs/` reached 20/20 with exact derived reputations, 0 console errors / JS exceptions | `quant-node-verifier`, `func-selftest` |

## Provenance, licence, uniqueness (criteria 4–5)

| Requirement | Implementation | Rubric check |
|---|---|---|
| Itemised source/licence, training + derivative grant | `provenance.md`, `LICENSE` | `structure-four-parts` |
| Five-point differentiation, no reuse from other orders | `uniqueness.md` | `structure-four-parts` |
