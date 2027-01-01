// Reputation is a pure derivation from current state. It is never stored,
// so user cards and the leaderboard can never disagree.
import { sum } from "./utils.js";

export const REPUTATION_WEIGHTS = {
  base: 25,
  perVisibleThread: 5,
  perVisibleReply: 2,
  perAcceptedAnswer: 15,
  perLike: 1,
};

export function effectiveLikes(reply) {
  return (Number(reply.likes) || 0) + (Array.isArray(reply.likedBy) ? reply.likedBy.length : 0);
}

export function visibleThreadsBy(state, userId) {
  return state.threads.filter((t) => t.authorId === userId && !t.hidden);
}

export function visibleRepliesBy(state, userId) {
  const hiddenThreads = new Set(state.threads.filter((t) => t.hidden).map((t) => t.id));
  return state.replies.filter(
    (r) => r.authorId === userId && !r.hidden && !hiddenThreads.has(r.threadId),
  );
}

export function acceptedAnswersBy(state, userId) {
  const acceptedIds = new Set(
    state.threads.filter((t) => !t.hidden && t.acceptedReplyId).map((t) => t.acceptedReplyId),
  );
  return state.replies.filter((r) => r.authorId === userId && !r.hidden && acceptedIds.has(r.id));
}

export function reputationBreakdown(state, userId) {
  const threads = visibleThreadsBy(state, userId);
  const replies = visibleRepliesBy(state, userId);
  const accepted = acceptedAnswersBy(state, userId);
  const likes = sum(replies.map(effectiveLikes));
  const parts = {
    base: REPUTATION_WEIGHTS.base,
    threads: threads.length * REPUTATION_WEIGHTS.perVisibleThread,
    replies: replies.length * REPUTATION_WEIGHTS.perVisibleReply,
    accepted: accepted.length * REPUTATION_WEIGHTS.perAcceptedAnswer,
    likes: likes * REPUTATION_WEIGHTS.perLike,
  };
  return {
    userId,
    threadCount: threads.length,
    replyCount: replies.length,
    acceptedCount: accepted.length,
    likeCount: likes,
    parts,
    total: sum(Object.values(parts)),
  };
}

export function reputationFor(state, userId) {
  return reputationBreakdown(state, userId).total;
}

export function leaderboard(state, limit = 10) {
  return state.users
    .map((user) => ({ user, breakdown: reputationBreakdown(state, user.id) }))
    .sort((a, b) => {
      if (b.breakdown.total !== a.breakdown.total) return b.breakdown.total - a.breakdown.total;
      if (b.breakdown.acceptedCount !== a.breakdown.acceptedCount) {
        return b.breakdown.acceptedCount - a.breakdown.acceptedCount;
      }
      return a.user.displayName.localeCompare(b.user.displayName);
    })
    .slice(0, limit)
    .map((entry, index) => ({ rank: index + 1, ...entry }));
}

export function reputationFormulaText() {
  const w = REPUTATION_WEIGHTS;
  return `${w.base} + ${w.perVisibleThread}×threads + ${w.perVisibleReply}×replies + ${w.perAcceptedAnswer}×accepted + ${w.perLike}×likes`;
}
