/** The pages that the chat can ask for, see `ROUTES` in `MainActivity.kt`. */
const PAGES = ['/chat', '/balance', '/delegation', '/bonding', '/family'];
let from = '/balance';

/** Remembers the page from which the settings are opened. */
export const leaveForSettings = (pathname: string) => {
  from = PAGES.find((page) => pathname.startsWith(page)) ?? '/balance';
};

export const settingsReturn = () => from;
