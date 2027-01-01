// NEGATIVE CONTROL — deliberately broken authorisation snapshot.
// Bug: acceptance checks only that the reply exists, never that the actor
// is the question author, so any persona can accept any answer. The
// verifier must reject this. Correct implementation: canAccept in
// qaStateMachine.js, which requires actorId === thread.authorId.
import { findById } from "../../03_reference/src/utils.js";

export function brokenCanAccept(thread, replyId, actorId) {
  void actorId;
  return Boolean(findById(thread.replies, replyId));
}

export function brokenAcceptAsAnyone(thread, replyId, actorId) {
  if (!brokenCanAccept(thread, replyId, actorId)) {
    return { ok: false, reason: 'reply_not_found' };
  }
  thread.acceptedReplyId = replyId;
  return { ok: true, acceptedBy: actorId, acceptedReplyId: replyId };
}

export function runNonOpBypassScenario() {
  const thread = {
    id: 't13',
    authorId: 'u02',
    acceptedReplyId: 'r1',
    replies: [
      { id: 'r1', authorId: 'u08' },
      { id: 'r2', authorId: 'u03' },
    ],
  };
  const result = brokenAcceptAsAnyone(thread, 'r2', 'u03');
  return {
    result,
    opId: thread.authorId,
    actorId: 'u03',
    acceptedReplyId: thread.acceptedReplyId,
  };
}
