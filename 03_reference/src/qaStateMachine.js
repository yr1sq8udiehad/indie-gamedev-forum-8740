// Q&A acceptance state machine: open -> answered -> accepted.
// Status is derived from acceptedReplyId plus visible replies, and acceptance
// is a single field replacement, so two accepted answers cannot coexist.
import { notifyAcceptance } from "./notificationSync.js";
import { reputationFor } from "./reputationEngine.js";
import { fail, findById, ok } from "./utils.js";

export function visibleReplies(state, threadId) {
  return state.replies
    .filter((reply) => reply.threadId === threadId && !reply.hidden)
    .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
}

export function questionStatus(state, thread) {
  if (thread.boardId !== 'qa') return null;
  if (thread.acceptedReplyId) {
    const accepted = findById(state.replies, thread.acceptedReplyId);
    if (accepted && !accepted.hidden && accepted.threadId === thread.id) return 'accepted';
  }
  return visibleReplies(state, thread.id).length > 0 ? 'answered' : 'open';
}

export function statusLabel(status) {
  if (status === 'accepted') return '✓ Accepted';
  if (status === 'answered') return 'Answered';
  if (status === 'open') return 'Open';
  return '';
}

export function acceptedReply(state, thread) {
  if (!thread.acceptedReplyId) return null;
  const reply = findById(state.replies, thread.acceptedReplyId);
  if (!reply || reply.hidden || reply.threadId !== thread.id) return null;
  return reply;
}

export function acceptedCount(state, thread) {
  return acceptedReply(state, thread) ? 1 : 0;
}

export function canAccept(state, threadId, actorId) {
  const thread = findById(state.threads, threadId);
  if (!thread) return { allowed: false, reason: 'thread_not_found' };
  if (thread.boardId !== 'qa') return { allowed: false, reason: 'not_a_question' };
  if (thread.hidden) return { allowed: false, reason: 'thread_hidden' };
  if (actorId !== thread.authorId) return { allowed: false, reason: 'not_op' };
  return { allowed: true, reason: 'op' };
}

export function acceptAnswer(state, { threadId, replyId, actorId, now }) {
  const thread = findById(state.threads, threadId);
  if (!thread) return fail('thread_not_found');
  const gate = canAccept(state, threadId, actorId);
  if (!gate.allowed) {
    // Rejection is total: no badge move, no reputation change, no notification.
    return fail(gate.reason, { status: questionStatus(state, thread) });
  }
  const reply = findById(state.replies, replyId);
  if (!reply) return fail('reply_not_found');
  if (reply.threadId !== thread.id) return fail('reply_not_in_thread');
  if (reply.hidden) return fail('reply_hidden');
  const previousReplyId = thread.acceptedReplyId;
  if (previousReplyId === replyId) {
    return ok({ changed: false, status: 'accepted', acceptedReplyId: replyId });
  }
  const previousAuthorId = previousReplyId
    ? findById(state.replies, previousReplyId)?.authorId
    : null;
  const reputationBefore = {
    previousAuthor: previousAuthorId ? reputationFor(state, previousAuthorId) : null,
    newAuthor: reputationFor(state, reply.authorId),
  };
  // Atomic transfer: one field changes; the old badge ceases to exist in the
  // same step that creates the new one.
  thread.acceptedReplyId = replyId;
  const actor = findById(state.users, actorId);
  const notification = notifyAcceptance(state, {
    thread,
    answerAuthorId: reply.authorId,
    actor,
    now,
  });
  return ok({
    changed: true,
    status: questionStatus(state, thread),
    previousReplyId,
    acceptedReplyId: replyId,
    notificationCreated: notification.created === true,
    reputation: {
      previousAuthorBefore: reputationBefore.previousAuthor,
      previousAuthorAfter: previousAuthorId ? reputationFor(state, previousAuthorId) : null,
      newAuthorBefore: reputationBefore.newAuthor,
      newAuthorAfter: reputationFor(state, reply.authorId),
    },
  });
}

export function clearAcceptanceIfHidden(state, replyId) {
  const thread = state.threads.find((t) => t.acceptedReplyId === replyId);
  if (!thread) return ok({ cleared: false });
  thread.acceptedReplyId = null;
  return ok({ cleared: true, threadId: thread.id, status: questionStatus(state, thread) });
}

export function validateAcceptance(state) {
  const problems = [];
  for (const thread of state.threads.filter((t) => t.boardId === 'qa')) {
    if (acceptedCount(state, thread) > 1) {
      problems.push(`thread ${thread.id} has more than one accepted answer`);
    }
    if (thread.acceptedReplyId && !acceptedReply(state, thread)) {
      problems.push(`thread ${thread.id} points at a missing, hidden, or foreign accepted reply`);
    }
  }
  return { ok: problems.length === 0, problems };
}
