// In-browser diagnostic mode (?selftest=1). Runs every quantitative and
// state-machine invariant against a fresh store built from the seed, so the
// live UI state is never disturbed. Report is deterministic JSON.
import { filterDevlogs, milestoneCounts, validateDevlogs } from "./devlogTimeline.js";
import { badgeModel, badgesInSync, unreadCount } from "./notificationSync.js";
import { largestRemainderPercentages, pollResults, totalVotes, uniqueVoters, validateAllPolls } from "./pollEngine.js";
import { acceptedCount, questionStatus, validateAcceptance } from "./qaStateMachine.js";
import { leaderboard, reputationBreakdown, reputationFor } from "./reputationEngine.js";
import { seedStats, validateSeed } from "./seedLoader.js";
import { createStore } from "./store.js";
import { contrastRatio, sum } from "./utils.js";

export const SELFTEST_CONTRAST_PAIRS = [
  ['#f5f1e6', '#0f1420'],
  ['#c6cddd', '#182032'],
  ['#ffb454', '#182032'],
  ['#5eead4', '#182032'],
  ['#221503', '#ffb454'],
];

function check(id, name, pass, detail) {
  return { id, name, pass: Boolean(pass), detail: String(detail) };
}

export function runSelfTests(seed) {
  const checks = [];
  const validation = validateSeed(seed);
  checks.push(check('seed-valid', 'seed validates', validation.ok, validation.errors.join('; ') || 'no errors'));
  const stats = seedStats(seed);
  checks.push(check(
    'seed-counts',
    'seed counts are 4 boards / 10 users / 24 threads / 72 replies / 3 polls',
    stats.boards === 4 && stats.users === 10 && stats.threads === 24 && stats.replies === 72 && stats.polls === 3,
    JSON.stringify(stats),
  ));

  const store = createStore(seed);
  const state = store.getState();
  checks.push(check('acceptance-valid', 'at most one accepted answer per question', validateAcceptance(state).ok, validateAcceptance(state).problems.join('; ') || 'all questions valid'));
  checks.push(check('polls-valid', 'every poll: sum(votes)==voters and sum(pct)==100', validateAllPolls(state).ok, JSON.stringify(validateAllPolls(state).perPoll.map((p) => p.pollId))));
  const tricky = largestRemainderPercentages([1, 1, 1]);
  checks.push(check('largest-remainder-thirds', 'largest remainder: [1,1,1] sums to 100', sum(tricky) === 100, tricky.join('+')));
  const empty = largestRemainderPercentages([0, 0, 0]);
  checks.push(check('largest-remainder-empty', 'empty poll percentages are all zero', empty.every((p) => p === 0), empty.join(',')));
  for (const poll of state.polls) {
    const percentages = pollResults(poll).map((r) => r.percentage);
    checks.push(check(
      `poll-${poll.id}-sums`,
      `poll ${poll.id} votes and percentages reconcile`,
      totalVotes(poll) === uniqueVoters(poll) && sum(percentages) === 100,
      `${totalVotes(poll)} votes, ${uniqueVoters(poll)} voters, pct ${percentages.join('+')}`,
    ));
  }

  // Q&A acceptance: OP transfer, then non-OP rejection.
  const question = state.threads.find((t) => t.id === 't13');
  const replies = state.replies.filter((r) => r.threadId === 't13' && !r.hidden);
  const firstAccepted = question.acceptedReplyId;
  const other = replies.find((r) => r.id !== firstAccepted);
  const beforeRep = reputationFor(state, other.authorId);
  const transfer = store.dispatch({ type: 'ACCEPT', threadId: 't13', replyId: other.id, now: '2027-01-01T00:00:00Z' });
  checks.push(check('accept-transfer', 'OP can move the accepted badge atomically', transfer.ok && question.acceptedReplyId === other.id && acceptedCount(state, question) === 1, `accepted=${question.acceptedReplyId}`));
  checks.push(check('accept-reputation', 'acceptance moves reputation by the formula amount (+15)', reputationFor(state, other.authorId) === beforeRep + 15, `${beforeRep} -> ${reputationFor(state, other.authorId)}`));
  const unreadAfterAccept = unreadCount(state, other.authorId);
  checks.push(check('accept-notification', 'acceptance notifies the answer author', unreadAfterAccept >= 1, `unread=${unreadAfterAccept}`));
  store.dispatch({ type: 'SET_PERSONA', userId: 'u03' });
  const rejected = store.dispatch({ type: 'ACCEPT', threadId: 't13', replyId: firstAccepted, now: '2027-01-01T00:01:00Z' });
  checks.push(check('non-op-rejected', 'non-OP acceptance is rejected with no state change', !rejected.ok && rejected.reason === 'not_op' && question.acceptedReplyId === other.id, `reason=${rejected.reason}`));
  store.dispatch({ type: 'SET_PERSONA', userId: 'u02' });

  // Open -> answered via first reply.
  const openQuestion = state.threads.find((t) => t.id === 't18');
  const statusBefore = questionStatus(state, openQuestion);
  const added = store.dispatch({ type: 'ADD_REPLY', threadId: 't18', body: 'We show exactly what is collected, in plain words, with a one-tap opt-out.', now: '2027-01-01T00:02:00Z' });
  checks.push(check('open-to-answered', 'first visible reply moves open -> answered', statusBefore === 'open' && added.ok && questionStatus(state, openQuestion) === 'answered', `${statusBefore} -> ${questionStatus(state, openQuestion)}`));

  // Poll re-vote integrity.
  const poll = state.polls.find((p) => p.id === 'p1');
  const totalBefore = totalVotes(poll);
  const revote = store.dispatch({ type: 'VOTE', pollId: 'p1', optionId: 'p1b' });
  const percentagesAfter = pollResults(poll).map((r) => r.percentage);
  checks.push(check('revote-integrity', 're-vote: old -1, new +1, total unchanged, pct sums to 100',
    revote.ok && revote.totalBefore === revote.totalAfter && totalVotes(poll) === totalBefore && sum(percentagesAfter) === 100,
    `total ${totalBefore} -> ${totalVotes(poll)}, pct ${percentagesAfter.join('+')}`));

  // Notification sync across all three badge surfaces.
  const badgesBefore = badgeModel(state, 'u02');
  checks.push(check('badge-sync-before', 'header/bottom-nav/drawer badges agree before mark-read', badgesInSync(state, 'u02') && badgesBefore.header === badgesBefore.unreadItems, JSON.stringify(badgesBefore)));
  store.dispatch({ type: 'MARK_ALL_READ' });
  const badgesAfter = badgeModel(state, 'u02');
  checks.push(check('badge-sync-after', 'mark-all-read zeroes every badge surface', badgesAfter.header === 0 && badgesAfter.bottomNav === 0 && badgesAfter.drawer === 0 && badgesAfter.unreadItems === 0, JSON.stringify(badgesAfter)));

  // Moderation hide + exact undo, including accepted-answer restoration.
  const acceptedNow = question.acceptedReplyId;
  const hide = store.dispatch({ type: 'HIDE_REPLY', replyId: acceptedNow });
  const statusHidden = questionStatus(state, question);
  const undo = store.dispatch({ type: 'UNDO' });
  checks.push(check('hide-undo-accepted', 'hiding accepted reply clears acceptance; undo restores it exactly',
    hide.ok && statusHidden === 'answered' && undo.ok && question.acceptedReplyId === acceptedNow && questionStatus(state, question) === 'accepted',
    `hidden status=${statusHidden}, restored=${question.acceptedReplyId}`));

  // Devlog timeline filtering and ordering.
  const counts = milestoneCounts(state);
  const beta = filterDevlogs(state, 'beta');
  checks.push(check('devlog-filter', 'milestone filter returns only that milestone', beta.length === counts.beta && beta.every((e) => e.milestone === 'beta'), `beta=${beta.length}/${counts.all}`));
  checks.push(check('devlog-valid', 'devlog versions are semantic and ordered per project', validateDevlogs(state).ok, validateDevlogs(state).problems.join('; ') || 'ordered'));

  // Reputation: card derivation equals leaderboard derivation for everyone.
  const board = leaderboard(state, 10);
  const consistent = board.every(({ user, breakdown }) => breakdown.total === reputationBreakdown(state, user.id).total);
  checks.push(check('reputation-consistent', 'leaderboard reputation equals user-card reputation', consistent, board.map((e) => `${e.user.handle}:${e.breakdown.total}`).join(' ')));

  // View switching preserves state.
  const ballotBefore = poll.ballots.u02;
  store.dispatch({ type: 'SET_ROUTE', route: { view: 'devlogs', boardId: null, threadId: null } });
  store.dispatch({ type: 'SET_MILESTONE', milestone: 'beta' });
  store.dispatch({ type: 'SET_ROUTE', route: { view: 'board', boardId: 'team', threadId: null } });
  checks.push(check('view-switch-preserves', 'view switches preserve votes, acceptance, and filters',
    poll.ballots.u02 === ballotBefore && question.acceptedReplyId === acceptedNow && state.ui.milestone === 'beta',
    `ballot=${poll.ballots.u02}, accepted=${question.acceptedReplyId}, milestone=${state.ui.milestone}`));

  // Contrast tokens.
  const ratios = SELFTEST_CONTRAST_PAIRS.map(([fg, bg]) => contrastRatio(fg, bg));
  checks.push(check('contrast', 'design-token text pairs meet WCAG >= 4.5:1', ratios.every((r) => r >= 4.5), ratios.map((r) => r.toFixed(2)).join(', ')));

  const passed = checks.filter((c) => c.pass).length;
  return {
    ok: passed === checks.length,
    total: checks.length,
    passed,
    failed: checks.length - passed,
    checks,
  };
}

export function renderSelftestReport(report) {
  const json = JSON.stringify(report, null, 2);
  return `<section class="selftest-panel" aria-label="Self-test report">
    <h1>Self-test ${report.ok ? 'PASS' : 'FAIL'} — ${report.passed}/${report.total} checks</h1>
    <p>Deterministic invariant report. The same object is exposed as <code>window.__SELFTEST_REPORT__</code>.</p>
    <pre id="selftest-json">${json.replaceAll('&', '&amp;').replaceAll('<', '&lt;')}</pre>
  </section>`;
}
