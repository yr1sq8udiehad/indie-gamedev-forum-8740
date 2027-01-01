// Hash routing. Routes describe views only; domain state lives in the store,
// so navigation can never reset votes, acceptance, or read/unread state.
import { slugify } from "./utils.js";

export const VIEWS = ['board', 'thread', 'devlogs', 'notifications', 'leaderboard'];

export function parseRoute(hash) {
  const raw = String(hash || '').replace(/^#\/?/, '');
  const [head, tail] = raw.split('/').filter(Boolean);
  if (!head) return { view: 'board', boardId: 'qa', threadId: null };
  if (head === 'board' && tail) return { view: 'board', boardId: tail, threadId: null };
  if (head === 'thread' && tail) return { view: 'thread', boardId: null, threadId: tail };
  if (head === 'devlogs') return { view: 'devlogs', boardId: null, threadId: null };
  if (head === 'notifications') return { view: 'notifications', boardId: null, threadId: null };
  if (head === 'leaderboard') return { view: 'leaderboard', boardId: null, threadId: null };
  return { view: 'board', boardId: 'qa', threadId: null };
}

export function routeToHash(route) {
  if (route.view === 'thread' && route.threadId) return `#/thread/${route.threadId}`;
  if (route.view === 'devlogs') return '#/devlogs';
  if (route.view === 'notifications') return '#/notifications';
  if (route.view === 'leaderboard') return '#/leaderboard';
  return `#/board/${route.boardId || 'qa'}`;
}

export function boardHash(boardId) {
  return routeToHash({ view: 'board', boardId: slugify(boardId) });
}

export function threadHash(threadId) {
  return routeToHash({ view: 'thread', threadId });
}

export function isSelftestSearch(search) {
  return new URLSearchParams(String(search || '')).get('selftest') === '1';
}

export function createRouter(win, onRoute) {
  const emit = () => onRoute(parseRoute(win.location.hash));
  win.addEventListener('hashchange', emit);
  return {
    start() {
      emit();
    },
    navigate(route) {
      const hash = routeToHash(route);
      if (win.location.hash === hash) {
        emit();
      } else {
        win.location.hash = hash;
      }
    },
    current() {
      return parseRoute(win.location.hash);
    },
    stop() {
      win.removeEventListener('hashchange', emit);
    },
  };
}
