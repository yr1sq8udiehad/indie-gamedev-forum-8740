// Central store: owns domain data plus UI state, routes every mutation
// through the domain state machines, and notifies subscribers to re-render.
import { filterDevlogs, isMilestone } from "./devlogTimeline.js";
import {
  hideReply,
  hideThread,
  pendingUndo,
  threadReplyCount,
  undoModeration,
  visibleThreads,
} from "./moderationService.js";
import {
  badgeModel,
  markAllRead,
  markRead,
  notificationsFor,
  notifyThreadReply,
  unreadCount,
} from "./notificationSync.js";
import { pollResults, userBallot, vote } from "./pollEngine.js";
import { acceptAnswer, questionStatus, visibleReplies } from "./qaStateMachine.js";
import { leaderboard, reputationBreakdown } from "./reputationEngine.js";
import { normalizeSeed } from "./seedLoader.js";
import { fail, findById, ok } from "./utils.js";

export function createState(seed) {
  const data = normalizeSeed(seed);
  const maxReplySeq = data.replies.reduce((max, reply) => {
    const numeric = Number(String(reply.id).replace(/\D/g, '')) || 0;
    return Math.max(max, numeric);
  }, 0);
  return {
    ...data,
    moderationStack: [],
    seq: { reply: Math.max(1000, maxReplySeq), notification: 1000 },
    ui: {
      personaId: data.meta.defaultPersonaId,
      view: 'board',
      boardId: 'qa',
      threadId: null,
      milestone: 'all',
      search: '',
      sort: 'recent',
      drawerOpen: false,
      toast: null,
      statusMessage: '',
    },
  };
}

export function currentPersona(state) {
  return findById(state.users, state.ui.personaId) || state.users[0];
}

export function boardById(state, boardId) {
  return findById(state.boards, boardId);
}

export function threadById(state, threadId) {
  return findById(state.threads, threadId);
}

export function userById(state, userId) {
  return findById(state.users, userId);
}

export function boardThreads(state, boardId) {
  const query = state.ui.search.trim().toLowerCase();
  let threads = visibleThreads(state, boardId);
  if (query) {
    threads = threads.filter((thread) => {
      const haystack = `${thread.title} ${thread.body} ${thread.tags.join(' ')}`.toLowerCase();
      return haystack.includes(query);
    });
  }
  const sorted = [...threads];
  if (state.ui.sort === 'views') {
    sorted.sort((a, b) => b.views - a.views);
  } else if (state.ui.sort === 'replies') {
    sorted.sort((a, b) => threadReplyCount(state, b.id) - threadReplyCount(state, a.id));
  } else {
    sorted.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  }
  return sorted;
}

export function threadDetail(state, threadId) {
  const thread = threadById(state, threadId);
  if (!thread || thread.hidden) return null;
  const poll = thread.pollId ? findById(state.polls, thread.pollId) : null;
  return {
    thread,
    board: boardById(state, thread.boardId),
    author: userById(state, thread.authorId),
    replies: visibleReplies(state, thread.id),
    status: questionStatus(state, thread),
    poll,
    pollResults: poll ? pollResults(poll) : null,
    personaBallot: poll ? userBallot(poll, state.ui.personaId) : null,
    devlogs: state.devlogs.filter((entry) => entry.threadId === thread.id),
  };
}

export function sidebarModel(state) {
  const persona = currentPersona(state);
  const featuredPoll = findById(state.polls, 'p1') || state.polls[0];
  return {
    persona,
    personaReputation: reputationBreakdown(state, persona.id),
    badges: badgeModel(state, persona.id),
    leaderboardTop: leaderboard(state, 5),
    featuredPoll,
    featuredPollResults: featuredPoll ? pollResults(featuredPoll) : [],
    personaBallot: featuredPoll ? userBallot(featuredPoll, persona.id) : null,
    recentDevlogs: filterDevlogs(state, 'all').slice(0, 3),
    notifications: notificationsFor(state, persona.id),
  };
}

function setToast(state, message, undoable = false) {
  state.ui.toast = { message, undoable };
  state.ui.statusMessage = message;
}

