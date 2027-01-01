// Seed validation and normalisation. The same checks run in the browser,
// in the Node verifier, and in the Python verifier's cross-checks.
import { deepClone, isSemver, unique } from "./utils.js";

export const EXPECTED_COUNTS = {
  boards: 4,
  users: 10,
  threads: 24,
  replies: 72,
  polls: 3,
};

export function validateSeed(seed) {
  const errors = [];
  if (!seed || typeof seed !== 'object') {
    return { ok: false, errors: ['seed is not an object'] };
  }
  for (const key of ['boards', 'users', 'threads', 'replies', 'polls', 'devlogs', 'notifications']) {
    if (!Array.isArray(seed[key])) errors.push(`seed.${key} must be an array`);
  }
  if (errors.length > 0) return { ok: false, errors };

  for (const [key, expected] of Object.entries(EXPECTED_COUNTS)) {
    if (seed[key].length !== expected) {
      errors.push(`seed.${key} has ${seed[key].length} entries, expected ${expected}`);
    }
  }
  const boardIds = new Set(seed.boards.map((b) => b.id));
  const userIds = new Set(seed.users.map((u) => u.id));
  const threadIds = new Set(seed.threads.map((t) => t.id));
  const replyIds = new Set(seed.replies.map((r) => r.id));
  if (unique(seed.threads.map((t) => t.id)).length !== seed.threads.length) {
    errors.push('thread ids are not unique');
  }
  if (unique(seed.replies.map((r) => r.id)).length !== seed.replies.length) {
    errors.push('reply ids are not unique');
  }
  for (const thread of seed.threads) {
    if (!boardIds.has(thread.boardId)) errors.push(`thread ${thread.id} references unknown board ${thread.boardId}`);
    if (!userIds.has(thread.authorId)) errors.push(`thread ${thread.id} references unknown author ${thread.authorId}`);
    if (thread.acceptedReplyId && !replyIds.has(thread.acceptedReplyId)) {
      errors.push(`thread ${thread.id} accepts unknown reply ${thread.acceptedReplyId}`);
    }
    if (thread.acceptedReplyId) {
      const accepted = seed.replies.find((r) => r.id === thread.acceptedReplyId);
      if (accepted && accepted.threadId !== thread.id) {
        errors.push(`thread ${thread.id} accepts reply ${accepted.id} from another thread`);
      }
    }
  }
  for (const reply of seed.replies) {
    if (!threadIds.has(reply.threadId)) errors.push(`reply ${reply.id} references unknown thread ${reply.threadId}`);
    if (!userIds.has(reply.authorId)) errors.push(`reply ${reply.id} references unknown author ${reply.authorId}`);
  }
  for (const poll of seed.polls) {
    if (!threadIds.has(poll.threadId)) errors.push(`poll ${poll.id} references unknown thread ${poll.threadId}`);
    const optionIds = new Set(poll.options.map((o) => o.id));
    if (optionIds.size < 2) errors.push(`poll ${poll.id} needs at least two options`);
    for (const [voter, optionId] of Object.entries(poll.ballots || {})) {
      if (!userIds.has(voter)) errors.push(`poll ${poll.id} ballot from unknown voter ${voter}`);
      if (!optionIds.has(optionId)) errors.push(`poll ${poll.id} ballot for unknown option ${optionId}`);
    }
  }
  for (const entry of seed.devlogs) {
    if (!isSemver(entry.version)) errors.push(`devlog ${entry.id} version ${entry.version} is not semantic`);
    if (!['prototype', 'alpha', 'beta', 'release'].includes(entry.milestone)) {
      errors.push(`devlog ${entry.id} has unknown milestone ${entry.milestone}`);
    }
    if (!(entry.progress >= 0 && entry.progress <= 100)) {
      errors.push(`devlog ${entry.id} progress ${entry.progress} is outside 0-100`);
    }
  }
  for (const note of seed.notifications) {
    if (!userIds.has(note.userId)) errors.push(`notification ${note.id} for unknown user ${note.userId}`);
    if (note.userId === note.actorId) errors.push(`notification ${note.id} notifies its own actor`);
  }
  const defaultPersona = seed.meta?.defaultPersonaId;
  if (defaultPersona && !userIds.has(defaultPersona)) {
    errors.push(`default persona ${defaultPersona} is not a seed user`);
  }
  return { ok: errors.length === 0, errors };
}

export function normalizeSeed(seed) {
  const data = deepClone(seed);
  data.meta = data.meta || {};
  data.meta.defaultPersonaId = data.meta.defaultPersonaId || data.users[0]?.id;
  for (const thread of data.threads) {
    thread.hidden = Boolean(thread.hidden);
    thread.acceptedReplyId = thread.acceptedReplyId || null;
    thread.pollId = thread.pollId || null;
    thread.tags = Array.isArray(thread.tags) ? thread.tags : [];
    thread.views = Number(thread.views) || 0;
  }
  for (const reply of data.replies) {
    reply.hidden = Boolean(reply.hidden);
    reply.likes = Number(reply.likes) || 0;
    reply.likedBy = Array.isArray(reply.likedBy) ? reply.likedBy : [];
  }
  for (const poll of data.polls) {
    poll.ballots = poll.ballots && typeof poll.ballots === 'object' ? poll.ballots : {};
  }
  for (const note of data.notifications) {
    note.read = Boolean(note.read);
  }
  return data;
}

export function seedStats(seed) {
  const byBoard = {};
  for (const board of seed.boards) {
    byBoard[board.id] = seed.threads.filter((t) => t.boardId === board.id).length;
  }
  return {
    boards: seed.boards.length,
    users: seed.users.length,
    threads: seed.threads.length,
    replies: seed.replies.length,
    polls: seed.polls.length,
    devlogs: seed.devlogs.length,
    notifications: seed.notifications.length,
    threadsByBoard: byBoard,
    acceptedQuestions: seed.threads.filter((t) => t.acceptedReplyId).length,
    totalBallots: seed.polls.reduce((n, p) => n + Object.keys(p.ballots || {}).length, 0),
  };
}

export async function loadSeed(url = './data/seed.json', fetchImpl = globalThis.fetch) {
  const response = await fetchImpl(url);
  if (!response.ok) {
    throw new Error(`seed request failed with HTTP ${response.status}`);
  }
  const raw = await response.json();
  const validation = validateSeed(raw);
  if (!validation.ok) {
    throw new Error(`seed validation failed: ${validation.errors.join('; ')}`);
  }
  return normalizeSeed(raw);
}
