// Notification lifecycle. Every unread badge in every view derives from this
// one list for the current persona, so the views cannot drift apart.
import { fail, findById, ok, sortDescendingByDate } from "./utils.js";

export function notificationsFor(state, userId) {
  return sortDescendingByDate(state.notifications.filter((n) => n.userId === userId));
}

export function unreadCount(state, userId) {
  return state.notifications.filter((n) => n.userId === userId && !n.read).length;
}

// The three badge surfaces share one derivation. Returning them as a model
// makes the sync invariant directly assertable in tests and self-test mode.
export function badgeModel(state, userId) {
  const unread = unreadCount(state, userId);
  return {
    header: unread,
    bottomNav: unread,
    drawer: unread,
    unreadItems: notificationsFor(state, userId).filter((n) => !n.read).length,
  };
}

export function badgesInSync(state, userId) {
  const model = badgeModel(state, userId);
  return (
    model.header === model.bottomNav &&
    model.bottomNav === model.drawer &&
    model.drawer === model.unreadItems
  );
}

export function createNotification(state, { userId, actorId, type, threadId, message, now }) {
  if (!userId || userId === actorId) {
    return ok({ created: false, reason: 'self_notification_suppressed' });
  }
  if (!state.users.some((u) => u.id === userId)) return fail('unknown_recipient');
  state.seq = state.seq || { reply: 1000, notification: 1000 };
  state.seq.notification += 1;
  const notification = {
    id: `n${state.seq.notification}`,
    userId,
    actorId,
    type,
    threadId: threadId || null,
    message,
    createdAt: now || new Date().toISOString(),
    read: false,
  };
  state.notifications.push(notification);
  return ok({ created: true, notification });
}

export function markRead(state, notificationId, userId) {
  const note = findById(state.notifications, notificationId);
  if (!note) return fail('notification_not_found');
  if (userId && note.userId !== userId) return fail('not_recipient');
  const wasUnread = !note.read;
  note.read = true;
  return ok({ changed: wasUnread, unread: unreadCount(state, note.userId) });
}

export function markAllRead(state, userId) {
  let changed = 0;
  for (const note of state.notifications) {
    if (note.userId === userId && !note.read) {
      note.read = true;
      changed += 1;
    }
  }
  return ok({ changed, unread: unreadCount(state, userId) });
}

export function notifyThreadReply(state, { thread, actor, now }) {
  return createNotification(state, {
    userId: thread.authorId,
    actorId: actor.id,
    type: 'reply',
    threadId: thread.id,
    message: `${actor.displayName} replied to “${thread.title}”.`,
    now,
  });
}

export function notifyAcceptance(state, { thread, answerAuthorId, actor, now }) {
  return createNotification(state, {
    userId: answerAuthorId,
    actorId: actor.id,
    type: 'acceptance',
    threadId: thread.id,
    message: `${actor.displayName} accepted your answer on “${thread.title}”.`,
    now,
  });
}
