// NEGATIVE CONTROL — deliberately broken poll rounding snapshot.
// Bug: each percentage is rounded independently with Math.round, so shares
// can sum to 99 or 101 instead of exactly 100. The verifier must reject
// this. Correct implementation: largestRemainderPercentages in pollEngine.js.
import { sum } from "../../03_reference/src/utils.js";

export function brokenPercentages(counts) {
  const total = sum(counts);
  if (total <= 0) return counts.map(() => 0);
  return counts.map((count) => Math.round((count / total) * 100));
}

export function brokenRevote(counts, fromIndex, toIndex) {
  // Second bug in this snapshot: a re-vote increments the new option but
  // forgets to decrement the old one, inflating the total.
  const next = [...counts];
  next[toIndex] += 1;
  return next;
}

export function runBrokenPollScenario() {
  const thirds = brokenPercentages([1, 1, 1]);
  const revoted = brokenRevote([4, 3, 1, 1], 0, 1);
  return {
    thirds,
    thirdsSum: sum(thirds),
    revoteTotalBefore: 9,
    revoteTotalAfter: sum(revoted),
  };
}
