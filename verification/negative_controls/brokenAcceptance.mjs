// NEGATIVE CONTROL — deliberately broken acceptance snapshot.
// Bug: accepting a second answer sets its flag without clearing the first,
// so two replies carry the accepted badge at once. The verifier must reject
// this. Do not use as implementation guidance; see qaStateMachine.js.
import { findById } from "../../03_reference/src/utils.js";

export function createBrokenThread(replies) {
  return {
    id: 'broken-thread',
    authorId: 'u02',
    replies: replies.map((reply) => ({ ...reply, acceptedFlag: false })),
  };
}

export function brokenAccept(thread, replyId) {
  const reply = findById(thread.replies, replyId);
  if (!reply) return { ok: false, reason: 'reply_not_found' };
  // The bug: previous acceptedFlag values are never cleared.
  reply.acceptedFlag = true;
  return { ok: true, acceptedReplyId: replyId };
}

export function brokenAcceptedCount(thread) {
  return thread.replies.filter((reply) => reply.acceptedFlag).length;
}

export function runBrokenAcceptanceScenario() {
  const thread = createBrokenThread([
    { id: 'r1', authorId: 'u08' },
    { id: 'r2', authorId: 'u03' },
    { id: 'r3', authorId: 'u05' },
  ]);
  brokenAccept(thread, 'r1');
  brokenAccept(thread, 'r2');
  return {
    acceptedCount: brokenAcceptedCount(thread),
    acceptedIds: thread.replies.filter((r) => r.acceptedFlag).map((r) => r.id),
  };
}
