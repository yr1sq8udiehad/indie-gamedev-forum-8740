// Report / hide / undo. Hiding records an exact snapshot first; undo replays
// it, restoring visibility, acceptance, and therefore every derived count.
import { clearAcceptanceIfHidden } from "./qaStateMachine.js";
import { fail, findById, ok } from "./utils.js";

export function visibleThreads(state, boardId = null) {
  return state.threads.filter(
    (thread) => !thread.hidden && (boardId === null || thread.boardId === boardId),
  );
}

export function threadReplyCount(state, threadId) {
  return state.replies.filter((r) => r.threadId === threadId && !r.hidden).length;
}

function moderationStack(state) {
  if (!Array.isArray(state.moderationStack)) state.moderationStack = [];
  return state.moderationStack;
}

export function hideReply(state, replyId, actorId) {
  const reply = findById(state.replies, replyId);
  if (!reply) return fail('reply_not_found');
  if (reply.hidden) return ok({ changed: false, kind: 'reply', id: replyId });
  const thread = findById(state.threads, reply.threadId);
  const wasAccepted = thread?.acceptedReplyId === replyId;
  moderationStack(state).push({
    kind: 'reply',
    id: replyId,
    threadId: reply.threadId,
    wasAccepted,
    actorId,
    replyCountBefore: threadReplyCount(state, reply.threadId),
  });
  reply.hidden = true;
  let acceptanceCleared = false;
  if (wasAccepted) {
    acceptanceCleared = clearAcceptanceIfHidden(state, replyId).cleared;
  }
  return ok({
    changed: true,
    kind: 'reply',
    id: replyId,
    wasAccepted,
    acceptanceCleared,
    replyCountAfter: threadReplyCount(state, reply.threadId),
  });
}

export function hideThread(state, threadId, actorId) {
  const thread = findById(state.threads, threadId);
  if (!thread) return fail('thread_not_found');
  if (thread.hidden) return ok({ changed: false, kind: 'thread', id: threadId });
  moderationStack(state).push({
    kind: 'thread',
    id: threadId,
    boardId: thread.boardId,
    acceptedReplyId: thread.acceptedReplyId,
    actorId,
    visibleInBoardBefore: visibleThreads(state, thread.boardId).length,
  });
  thread.hidden = true;
  return ok({
    changed: true,
    kind: 'thread',
    id: threadId,
    visibleInBoardAfter: visibleThreads(state, thread.boardId).length,
  });
}

export function undoModeration(state) {
  const snapshot = moderationStack(state).pop();
  if (!snapshot) return fail('nothing_to_undo');
  if (snapshot.kind === 'reply') {
    const reply = findById(state.replies, snapshot.id);
    if (!reply) return fail('reply_not_found');
    reply.hidden = false;
    if (snapshot.wasAccepted) {
      const thread = findById(state.threads, snapshot.threadId);
      if (thread) thread.acceptedReplyId = snapshot.id;
    }
    return ok({
      restored: 'reply',
      id: snapshot.id,
      acceptanceRestored: snapshot.wasAccepted,
      replyCountAfter: threadReplyCount(state, snapshot.threadId),
      replyCountBefore: snapshot.replyCountBefore,
    });
  }
  const thread = findById(state.threads, snapshot.id);
  if (!thread) return fail('thread_not_found');
  thread.hidden = false;
  thread.acceptedReplyId = snapshot.acceptedReplyId;
  return ok({
    restored: 'thread',
    id: snapshot.id,
    visibleInBoardAfter: visibleThreads(state, snapshot.boardId).length,
    visibleInBoardBefore: snapshot.visibleInBoardBefore,
  });
}

export function pendingUndo(state) {
  const stack = moderationStack(state);
  return stack.length > 0 ? stack[stack.length - 1] : null;
}
