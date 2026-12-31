declare global {
  interface Window {
    /** Added by `MainActivity` in the Android app only. */
    NymAndroid?: {
      clearHistory: () => void;
      openChat?: (phrase: string, address: string, paid: string, screen: string) => void;
      keepSession?: (json: string) => void;
      session?: () => string;
      dropSession?: () => void;
      autoLock?: () => number;
      setAutoLock?: (minutes: number) => void;
      takePayment?: () => string;
      chatReady?: () => boolean;
      lockChat?: () => void;
      forget?: () => void;
      copySecret?: (text: string) => void;
      readClipboard?: () => string;
      writeClipboard?: (text: string) => void;
      takeRoute?: () => string;
      watchCoins?: (address: string) => void;
      look?: () => string;
      setLook?: (json: string) => void;
    };
    /** Called by `MainActivity` when the chat sends the person to one of the wallet's tabs. */
    onNymRoute?: () => void;
  }
}

/** Drops the pages before this one from the Android back stack. Does nothing elsewhere. */
export const startFreshHistory = () => window.NymAndroid?.clearHistory();

export const canOpenChat = () => Boolean(window.NymAndroid?.openChat);

/** Whether the pass that `chat_access` left for the chat is still good. */
export const isChatReady = () => Boolean(window.NymAndroid?.chatReady?.());

/**
 * Opens the Rhenym chat with the phrase that `chat_phrase` computed for it. The chat checks the pass itself.
 * `address` is where others can send NYM, `paid` is the outcome of a transfer that the chat asked for,
 * `screen` is what to show in the chat first: its settings, as `settings:/page to return to`, or nothing special.
 */
export const openChat = (phrase: string, address: string, paid?: object, screen = '') =>
  window.NymAndroid?.openChat?.(phrase, address, paid ? JSON.stringify(paid) : '', screen);

export type SavedSession = { type: 'mnemonic' | 'password'; value: string };

/** The phone keeps this encrypted until the time chosen for the automatic lock runs out, see `Session.kt`. */
export const keepSession = (session: SavedSession) => window.NymAndroid?.keepSession?.(JSON.stringify(session));

export const readSession = (): SavedSession | undefined => {
  try {
    const saved = JSON.parse(window.NymAndroid?.session?.() || '{}');
    const known = saved.type === 'mnemonic' || saved.type === 'password';
    return known && typeof saved.value === 'string' && saved.value ? saved : undefined;
  } catch {
    return undefined;
  }
};

export const dropSession = () => window.NymAndroid?.dropSession?.();

/** Minutes out of sight, minimised or closed, after which the app asks to sign in again; 0 for never. */
export const canAutoLock = () => Boolean(window.NymAndroid?.autoLock);
export const getAutoLock = () => window.NymAndroid?.autoLock?.() ?? 0;
export const setAutoLock = (minutes: number) => window.NymAndroid?.setAutoLock?.(minutes);

/** Signing out closes the chat too. */
export const lockChat = () => window.NymAndroid?.lockChat?.();

/** Drops what the app keeps about a deleted profile outside the wallet file. */
export const forgetProfile = () => window.NymAndroid?.forget?.();

/** Returns true if the phone also erases the text from the clipboard by itself, a minute later. */
export const copySecret = async (text: string) => {
  if (window.NymAndroid?.copySecret) {
    window.NymAndroid.copySecret(text);
    return true;
  }
  await navigator.clipboard.writeText(text);
  return false;
};

/** The screen after signing in. */
export const homeRoute = () => (canOpenChat() ? '/chat' : '/balance');

const PENDING_ROUTE = 'rhenym-route';

/** Where the chat asked to go. Kept over the sign-in, which happens on another page. */
export const keepPendingRoute = () => {
  const route = window.NymAndroid?.takeRoute?.();
  try {
    if (route) window.sessionStorage.setItem(PENDING_ROUTE, route);
  } catch {
    // the person lands on the balance page instead
  }
};

export const takePendingRoute = (): string | undefined => {
  keepPendingRoute();
  try {
    const route = window.sessionStorage.getItem(PENDING_ROUTE);
    window.sessionStorage.removeItem(PENDING_ROUTE);
    return route ?? undefined;
  } catch {
    return undefined;
  }
};

/** The app watches this account on the mainnet and rings when NYM arrive. */
export const watchCoins = (address: string) => window.NymAndroid?.watchCoins?.(address);

/** NYM have arrived on the watched account, see `Coins.java`. */
export const COINS_EVENT = 'rhenym-coins';
