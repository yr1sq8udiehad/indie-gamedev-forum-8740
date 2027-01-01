// Rendering: pure string templates from store state. The same renderer runs
// in the browser and in Node tests, which assert badge values in the markup.
import {
  MILESTONE_LABELS,
  MILESTONES,
  filterDevlogs,
  milestoneCounts,
  progressLabel,
  projects,
} from "./devlogTimeline.js";
import { badgeModel, notificationsFor } from "./notificationSync.js";
import { pollResults, totalVotes, userBallot } from "./pollEngine.js";
import { canAccept, questionStatus, statusLabel, visibleReplies } from "./qaStateMachine.js";
import { effectiveLikes, leaderboard, reputationBreakdown, reputationFormulaText } from "./reputationEngine.js";
import { boardThreads, currentPersona, sidebarModel, threadDetail, userById } from "./store.js";
import { avatarSvg, boardIconSvg, coverArtSvg } from "./svgArt.js";
import { escapeHtml, formatCount, formatDate, pluralize, truncate } from "./utils.js";

function badgeSpan(surface, value) {
  const hidden = value === 0 ? ' hidden' : '';
  return `<span class="badge" data-badge="${surface}"${hidden}>${value}</span>`;
}

function personaOptions(state) {
  return state.users
    .map((user) => {
      const selected = user.id === state.ui.personaId ? ' selected' : '';
      return `<option value="${user.id}"${selected}>${escapeHtml(user.displayName)}</option>`;
    })
    .join('');
}

export function renderHeader(state) {
  const persona = currentPersona(state);
  const badges = badgeModel(state, persona.id);
  return `
  <header class="app-header">
    <a class="brand" href="#/board/qa" aria-label="Indie Game Developer Community home">
      <span class="brand-mark" aria-hidden="true">◆</span>
      <span class="brand-text">Indie Game Developer <strong>Community</strong></span>
    </a>
    <label class="search-box">
      <span class="visually-hidden">Search threads</span>
      <input id="thread-search" type="search" placeholder="Search threads, tags…" value="${escapeHtml(state.ui.search)}" autocomplete="off">
    </label>
    <label class="persona-picker">
      <span>Acting as</span>
      <select id="persona-select" aria-label="Demo persona">${personaOptions(state)}</select>
    </label>
    <button class="icon-button" type="button" data-action="toggle-drawer" aria-label="Open notifications, ${badges.header} unread">
      <span aria-hidden="true">🔔</span>${badgeSpan('header', badges.header)}
    </button>
  </header>`;
}

export function renderBoardNav(state) {
  const persona = currentPersona(state);
  const breakdown = reputationBreakdown(state, persona.id);
  const items = state.boards
    .map((board) => {
      const count = state.threads.filter((t) => t.boardId === board.id && !t.hidden).length;
      const active = state.ui.view === 'board' && state.ui.boardId === board.id ? ' is-active' : '';
      return `
      <a class="board-link${active}" href="#/board/${board.id}">
        ${boardIconSvg(board)}
        <span class="board-link-text"><strong>${escapeHtml(board.name)}</strong><small>${pluralize(count, 'thread')}</small></span>
      </a>`;
    })
    .join('');
  return `
  <aside class="column column-left" aria-label="Boards and persona">
    <nav class="panel board-panel">
      <h2 class="panel-title">Boards</h2>
      ${items}
      <a class="board-link${state.ui.view === 'devlogs' ? ' is-active' : ''}" href="#/devlogs">
        <span class="board-icon board-icon-text" aria-hidden="true">◐</span>
        <span class="board-link-text"><strong>Devlog timeline</strong><small>${pluralize(state.devlogs.length, 'entry', 'entries')}</small></span>
      </a>
      <a class="board-link${state.ui.view === 'leaderboard' ? ' is-active' : ''}" href="#/leaderboard">
        <span class="board-icon board-icon-text" aria-hidden="true">★</span>
        <span class="board-link-text"><strong>Leaderboard</strong><small>Derived reputation</small></span>
      </a>
    </nav>
    <section class="panel persona-card" aria-label="Current demo persona">
      <h2 class="panel-title">Demo persona</h2>
      <div class="persona-row">${avatarSvg(persona, 44)}
        <div><strong>${escapeHtml(persona.displayName)}</strong><br><small>@${escapeHtml(persona.handle)} · ${escapeHtml(persona.role)}</small></div>
      </div>
      <p class="muted">${escapeHtml(persona.bio)}</p>
      <p class="reputation-line">Reputation <strong data-reputation-for="${persona.id}">${breakdown.total}</strong></p>
      <p class="muted small">Switch persona to prove only the OP can accept an answer. Jun Park asked the coyote-time question.</p>
    </section>
  </aside>`;
}

