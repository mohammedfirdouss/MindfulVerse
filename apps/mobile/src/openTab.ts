type Tab = "/" | "/journal";

interface TabRouter {
  dismissTo: (href: Tab) => void;
  navigate: (href: Tab) => void;
}

/** Both steps are needed. dismissTo closes a screen opened over the tabs, so
 *  Back can't return to it, but it doesn't switch tabs; navigate does. */
export function openTab(router: TabRouter, tab: Tab): void {
  router.dismissTo(tab);
  router.navigate(tab);
}
