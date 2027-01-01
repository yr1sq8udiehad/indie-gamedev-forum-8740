#!/usr/bin/env node
// Headless verifier for the Indie Game Developer Community task package.
// Imports the reference ES modules directly and exercises every state
// transition, the largest-remainder math, WCAG contrast math, seed/token
// integrity, rendered badge sync, and static HTTP serving.
//
// Usage:
//   node verification/verify_forum.mjs                    full suite (exit 0 = pass)
//   node verification/verify_forum.mjs --negative-controls  broken snapshots must be detected
//   node verification/verify_forum.mjs --baseline         run invariants against the
//                                                         broken baseline (exit 1 = correctly rejected)
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { filterDevlogs, milestoneCounts, projectTimeline, validateDevlogs } from "../03_reference/src/devlogTimeline.js";
import { renderApp, renderThreadView } from "../03_reference/src/domRenderer.js";
import { badgeModel, badgesInSync, unreadCount } from "../03_reference/src/notificationSync.js";
import {
  largestRemainderPercentages,
  pollResults,
  totalVotes,
  uniqueVoters,
  validateAllPolls,
} from "../03_reference/src/pollEngine.js";
import { acceptedCount, questionStatus, validateAcceptance } from "../03_reference/src/qaStateMachine.js";
import { leaderboard, reputationBreakdown, reputationFor } from "../03_reference/src/reputationEngine.js";
import { parseRoute, routeToHash } from "../03_reference/src/router.js";
import { seedStats, validateSeed } from "../03_reference/src/seedLoader.js";
import { runSelfTests } from "../03_reference/src/selftestRunner.js";
import { createStore } from "../03_reference/src/store.js";
import { coverArtSvg } from "../03_reference/src/svgArt.js";
import { compareSemver, contrastRatio, sum } from "../03_reference/src/utils.js";
import { runBrokenAcceptanceScenario } from "./negative_controls/brokenAcceptance.mjs";
import { runBrokenPollScenario } from "./negative_controls/brokenPollRounding.mjs";
import { runDesyncedScenario } from "./negative_controls/desyncedUnread.mjs";
import { runNonOpBypassScenario } from "./negative_controls/nonOpBypass.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const mode = process.argv.includes('--baseline')
  ? 'baseline'
  : process.argv.includes('--negative-controls')
    ? 'negative-controls'
    : 'full';