function statusPill(state, thread) {
  const status = questionStatus(state, thread);
  if (!status) return '';
  return `<span class="pill pill-${status}">${statusLabel(status)}</span>`;
}

function tagList(thread) {
  return thread.tags.map((tag) => `<span class="tag">#${escapeHtml(tag)}</span>`).join('');
}

export function renderThreadCard(state, thread) {
  const author = userById(state, thread.authorId);
  const replies = visibleReplies(state, thread.id).length;
  const cover = thread.cover ? coverArtSvg(thread.cover, thread.title) : '';
  const pollNote = thread.pollId ? '<span class="pill pill-poll">Poll</span>' : '';
  return `
  <article class="thread-card">
    ${cover}
    <div class="thread-card-body">
      <div class="thread-meta">${statusPill(state, thread)}${pollNote}<span>${escapeHtml(author.displayName)}</span><span aria-hidden="true">·</span><time datetime="${thread.createdAt}">${formatDate(thread.createdAt)}</time></div>
      <h3><a href="#/thread/${thread.id}">${escapeHtml(thread.title)}</a></h3>
      <p class="muted">${escapeHtml(truncate(thread.body, 180))}</p>
      <div class="thread-foot">
        <span>${pluralize(replies, 'reply', 'replies')}</span>
        <span>${formatCount(thread.views)} views</span>
        <span class="tag-row">${tagList(thread)}</span>
      </div>
    </div>
  </article>`;
}

export function renderBoardView(state) {
  const board = state.boards.find((b) => b.id === state.ui.boardId) || state.boards[0];
  const threads = boardThreads(state, board.id);
  const cards = threads.length > 0
    ? threads.map((thread) => renderThreadCard(state, thread)).join('')
    : '<p class="empty-state">No visible threads match. Try clearing the search.</p>';
  const sortOptions = [
    ['recent', 'Most recent'],
    ['views', 'Most viewed'],
    ['replies', 'Most replies'],
  ].map(([value, label]) => `<option value="${value}"${state.ui.sort === value ? ' selected' : ''}>${label}</option>`).join('');
  return `
  <section class="view board-view" aria-label="${escapeHtml(board.name)} board">
    <div class="view-head">
      <div>
        <p class="eyebrow">${escapeHtml(board.name)}</p>
        <h1>${escapeHtml(board.description)}</h1>
      </div>
      <label class="sort-picker"><span>Sort</span><select id="sort-select" aria-label="Sort threads">${sortOptions}</select></label>
    </div>
    <div class="thread-list">${cards}</div>
  </section>`;
}

export function renderPollCard(state, poll, compact = false) {
  if (!poll) return '';
  const persona = currentPersona(state);
  const results = pollResults(poll);
  const ballot = userBallot(poll, persona.id);
  const total = totalVotes(poll);
  const options = results
    .map((result) => {
      const selected = ballot === result.optionId;
      return `
      <button class="poll-option${selected ? ' is-selected' : ''}" type="button"
        data-action="vote" data-poll-id="${poll.id}" data-option-id="${result.optionId}"
        aria-pressed="${selected}">
        <span class="poll-option-top"><span>${selected ? '✓ ' : ''}${escapeHtml(result.label)}</span><strong>${result.percentage}%</strong></span>
        <span class="poll-bar" aria-hidden="true"><span style="width:${result.percentage}%"></span></span>
        <span class="poll-option-foot">${pluralize(result.count, 'vote')}</span>
      </button>`;
    })
    .join('');
  return `
  <section class="poll-card${compact ? ' poll-compact' : ''}" aria-label="Poll: ${escapeHtml(poll.question)}">
    <h3>${escapeHtml(poll.question)}</h3>
    <div class="poll-options">${options}</div>
    <p class="muted small" data-poll-summary="${poll.id}">${pluralize(total, 'voter')} · percentages sum to ${total > 0 ? '100%' : '0%'} · re-voting moves one vote</p>
  </section>`;
}

