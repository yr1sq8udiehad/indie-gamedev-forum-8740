// Browser entry point: load seed, create the store, render, and wire events.
// All state transitions go through store.dispatch; this file only translates
// DOM events and hash changes into actions.
import { renderApp } from "./domRenderer.js";
import { createRouter, isSelftestSearch, routeToHash } from "./router.js";
import { loadSeed } from "./seedLoader.js";
import { renderSelftestReport, runSelfTests } from "./selftestRunner.js";
import { createStore } from "./store.js";

const root = document.getElementById('app');

function render(store) {
  const activeId = document.activeElement?.id;
  const searchValue = activeId === 'thread-search' ? document.activeElement.value : null;
  const selectionStart = activeId === 'thread-search' ? document.activeElement.selectionStart : null;
  root.innerHTML = renderApp(store.getState());
  if (searchValue !== null) {
    const input = document.getElementById('thread-search');
    if (input) {
      input.focus();
      input.setSelectionRange(selectionStart, selectionStart);
    }
  }
}

function wireEvents(store, router) {
  root.addEventListener('click', (event) => {
    const target = event.target.closest('[data-action]');
    if (!target) return;
    const action = target.dataset.action;
    if (action === 'toggle-drawer') {
      store.dispatch({ type: 'TOGGLE_DRAWER' });
    } else if (action === 'close-drawer') {
      store.dispatch({ type: 'TOGGLE_DRAWER', open: false });
    } else if (action === 'accept') {
      store.dispatch({
        type: 'ACCEPT',
        threadId: target.dataset.threadId,
        replyId: target.dataset.replyId,
      });
    } else if (action === 'vote') {
      store.dispatch({ type: 'VOTE', pollId: target.dataset.pollId, optionId: target.dataset.optionId });
    } else if (action === 'like') {
      store.dispatch({ type: 'LIKE_REPLY', replyId: target.dataset.replyId });
    } else if (action === 'hide-reply') {
      store.dispatch({ type: 'HIDE_REPLY', replyId: target.dataset.replyId });
    } else if (action === 'hide-thread') {
      const result = store.dispatch({ type: 'HIDE_THREAD', threadId: target.dataset.threadId });
      if (result.ok) {
        const state = store.getState();
        router.navigate({ view: 'board', boardId: state.ui.boardId });
      }
    } else if (action === 'undo') {
      store.dispatch({ type: 'UNDO' });
    } else if (action === 'dismiss-toast') {
      store.dispatch({ type: 'DISMISS_TOAST' });
    } else if (action === 'mark-read') {
      store.dispatch({ type: 'MARK_READ', notificationId: target.dataset.notificationId });
    } else if (action === 'mark-all-read') {
      store.dispatch({ type: 'MARK_ALL_READ' });
    } else if (action === 'milestone') {
      store.dispatch({ type: 'SET_MILESTONE', milestone: target.dataset.milestone });
    }
  });

  root.addEventListener('change', (event) => {
    if (event.target.id === 'persona-select') {
      store.dispatch({ type: 'SET_PERSONA', userId: event.target.value });
    }
    if (event.target.id === 'sort-select') {
      store.dispatch({ type: 'SET_SORT', sort: event.target.value });
    }
  });

  root.addEventListener('input', (event) => {
    if (event.target.id === 'thread-search') {
      store.dispatch({ type: 'SET_SEARCH', query: event.target.value });
    }
  });

  root.addEventListener('submit', (event) => {
    if (event.target.id !== 'reply-form') return;
    event.preventDefault();
    const body = new FormData(event.target).get('body');
    store.dispatch({ type: 'ADD_REPLY', threadId: event.target.dataset.threadId, body });
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && store.getState().ui.drawerOpen) {
      store.dispatch({ type: 'TOGGLE_DRAWER', open: false });
    }
  });
}

async function boot() {
  try {
    const seed = await loadSeed('./data/seed.json');
    if (isSelftestSearch(window.location.search)) {
      const report = runSelfTests(seed);
      window.__SELFTEST_REPORT__ = report;
      root.innerHTML = renderSelftestReport(report);
      document.title = `Self-test ${report.ok ? 'PASS' : 'FAIL'} (${report.passed}/${report.total})`;
      return;
    }
    const store = createStore(seed);
    window.__FORUM_STORE__ = store;
    const router = createRouter(window, (route) => {
      store.dispatch({ type: 'SET_ROUTE', route });
    });
    store.subscribe(() => render(store));
    wireEvents(store, router);
    if (!window.location.hash) {
      window.history.replaceState(null, '', routeToHash({ view: 'board', boardId: 'qa' }));
    }
    router.start();
    render(store);
  } catch (error) {
    root.innerHTML = `<section class="view"><h1>Could not load the forum seed</h1><p>${String(error.message || error)}</p><p>Serve this folder with <code>python3 -m http.server 8000</code> and open the local address it prints.</p></section>`;
  }
}

boot();
