// Devlog milestone timeline: semantic-version ordering, milestone filtering,
// and progress indicators. Filtering is a pure view operation.
import { clamp, compareSemver, groupBy } from "./utils.js";

export const MILESTONES = ['prototype', 'alpha', 'beta', 'release'];

export const MILESTONE_LABELS = {
  all: 'All milestones',
  prototype: 'Prototype',
  alpha: 'Alpha',
  beta: 'Beta',
  release: 'Release',
};

export function isMilestone(value) {
  return MILESTONES.includes(value);
}

export function sortTimeline(entries) {
  return [...entries].sort((a, b) => {
    const byDate = String(b.date).localeCompare(String(a.date));
    if (byDate !== 0) return byDate;
    return compareSemver(b.version, a.version);
  });
}

export function filterDevlogs(state, milestone = 'all') {
  const entries = milestone === 'all'
    ? state.devlogs
    : state.devlogs.filter((entry) => entry.milestone === milestone);
  return sortTimeline(entries);
}

export function milestoneCounts(state) {
  const counts = { all: state.devlogs.length };
  for (const milestone of MILESTONES) {
    counts[milestone] = state.devlogs.filter((e) => e.milestone === milestone).length;
  }
  return counts;
}

export function projectTimeline(state, project) {
  return state.devlogs
    .filter((entry) => entry.project === project)
    .sort((a, b) => compareSemver(a.version, b.version));
}

export function projects(state) {
  const grouped = groupBy(state.devlogs, (entry) => entry.project);
  return [...grouped.entries()].map(([project, entries]) => {
    const ordered = [...entries].sort((a, b) => compareSemver(a.version, b.version));
    const latest = ordered[ordered.length - 1];
    return {
      project,
      entries: ordered,
      latestVersion: latest.version,
      latestMilestone: latest.milestone,
      progress: clamp(latest.progress, 0, 100),
      entryCount: ordered.length,
    };
  }).sort((a, b) => b.progress - a.progress);
}

export function latestByProject(state) {
  return projects(state).map((p) => ({
    project: p.project,
    version: p.latestVersion,
    milestone: p.latestMilestone,
    progress: p.progress,
  }));
}

export function progressLabel(entry) {
  const progress = clamp(entry.progress, 0, 100);
  if (progress >= 100) return 'Released';
  if (progress >= 75) return 'Beta polish';
  if (progress >= 50) return 'Alpha feature-complete';
  return 'Prototype exploring';
}

export function validateDevlogs(state) {
  const problems = [];
  for (const entry of state.devlogs) {
    if (!isMilestone(entry.milestone)) problems.push(`devlog ${entry.id} milestone is unknown`);
    if (entry.progress < 0 || entry.progress > 100) problems.push(`devlog ${entry.id} progress out of range`);
  }
  for (const project of projects(state)) {
    const versions = project.entries.map((e) => e.version);
    const sorted = [...versions].sort(compareSemver);
    if (versions.join(',') !== sorted.join(',')) {
      problems.push(`project ${project.project} versions are not in semantic order`);
    }
  }
  return { ok: problems.length === 0, problems };
}