function renderReply(state, thread, reply) {
  const author = userById(state, reply.authorId);
  const persona = currentPersona(state);
  const isAccepted = thread.acceptedReplyId === reply.id;
  const gate = canAccept(state, thread.id, persona.id);
  const breakdown = reputationBreakdown(state, author.id);
  const liked = Array.isArray(reply.likedBy) && reply.likedBy.includes(persona.id);
  let acceptControl = '';
  if (thread.boardId === 'qa') {
    if (isAccepted) {
      acceptControl = '<button class="button button-accepted" type="button" disabled>✓ Accepted answer</button>';
    } else if (gate.allowed) {
      acceptControl = `<button class="button button-primary" type="button" data-action="accept" data-thread-id="${thread.id}" data-reply-id="${reply.id}">Accept answer</button>`;
    } else {
      acceptControl = '<button class="button" type="button" disabled title="Only the question author can accept an answer">Accept (OP only)</button>';
    }
  }
  return `
  <article class="reply-card${isAccepted ? ' is-accepted' : ''}" data-reply-id="${reply.id}">
    <div class="reply-head">
      ${avatarSvg(author, 36)}
      <div class="reply-author">
        <strong>${escapeHtml(author.displayName)}</strong>
        <small>@${escapeHtml(author.handle)} · reputation <span data-reputation-for="${author.id}">${breakdown.total}</span></small>
      </div>
      ${isAccepted ? '<span class="pill pill-accepted">✓ Accepted</span>' : ''}
      <time datetime="${reply.createdAt}">${formatDate(reply.createdAt)}</time>
    </div>
    <p>${escapeHtml(reply.body)}</p>
    <div class="reply-actions">
      ${acceptControl}
      <button class="button button-quiet" type="button" data-action="like" data-reply-id="${reply.id}" aria-pressed="${liked}">♥ ${effectiveLikes(reply)}</button>
      <button class="button button-quiet" type="button" data-action="hide-reply" data-reply-id="${reply.id}">Report / hide</button>
    </div>
  </article>`;
}

export function renderThreadView(state) {
  const detail = threadDetail(state, state.ui.threadId);
  if (!detail) {
    return '<section class="view"><p class="empty-state">That thread is hidden or does not exist. <a href="#/board/qa">Back to boards</a></p></section>';
  }
  const { thread, board, author, replies, poll, devlogs } = detail;
  const persona = currentPersona(state);
  const cover = thread.cover ? coverArtSvg(thread.cover, thread.title) : '';
  const devlogStrip = devlogs.length > 0
    ? `<div class="devlog-strip">${devlogs.map((e) => `<span class="pill pill-devlog">v${e.version} · ${e.milestone} · ${e.progress}%</span>`).join('')}</div>`
    : '';
  return `
  <section class="view thread-view" aria-label="Thread detail">
    <p class="breadcrumb"><a href="#/board/${board.id}">← ${escapeHtml(board.name)}</a></p>
    <article class="thread-detail">
      ${cover}
      <div class="thread-meta">${statusPill(state, thread)}<span>asked by ${escapeHtml(author.displayName)}</span><span aria-hidden="true">·</span><span>${formatCount(thread.views)} views</span><span aria-hidden="true">·</span><span>${pluralize(replies.length, 'reply', 'replies')}</span></div>
      <h1>${escapeHtml(thread.title)}</h1>
      <p class="lead">${escapeHtml(thread.body)}</p>
      <div class="thread-foot"><span class="tag-row">${tagList(thread)}</span>
        <button class="button button-quiet" type="button" data-action="hide-thread" data-thread-id="${thread.id}">Report / hide thread</button>
      </div>
      ${devlogStrip}
    </article>
    ${poll ? renderPollCard(state, poll) : ''}
    <h2 class="section-title">${thread.boardId === 'qa' ? 'Answers' : 'Replies'} (${replies.length})</h2>
    <div class="reply-list">
      ${replies.length > 0 ? replies.map((reply) => renderReply(state, thread, reply)).join('') : '<p class="empty-state">No replies yet. This question is open — the first visible reply moves it to answered.</p>'}
    </div>
    <form class="reply-composer" id="reply-form" data-thread-id="${thread.id}">
      <label for="reply-body">Reply as ${escapeHtml(persona.displayName)}</label>
      <textarea id="reply-body" name="body" rows="3" required minlength="2" placeholder="Share what worked, with numbers if you have them…"></textarea>
      <button class="button button-primary" type="submit">Post reply</button>
    </form>
  </section>`;
}