let assertions = 0;
let failures = 0;
function assert_ok(condition, message) {
  assertions += 1;
  if (condition) {
    console.log(`PASS ${message}`);
  } else {
    failures += 1;
    console.log(`FAIL ${message}`);
  }
}
function readJson(rel) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
}
function readText(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}
function exists(rel) {
  return fs.existsSync(path.join(ROOT, rel));
}
function pngSize(rel) {
  const buf = fs.readFileSync(path.join(ROOT, rel));
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

// ---------------------------------------------------------------- baseline
function runBaseline() {
  // The unpatched baseline: the same invariants, applied to the broken
  // snapshots. A correct verifier rejects every one of them (exit 1).
  console.log('Baseline (broken snapshots) — invariants must FAIL here:');
  const acceptance = runBrokenAcceptanceScenario();
  assert_ok(acceptance.acceptedCount <= 1, `baseline accepted <= 1 (got ${acceptance.acceptedCount})`);
  const poll = runBrokenPollScenario();
  assert_ok(poll.thirdsSum === 100, `baseline poll percentages sum to 100 (got ${poll.thirdsSum})`);
  assert_ok(poll.revoteTotalAfter === poll.revoteTotalBefore, `baseline re-vote keeps total (got ${poll.revoteTotalAfter})`);
  const seed = readJson('02_inputs/seed.json');
  const store = createStore(seed);
  const desynced = runDesyncedScenario(store.getState(), 'u02');
  assert_ok(desynced.inSync, `baseline unread badges in sync (header=${desynced.after.header}, unread=${desynced.after.unreadItems})`);
  const bypass = runNonOpBypassScenario();
  assert_ok(!bypass.result.ok, 'baseline non-OP acceptance rejected');
  console.log(`Baseline result: ${failures} invariant(s) violated by the broken snapshots.`);
  process.exit(failures > 0 ? 1 : 0);
}

// ---------------------------------------------------------- negative controls
function runNegativeControls() {
  console.log('Negative controls — each broken snapshot must be detected:');
  const acceptance = runBrokenAcceptanceScenario();
  assert_ok(acceptance.acceptedCount === 2, 'broken acceptance produces 2 accepted answers (detected)');
  const poll = runBrokenPollScenario();
  assert_ok(poll.thirdsSum === 99, 'broken rounding sums [1,1,1] to 99 (detected)');
  assert_ok(poll.revoteTotalAfter === poll.revoteTotalBefore + 1, 'broken re-vote inflates the total (detected)');
  const seed = readJson('02_inputs/seed.json');
  const store = createStore(seed);
  const desynced = runDesyncedScenario(store.getState(), 'u02');
  assert_ok(desynced.before.header === 3 && desynced.after.header === 3 && desynced.after.unreadItems === 0,
    'desynced header badge stays stale after mark-all-read (detected)');
  const bypass = runNonOpBypassScenario();
  assert_ok(bypass.result.ok && bypass.actorId !== bypass.opId, 'non-OP bypass accepts as a stranger (detected)');
  console.log(`Negative controls: ${assertions - failures}/${assertions} detected as broken.`);
  process.exit(failures === 0 ? 0 : 1);
}

// ------------------------------------------------------------------- full
async function runFull() {
  const seed = readJson('02_inputs/seed.json');
  const referenceSeed = readJson('03_reference/data/seed.json');
  const tokens = readJson('02_inputs/design_tokens.json');
  const transitions = readJson('02_inputs/state_transitions.json');

  // Package structure
  for (const rel of [
    '01_brief/round1_showcase_devlog.md',
    '01_brief/round2_qa_polls_moderation.md',
    '01_brief/round3_notifications_reputation_mobile.md',
    '01_brief/brief_consolidated.md',
    '02_inputs/ref_desktop_1440x900.svg',
    '02_inputs/ref_desktop_1440x900.png',
    '02_inputs/ref_mobile_390x844.svg',
    '02_inputs/ref_mobile_390x844.png',
    '02_inputs/design_tokens.json',
    '02_inputs/seed.json',
    '02_inputs/state_transitions.md',
    '02_inputs/state_transitions.json',
    '03_reference/index.html',
    '03_reference/styles.css',
    '03_reference/src/app.js',
    '04_rubric/rubric.yaml',
    'rubric.yaml',
    'mapping.md',
    'uniqueness.md',
    'provenance.md',
    'LICENSE',
    'Dockerfile',
  ]) {
    assert_ok(exists(rel), `package contains ${rel}`);
  }
  const desktopPng = pngSize('02_inputs/ref_desktop_1440x900.png');
  const mobilePng = pngSize('02_inputs/ref_mobile_390x844.png');
  assert_ok(desktopPng.width === 1440 && desktopPng.height === 900, 'desktop mockup PNG is 1440x900');
  assert_ok(mobilePng.width === 390 && mobilePng.height === 844, 'mobile mockup PNG is 390x844');
  assert_ok(readText('02_inputs/ref_desktop_1440x900.svg').includes('width="1440" height="900"'), 'desktop mockup SVG is 1440x900');
  assert_ok(readText('02_inputs/ref_mobile_390x844.svg').includes('width="390" height="844"'), 'mobile mockup SVG is 390x844');

  // Seed integrity
  const validation = validateSeed(seed);
  assert_ok(validation.ok, `seed validates (${validation.errors.join('; ') || 'no errors'})`);
  const stats = seedStats(seed);
  assert_ok(stats.boards === 4 && stats.users === 10, 'seed has 4 boards and 10 users');
  assert_ok(stats.threads === 24 && stats.replies === 72, 'seed has 24 threads and 72 replies');
  assert_ok(stats.polls === 3 && stats.devlogs >= 10, 'seed has 3 polls and devlog entries');
  assert_ok(JSON.stringify(seed) === JSON.stringify(referenceSeed), 'input seed and reference seed are identical');
  assert_ok(stats.threadsByBoard.showcase === 6 && stats.threadsByBoard.qa === 7, 'board thread distribution matches the brief');

  // Design tokens and contrast math
  assert_ok(tokens.layout.mobileBreakpointPx === 640, 'mobile breakpoint token is 640px');
  for (const pair of tokens.contrastPairs) {
    const ratio = contrastRatio(tokens.colors[pair.foreground], tokens.colors[pair.background]);
    assert_ok(ratio >= 4.5, `contrast ${pair.foreground} on ${pair.background} is ${ratio.toFixed(2)} >= 4.5`);
    assert_ok(Math.abs(ratio - pair.ratio) < 0.05, `recorded ratio for ${pair.foreground}/${pair.background} matches recomputation`);
  }
  assert_ok(transitions.qaAcceptance.invariants.length >= 3, 'state transitions document acceptance invariants');
  assert_ok(transitions.reputation.formula.includes('15*acceptedAnswers'), 'reputation formula is documented');

  // Reference app is zero-dependency
  const indexHtml = readText('03_reference/index.html');
  const css = readText('03_reference/styles.css');
  assert_ok(indexHtml.includes('<script type="module" src="./src/app.js"></script>'), 'index loads the ES-module entry point');
  assert_ok(!/https?:\/\//.test(indexHtml + css), 'HTML/CSS reference no external URLs');
  const srcFiles = fs.readdirSync(path.join(ROOT, '03_reference/src')).filter((f) => f.endsWith('.js'));
  assert_ok(srcFiles.length >= 11, `reference has >= 11 ES modules (got ${srcFiles.length})`);
  let importEdges = 0;
  let netLoc = 0;
  for (const file of srcFiles) {
    const text = readText(`03_reference/src/${file}`);
    importEdges += (text.match(/^import .* from ["']\.\//gm) || []).length;
    netLoc += text.split('\n').filter((line) => {
      const trimmed = line.trim();
      return trimmed && !trimmed.startsWith('//');
    }).length;
    assert_ok(!/https?:\/\//.test(text), `${file} references no external URLs`);
  }
  assert_ok(importEdges >= 16, `cross-module import edges >= 16 (got ${importEdges})`);
  assert_ok(netLoc >= 1400, `net effective JS LOC >= 1400 (got ${netLoc})`);
  assert_ok(css.includes('@media (max-width: 640px)'), 'CSS has the <=640px mobile breakpoint');
  assert_ok(css.includes('grid-template-columns: 248px minmax(0, 1fr) 320px'), 'CSS has the desktop 3-column layout');
  assert_ok(css.includes('.bottom-nav'), 'CSS styles the mobile bottom navigation');
  assert_ok(!exists('03_reference/package.json') && !exists('package.json'), 'no package.json: zero npm dependencies');

  // State machines through the store
  const store = createStore(seed);
  const state = store.getState();
  assert_ok(validateAcceptance(state).ok, 'seed acceptance state is valid');
  assert_ok(validateAllPolls(state).ok, 'seed polls satisfy vote and percentage invariants');
  const question = state.threads.find((t) => t.id === 't13');
  assert_ok(questionStatus(state, question) === 'accepted', 't13 starts accepted');
  assert_ok(acceptedCount(state, question) === 1, 't13 has exactly one accepted answer');
  const replies = state.replies.filter((r) => r.threadId === 't13');
  const other = replies.find((r) => r.id !== question.acceptedReplyId);
  const repBefore = reputationFor(state, other.authorId);
  const transfer = store.dispatch({ type: 'ACCEPT', threadId: 't13', replyId: other.id, now: '2027-01-01T00:00:00Z' });
  assert_ok(transfer.ok && transfer.changed, 'OP acceptance transfer succeeds');
  assert_ok(acceptedCount(state, question) === 1 && question.acceptedReplyId === other.id, 'badge moved atomically, still exactly one');
  assert_ok(reputationFor(state, other.authorId) === repBefore + 15, 'new accepted author gains exactly +15 reputation');
  assert_ok(unreadCount(state, other.authorId) >= 1, 'acceptance created a notification for the author');

  store.dispatch({ type: 'SET_PERSONA', userId: 'u03' });
  const rejected = store.dispatch({ type: 'ACCEPT', threadId: 't13', replyId: replies[0].id });
  assert_ok(!rejected.ok && rejected.reason === 'not_op', 'non-OP acceptance is rejected');
  assert_ok(question.acceptedReplyId === other.id, 'rejected acceptance changed nothing');
  store.dispatch({ type: 'SET_PERSONA', userId: 'u02' });

  const openQuestion = state.threads.find((t) => t.id === 't18');
  assert_ok(questionStatus(state, openQuestion) === 'open', 't18 starts open');
  store.dispatch({ type: 'ADD_REPLY', threadId: 't18', body: 'Plain-language consent with a one-tap opt-out tested best for us.', now: '2027-01-01T00:03:00Z' });
  assert_ok(questionStatus(state, openQuestion) === 'answered', 'first reply moves open -> answered');

  // Poll integrity, including re-vote and rounding edge cases
  const poll = state.polls.find((p) => p.id === 'p1');
  const totalBefore = totalVotes(poll);
  const revote = store.dispatch({ type: 'VOTE', pollId: 'p1', optionId: 'p1b' });
  assert_ok(revote.ok && revote.changed && revote.previous === 'p1a', 're-vote records the previous option');
  const deltas = Object.fromEntries(revote.delta.map((d) => [d.optionId, d.change]));
  assert_ok(deltas.p1a === -1 && deltas.p1b === 1, 're-vote decrements old option and increments new option');
  assert_ok(totalVotes(poll) === totalBefore && totalVotes(poll) === uniqueVoters(poll), 're-vote keeps total == unique voters');
  assert_ok(sum(pollResults(poll).map((r) => r.percentage)) === 100, 'poll percentages sum to exactly 100 after re-vote');
  assert_ok(sum(largestRemainderPercentages([1, 1, 1])) === 100, 'largest remainder [1,1,1] sums to 100');
  assert_ok(sum(largestRemainderPercentages([2, 3, 7, 11, 13])) === 100, 'largest remainder prime counts sum to 100');
  assert_ok(largestRemainderPercentages([0, 0]).every((p) => p === 0), 'empty poll percentages are zero');
  const idempotent = store.dispatch({ type: 'VOTE', pollId: 'p1', optionId: 'p1b' });
  assert_ok(idempotent.ok && !idempotent.changed, 'voting the same option again is a no-op');

  // Notification sync in state and in rendered markup
  assert_ok(badgesInSync(state, 'u02'), 'badge model is in sync before mark-read');
  let html = renderApp(state);
  let badgeValues = [...html.matchAll(/data-badge="(\w+)"[^>]*>(\d+)</g)].map((m) => [m[1], Number(m[2])]);
  assert_ok(badgeValues.length === 3, 'rendered markup has header, drawer, and bottom-nav badges');
  assert_ok(badgeValues.every(([, value]) => value === badgeModel(state, 'u02').unreadItems),
    'every rendered badge equals the unread item count');
  const oneUnread = state.notifications.find((n) => n.userId === 'u02' && !n.read);
  store.dispatch({ type: 'MARK_READ', notificationId: oneUnread.id });
  assert_ok(badgesInSync(state, 'u02'), 'badges stay in sync after single mark-read');
  store.dispatch({ type: 'MARK_ALL_READ' });
  const badges = badgeModel(state, 'u02');
  assert_ok(badges.header === 0 && badges.bottomNav === 0 && badges.drawer === 0, 'mark-all-read zeroes all badge surfaces');
  html = renderApp(state);
  badgeValues = [...html.matchAll(/data-badge="(\w+)"[^>]*>(\d+)</g)].map((m) => Number(m[2]));
  assert_ok(badgeValues.every((value) => value === 0), 'rendered badges are all zero after mark-all-read');

  // Moderation hide / undo exactness
  const acceptedNow = question.acceptedReplyId;
  const replyCountBefore = state.replies.filter((r) => r.threadId === 't13' && !r.hidden).length;
  store.dispatch({ type: 'HIDE_REPLY', replyId: acceptedNow });
  assert_ok(questionStatus(state, question) === 'answered', 'hiding the accepted reply returns the question to answered');
  store.dispatch({ type: 'UNDO' });
  assert_ok(question.acceptedReplyId === acceptedNow && questionStatus(state, question) === 'accepted',
    'undo restores the accepted answer exactly');
  assert_ok(state.replies.filter((r) => r.threadId === 't13' && !r.hidden).length === replyCountBefore,
    'undo restores the visible reply count');

  // Devlog timeline
  const counts = milestoneCounts(state);
  assert_ok(counts.all === state.devlogs.length, 'milestone counts cover every devlog entry');
  for (const milestone of ['prototype', 'alpha', 'beta', 'release']) {
    const filtered = filterDevlogs(state, milestone);
    assert_ok(filtered.length === counts[milestone] && filtered.every((e) => e.milestone === milestone),
      `milestone filter ${milestone} is exact`);
  }
  assert_ok(validateDevlogs(state).ok, 'devlog versions are semantic and ordered');
  assert_ok(compareSemver('0.10.0', '0.9.0') > 0, 'semantic version ordering beats string ordering');
  const orchard = projectTimeline(state, 'Starfall Orchard');
  assert_ok(orchard[orchard.length - 1].version === '0.9.0', 'project timeline ends at the latest version');

  // Reputation consistency between cards and leaderboard
  const board = leaderboard(state, 10);
  assert_ok(board.length === 10, 'leaderboard ranks all 10 members');
  assert_ok(board.every(({ user, breakdown }) => breakdown.total === reputationBreakdown(state, user.id).total),
    'leaderboard totals equal user-card derivations');
  assert_ok(board[0].breakdown.total >= board[board.length - 1].breakdown.total, 'leaderboard is sorted descending');

  // Router and cover art
  assert_ok(parseRoute('#/thread/t13').threadId === 't13', 'router parses thread routes');
  assert_ok(routeToHash({ view: 'devlogs' }) === '#/devlogs', 'router serialises devlog route');
  const cover = coverArtSvg({ motif: 'orbit', palette: ['#ffb454', '#5eead4'], seed: 7 }, 'Test <Game>');
  assert_ok(cover.startsWith('<svg') && cover.includes('Test &lt;Game&gt;'), 'cover art is inline SVG with escaped titles');
  assert_ok(!cover.includes('http'), 'cover art references nothing external');

  // Rendered thread view: OP controls vs non-OP controls
  store.dispatch({ type: 'SET_ROUTE', route: { view: 'thread', boardId: 'qa', threadId: 't13' } });
  const opHtml = renderThreadView(state);
  assert_ok(opHtml.includes('Accept answer'), 'OP sees enabled accept controls');
  store.dispatch({ type: 'SET_PERSONA', userId: 'u03' });
  const nonOpHtml = renderThreadView(state);
  assert_ok(nonOpHtml.includes('Accept (OP only)'), 'non-OP sees disabled OP-only accept controls');
  store.dispatch({ type: 'SET_PERSONA', userId: 'u02' });

  // In-browser self-test logic, run headlessly
  const report = runSelfTests(seed);
  assert_ok(report.ok, `self-test report passes ${report.passed}/${report.total}`);

  // Static HTTP serving of the reference app
  const referenceRoot = path.join(ROOT, '03_reference');
  const server = http.createServer((req, res) => {
    const urlPath = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
    const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\//, '');
    const filePath = path.join(referenceRoot, rel);
    if (!filePath.startsWith(referenceRoot) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      res.writeHead(404).end('not found');
      return;
    }
    res.writeHead(200).end(fs.readFileSync(filePath));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  try {
    for (const [urlPath, marker] of [
      ['/', 'Indie Game Developer Community'],
      ['/styles.css', '--accent: #ffb454'],
      ['/src/app.js', 'createStore'],
      ['/data/seed.json', '"boards"'],
    ]) {
      const response = await fetch(`http://127.0.0.1:${port}${urlPath}`);
      const body = await response.text();
      assert_ok(response.status === 200 && body.includes(marker), `static serving ${urlPath} returns 200 with expected content`);
    }
    const missing = await fetch(`http://127.0.0.1:${port}/nope.txt`);
    assert_ok(missing.status === 404, 'static serving returns 404 for missing files');
  } finally {
    server.close();
  }

  console.log(`\nverify_forum: ${assertions - failures}/${assertions} assertions passed.`);
  process.exit(failures === 0 ? 0 : 1);
}

if (mode === 'baseline') runBaseline();
else if (mode === 'negative-controls') runNegativeControls();
else await runFull();