export function applyAction(state, action) {
  const persona = currentPersona(state);
  switch (action.type) {
    case 'SET_PERSONA': {
      if (!userById(state, action.userId)) return fail('unknown_persona');
      state.ui.personaId = action.userId;
      state.ui.drawerOpen = false;
      const next = currentPersona(state);
      setToast(state, `Acting as ${next.displayName}. Unread: ${unreadCount(state, next.id)}.`);
      return ok({ personaId: next.id, unread: unreadCount(state, next.id) });
    }
    case 'SET_ROUTE': {
      state.ui.view = action.route.view;
      if (action.route.boardId) state.ui.boardId = action.route.boardId;
      if (action.route.threadId) {
        state.ui.threadId = action.route.threadId;
        const thread = threadById(state, action.route.threadId);
        if (thread) state.ui.boardId = thread.boardId;
      }
      return ok({ view: state.ui.view, boardId: state.ui.boardId, threadId: state.ui.threadId });
    }
    case 'SET_SEARCH': {
      state.ui.search = String(action.query || '');
      return ok({ search: state.ui.search });
    }
    case 'SET_SORT': {
      state.ui.sort = ['recent', 'views', 'replies'].includes(action.sort) ? action.sort : 'recent';
      return ok({ sort: state.ui.sort });
    }
    case 'SET_MILESTONE': {
      state.ui.milestone = action.milestone === 'all' || isMilestone(action.milestone)
        ? action.milestone
        : 'all';
      return ok({ milestone: state.ui.milestone, count: filterDevlogs(state, state.ui.milestone).length });
    }
    case 'TOGGLE_DRAWER': {
      state.ui.drawerOpen = action.open === undefined ? !state.ui.drawerOpen : Boolean(action.open);
      return ok({ drawerOpen: state.ui.drawerOpen });
    }
    case 'ACCEPT': {
      const result = acceptAnswer(state, {
        threadId: action.threadId,
        replyId: action.replyId,
        actorId: persona.id,
        now: action.now,
      });
      if (result.ok && result.changed) {
        setToast(state, 'Accepted answer updated. Badge, reputation, and notification are in sync.');
      } else if (!result.ok && result.reason === 'not_op') {
        setToast(state, 'Only the question author (OP) can accept an answer.');
      }
      return result;
    }
    case 'VOTE': {
      const result = vote(state, action.pollId, persona.id, action.optionId);
      if (result.ok && result.changed) {
        setToast(
          state,
          result.previous
            ? 'Vote moved: old option −1, new option +1, total unchanged.'
            : 'Vote recorded.',
        );
      }
      return result;
    }
    case 'ADD_REPLY': {
      const thread = threadById(state, action.threadId);
      if (!thread || thread.hidden) return fail('thread_not_found');
      const body = String(action.body || '').trim();
      if (body.length < 2) return fail('reply_too_short');
      state.seq.reply += 1;
      const reply = {
        id: `r${state.seq.reply}`,
        threadId: thread.id,
        authorId: persona.id,
        body,
        createdAt: action.now || new Date().toISOString(),
        likes: 0,
        likedBy: [],
        hidden: false,
      };
      state.replies.push(reply);
      const notification = notifyThreadReply(state, { thread, actor: persona, now: action.now });
      setToast(state, 'Reply posted.');
      return ok({
        reply,
        status: questionStatus(state, thread),
        notificationCreated: notification.created === true,
      });
    }
    case 'LIKE_REPLY': {
      const reply = findById(state.replies, action.replyId);
      if (!reply || reply.hidden) return fail('reply_not_found');
      reply.likedBy = Array.isArray(reply.likedBy) ? reply.likedBy : [];
      const index = reply.likedBy.indexOf(persona.id);
      if (index >= 0) reply.likedBy.splice(index, 1);
      else reply.likedBy.push(persona.id);
      return ok({ liked: index < 0, replyId: reply.id });
    }
    case 'MARK_READ': {
      const result = markRead(state, action.notificationId, persona.id);
      if (result.ok) setToast(state, `Marked read. ${result.unread} unread remain.`);
      return result;
    }
    case 'MARK_ALL_READ': {
      const result = markAllRead(state, persona.id);
      setToast(state, 'All notifications marked read. Every badge now shows 0.');
      return result;
    }
    case 'HIDE_REPLY': {
      const result = hideReply(state, action.replyId, persona.id);
      if (result.ok && result.changed) setToast(state, 'Reply hidden.', true);
      return result;
    }
    case 'HIDE_THREAD': {
      const result = hideThread(state, action.threadId, persona.id);
      if (result.ok && result.changed) {
        setToast(state, 'Thread hidden.', true);
        if (state.ui.view === 'thread' && state.ui.threadId === action.threadId) {
          state.ui.view = 'board';
          state.ui.threadId = null;
        }
      }
      return result;
    }
    case 'UNDO': {
      const result = undoModeration(state);
      if (result.ok) setToast(state, 'Restored exactly as it was before hiding.');
      return result;
    }
    case 'DISMISS_TOAST': {
      state.ui.toast = null;
      return ok({});
    }
    default:
      return fail('unknown_action');
  }
}

export function createStore(seed) {
  const state = createState(seed);
  const listeners = new Set();
  return {
    getState() {
      return state;
    },
    dispatch(action) {
      const result = applyAction(state, action);
      for (const listener of listeners) listener(state, action, result);
      return result;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    pendingUndo() {
      return pendingUndo(state);
    },
  };
}