export function renderDevlogView(state) {
  const counts = milestoneCounts(state);
  const chips = ['all', ...MILESTONES]
    .map((milestone) => {
      const active = state.ui.milestone === milestone ? ' is-active' : '';
      return `<button class="chip${active}" type="button" data-action="milestone" data-milestone="${milestone}" aria-pressed="${state.ui.milestone === milestone}">${MILESTONE_LABELS[milestone]} (${counts[milestone]})</button>`;
    })
    .join('');
  const entries = filterDevlogs(state, state.ui.milestone);
  const items = entries
    .map((entry) => {
      const author = userById(state, entry.authorId);
      return `
      <article class="timeline-entry" data-milestone="${entry.milestone}">
        <div class="timeline-marker" aria-hidden="true"></div>
        <div class="timeline-card">
          <div class="thread-meta"><span class="pill pill-devlog">v${entry.version}</span><span class="pill pill-${entry.milestone}">${MILESTONE_LABELS[entry.milestone]}</span><time datetime="${entry.date}">${formatDate(entry.date)}</time></div>
          <h3><a href="#/thread/${entry.threadId}">${escapeHtml(entry.project)} — ${escapeHtml(entry.title)}</a></h3>
          <p class="muted">${escapeHtml(entry.summary)}</p>
          <div class="progress-row">
            <span class="progress-bar" role="progressbar" aria-valuenow="${entry.progress}" aria-valuemin="0" aria-valuemax="100" aria-label="${escapeHtml(entry.project)} progress"><span style="width:${entry.progress}%"></span></span>
            <strong>${entry.progress}%</strong><span class="muted">${progressLabel(entry)} · ${escapeHtml(author.displayName)}</span>
          </div>
        </div>
      </article>`;
    })
    .join('');
  const projectRows = projects(state)
    .map((p) => `<li><strong>${escapeHtml(p.project)}</strong><span>v${p.latestVersion} · ${MILESTONE_LABELS[p.latestMilestone]} · ${p.progress}%</span></li>`)
    .join('');
  return `
  <section class="view devlog-view" aria-label="Devlog milestone timeline">
    <div class="view-head"><div><p class="eyebrow">Devlog</p><h1>Milestone timeline</h1></div></div>
    <div class="chip-row" role="group" aria-label="Filter by milestone">${chips}</div>
    <div class="timeline">${items || '<p class="empty-state">No entries for this milestone.</p>'}</div>
    <section class="panel project-panel"><h2 class="panel-title">Projects by progress</h2><ul class="project-list">${projectRows}</ul></section>
  </section>`;
}

export function renderNotificationList(state, surface) {
  const persona = currentPersona(state);
  const notes = notificationsFor(state, persona.id);
  if (notes.length === 0) return '<p class="empty-state">No notifications for this persona yet.</p>';
  return `<ul class="notification-list" data-notification-surface="${surface}">` + notes
    .map((note) => {
      const actor = userById(state, note.actorId);
      return `
      <li class="notification${note.read ? ' is-read' : ' is-unread'}" data-notification-id="${note.id}">
        ${avatarSvg(actor, 32)}
        <div class="notification-body">
          <p>${escapeHtml(note.message)}</p>
          <small>${formatDate(note.createdAt)} · ${note.read ? 'read' : 'unread'}</small>
        </div>
        ${note.threadId ? `<a class="button button-quiet" href="#/thread/${note.threadId}">Open</a>` : ''}
        ${note.read ? '' : `<button class="button button-quiet" type="button" data-action="mark-read" data-notification-id="${note.id}">Mark read</button>`}
      </li>`;
    })
    .join('') + '</ul>';
}

export function renderNotificationsView(state) {
  const persona = currentPersona(state);
  const badges = badgeModel(state, persona.id);
  return `
  <section class="view notifications-view" aria-label="Notifications">
    <div class="view-head">
      <div><p class="eyebrow">Notifications</p><h1>${badges.unreadItems} unread for ${escapeHtml(persona.displayName)}</h1></div>
      <button class="button button-primary" type="button" data-action="mark-all-read">Mark all read</button>
    </div>
    <p class="muted">Header badge, bottom-navigation badge, and this list all derive from the same notifications.</p>
    ${renderNotificationList(state, 'page')}
  </section>`;
}

export function renderLeaderboardView(state) {
  const rows = leaderboard(state, 10)
    .map(({ rank, user, breakdown }) => `
      <li class="leaderboard-row">
        <span class="rank">${rank}</span>${avatarSvg(user, 36)}
        <span class="leaderboard-name"><strong>${escapeHtml(user.displayName)}</strong><small>@${escapeHtml(user.handle)} · ${breakdown.acceptedCount} accepted · ${breakdown.replyCount} replies</small></span>
        <strong data-reputation-for="${user.id}">${breakdown.total}</strong>
      </li>`)
    .join('');
  return `
  <section class="view leaderboard-view" aria-label="Reputation leaderboard">
    <div class="view-head"><div><p class="eyebrow">Community</p><h1>Reputation leaderboard</h1></div></div>
    <p class="muted">Derived live: ${escapeHtml(reputationFormulaText())}. The same derivation feeds every user card.</p>
    <ol class="leaderboard-list">${rows}</ol>
  </section>`;
}

