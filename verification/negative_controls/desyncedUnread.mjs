// NEGATIVE CONTROL — deliberately broken notification badge snapshot.
// Bug: the header badge is cached at load and never refreshed, while the
// drawer derives live. After mark-all-read the surfaces disagree. The
// verifier must reject this. Correct implementation: notificationSync.js,
// where every surface derives from the same list.
import { unreadCount } from "../../03_reference/src/notificationSync.js";

export function createDesyncedBadges(state, userId) {
  return {
    state,
    userId,
    cachedHeaderBadge: unreadCount(state, userId),
    headerBadge() {
      return this.cachedHeaderBadge;
    },
    drawerBadge() {
      return unreadCount(this.state, this.userId);
    },
    bottomNavBadge() {
      return unreadCount(this.state, this.userId);
    },
    markAllReadBroken() {
      for (const note of this.state.notifications) {
        if (note.userId === this.userId) note.read = true;
      }
      // The bug: cachedHeaderBadge is not updated here.
    },
  };
}

export function runDesyncedScenario(state, userId) {
  const badges = createDesyncedBadges(state, userId);
  const before = {
    header: badges.headerBadge(),
    drawer: badges.drawerBadge(),
    bottomNav: badges.bottomNavBadge(),
  };
  badges.markAllReadBroken();
  const after = {
    header: badges.headerBadge(),
    drawer: badges.drawerBadge(),
    bottomNav: badges.bottomNavBadge(),
    unreadItems: unreadCount(state, userId),
  };
  return { before, after, inSync: after.header === after.drawer && after.drawer === after.unreadItems };
}
