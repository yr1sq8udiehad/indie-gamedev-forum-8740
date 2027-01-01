// Poll integrity: ballots are the single source of truth. Option counts are
// derived from ballots, so a re-vote is one atomic ballot replacement and the
// total can never drift. Percentages use the largest remainder method.
import { fail, findById, ok, sum } from "./utils.js";

export function pollCounts(poll) {
  const counts = {};
  for (const option of poll.options) counts[option.id] = 0;
  for (const optionId of Object.values(poll.ballots || {})) {
    if (optionId in counts) counts[optionId] += 1;
  }
  return counts;
}

export function uniqueVoters(poll) {
  return Object.keys(poll.ballots || {}).length;
}

export function totalVotes(poll) {
  return sum(Object.values(pollCounts(poll)));
}

export function userBallot(poll, userId) {
  return (poll.ballots || {})[userId] || null;
}

// Hamilton / largest remainder rounding: floor every exact share, then hand
// the remaining points to the largest fractional remainders. Ties break by
// larger vote count, then by option order, so results are deterministic.
export function largestRemainderPercentages(counts) {
  const total = sum(counts);
  if (total <= 0) return counts.map(() => 0);
  const exact = counts.map((count) => (count / total) * 100);
  const floors = exact.map((value) => Math.floor(value));
  let remaining = 100 - sum(floors);
  const order = counts
    .map((count, index) => ({ index, count, remainder: exact[index] - floors[index] }))
    .sort((a, b) => {
      if (b.remainder !== a.remainder) return b.remainder - a.remainder;
      if (b.count !== a.count) return b.count - a.count;
      return a.index - b.index;
    });
  const result = [...floors];
  for (const entry of order) {
    if (remaining <= 0) break;
    result[entry.index] += 1;
    remaining -= 1;
  }
  return result;
}

export function pollResults(poll) {
  const counts = pollCounts(poll);
  const orderedCounts = poll.options.map((option) => counts[option.id]);
  const percentages = largestRemainderPercentages(orderedCounts);
  return poll.options.map((option, index) => ({
    optionId: option.id,
    label: option.label,
    count: orderedCounts[index],
    percentage: percentages[index],
  }));
}

export function vote(state, pollId, userId, optionId) {
  const poll = findById(state.polls, pollId);
  if (!poll) return fail('poll_not_found');
  if (!state.users.some((u) => u.id === userId)) return fail('unknown_voter');
  if (!poll.options.some((o) => o.id === optionId)) return fail('unknown_option');
  const previous = userBallot(poll, userId);
  if (previous === optionId) {
    return ok({ changed: false, previous, current: optionId, results: pollResults(poll) });
  }
  const before = pollCounts(poll);
  poll.ballots[userId] = optionId;
  const after = pollCounts(poll);
  return ok({
    changed: true,
    previous,
    current: optionId,
    delta: poll.options.map((option) => ({
      optionId: option.id,
      before: before[option.id],
      after: after[option.id],
      change: after[option.id] - before[option.id],
    })),
    totalBefore: sum(Object.values(before)),
    totalAfter: sum(Object.values(after)),
    results: pollResults(poll),
  });
}

export function validatePoll(poll) {
  const problems = [];
  const counts = pollCounts(poll);
  if (sum(Object.values(counts)) !== uniqueVoters(poll)) {
    problems.push('sum of option counts differs from unique voter count');
  }
  const percentages = pollResults(poll).map((r) => r.percentage);
  if (totalVotes(poll) > 0 && sum(percentages) !== 100) {
    problems.push(`percentages sum to ${sum(percentages)}, not 100`);
  }
  if (totalVotes(poll) === 0 && percentages.some((p) => p !== 0)) {
    problems.push('empty poll must show 0% everywhere');
  }
  return { ok: problems.length === 0, problems };
}

export function validateAllPolls(state) {
  const perPoll = state.polls.map((poll) => ({ pollId: poll.id, ...validatePoll(poll) }));
  return { ok: perPoll.every((entry) => entry.ok), perPoll };
}