export function renderRightColumn(state) {
  const model = sidebarModel(state);
  const leaders = model.leaderboardTop
    .map(({ rank, user, breakdown }) => `
      <li><span>${rank}. ${escapeHtml(user.displayName)}</span><strong data-reputation-for="${user.id}">${breakdown.total}</strong></li>`)
    .join('');
  const devlogs = model.recentDevlogs
    .map((entry) => `<li><a href="#/thread/${entry.threadId}">v${entry.version} · ${entry.milestone} · ${escapeHtml(entry.project)}</a></li>`)
    .join('');
  return `
  <aside class="column column-right" aria-label="Community highlights">
    <section class="panel">
      <h2 class="panel-title">Leaderboard</h2>
      <ol class="mini-leaderboard">${leaders}</ol>
      <p class="muted small">Formula: ${escapeHtml(reputationFormulaText())}</p>
    </section>
    ${renderPollCard(state, model.featuredPoll, true)}
    <section class="panel">
      <h2 class="panel-title">Latest devlogs</h2>
      <ul class="mini-devlogs">${devlogs}</ul>
      <a href="#/devlogs">Open milestone timeline →</a>
    </section>
  </aside>`;
}

export function renderDrawer(state) {
  const persona = currentPersona(state);
  const badges = badgeModel(state, persona.id);
  const open = state.ui.drawerOpen;
  return `
  <div class="drawer-backdrop${open ? ' is-open' : ''}" data-action="close-drawer" ${open ? '' : 'hidden'}></div>
  <aside class="notification-drawer${open ? ' is-open' : ''}" aria-label="Notification drawer" ${open ? '' : 'hidden'}>
    <div class="drawer-head">
      <h2>Notifications ${badgeSpan('drawer', badges.drawer)}</h2>
      <button class="icon-button" type="button" data-action="close-drawer" aria-label="Close notifications">✕</button>
    </div>
    <p class="muted small">${badges.unreadItems} unread for ${escapeHtml(persona.displayName)}</p>
    <button class="button button-primary" type="button" data-action="mark-all-read">Mark all read</button>
    ${renderNotificationList(state, 'drawer')}
  </aside>`;
}

export function renderBottomNav(state) {
  const persona = currentPersona(state);
  const badges = badgeModel(state, persona.id);
  const items = [
    ['board', '#/board/qa', '◆', 'Boards'],
    ['devlogs', '#/devlogs', '◐', 'Devlog'],
    ['notifications', '#/notifications', '🔔', 'Alerts'],
    ['leaderboard', '#/leaderboard', '★', 'Ranks'],
  ];
  const links = items
    .map(([view, href, icon, label]) => {
      const active = state.ui.view === view || (view === 'board' && state.ui.view === 'thread') ? ' is-active' : '';
      const badge = view === 'notifications' ? badgeSpan('bottomNav', badges.bottomNav) : '';
      return `<a class="bottom-nav-link${active}" href="${href}"><span class="bottom-nav-icon" aria-hidden="true">${icon}</span><span>${label}</span>${badge}</a>`;
    })
    .join('');
  return `<nav class="bottom-nav" aria-label="Mobile navigation">${links}</nav>`;
}

export function renderToast(state) {
  if (!state.ui.toast) return '<div class="toast-region" aria-live="polite"></div>';
  const undo = state.ui.toast.undoable
    ? '<button class="button button-primary" type="button" data-action="undo">Undo</button>'
    : '';
  return `
  <div class="toast-region" aria-live="polite">
    <div class="toast"><span>${escapeHtml(state.ui.toast.message)}</span>${undo}
      <button class="button button-quiet" type="button" data-action="dismiss-toast" aria-label="Dismiss message">✕</button>
    </div>
  </div>`;
}

export function renderCenter(state) {
  if (state.ui.view === 'thread') return renderThreadView(state);
  if (state.ui.view === 'devlogs') return renderDevlogView(state);
  if (state.ui.view === 'notifications') return renderNotificationsView(state);
  if (state.ui.view === 'leaderboard') return renderLeaderboardView(state);
  return renderBoardView(state);
}

export function renderApp(state) {
  return `
  ${renderHeader(state)}
  <div class="layout">
    ${renderBoardNav(state)}
    <main class="column column-center">${renderCenter(state)}</main>
    ${renderRightColumn(state)}
  </div>
  ${renderDrawer(state)}
  ${renderToast(state)}
  ${renderBottomNav(state)}`;
}
