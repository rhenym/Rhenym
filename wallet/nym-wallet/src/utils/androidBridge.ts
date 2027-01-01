declare global {
  interface Window {
    /** Added by `MainActivity` in the Android app only. */
    NymAndroid?: {
      clearHistory: () => void;
      openChat?: (phrase: string, address: string, paid: string, screen: string) => void;
      keepSession?: (json: string) => void;
      session?: () => string;
      dropSession?: () => void;
      unlockSession?: () => boolean;
      gate?: () => number;
      setGate?: (on: boolean) => void;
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
      takeErased?: () => string;
      watchCoins?: (address: string) => void;
      look?: () => string;
      setLook?: (json: string) => void;
    };
    /** Called by `MainActivity` when the chat sends the person to one of the wallet's tabs. */
    onNymRoute?: () => void;
    /** Called by `MainActivity` when the fingerprint has let the kept session out. */
    onNymSession?: () => void;
  }
}

/** Drops the pages before this one from the Android back stack. Does nothing elsewhere. */
export const startFreshHistory = () => window.NymAndroid?.clearHistory();

export const canOpenChat = () => Boolean(window.NymAndroid?.openChat);

/** Whether the pass that `chat_access` left for the chat is still good. */
export const isChatReady = () => Boolean(window.NymAndroid?.chatReady?.());

/**
 * Opens the Rhenym chat with the phrase that `chat_phrase` computed for it. The chat checks the pass itself.
 * `address` is where others can send NYM, `paid` is a list with the outcomes of the transfers that the chat asked for,
 * `screen` is what to show in the chat first: its settings, as `settings:/page to return to`, or nothing special.
 */
export const openChat = (phrase: string, address: string, paid?: object, screen = '') =>
  window.NymAndroid?.openChat?.(phrase, address, paid ? JSON.stringify(paid) : '', screen);

export type SavedSession = { type: 'mnemonic' | 'password'; value: string };

/** The phone keeps this encrypted until the time chosen for the automatic lock runs out, see `Session.kt`. */
export const keepSession = (session: SavedSession) => window.NymAndroid?.keepSession?.(JSON.stringify(session));

const takeSession = (): SavedSession | undefined => {
  try {
    const saved = JSON.parse(window.NymAndroid?.session?.() || '{}');
    const known = saved.type === 'mnemonic' || saved.type === 'password';
    return known && typeof saved.value === 'string' && saved.value ? saved : undefined;
  } catch {
    return undefined;
  }
};

/** Hands over what was kept, at once or after the fingerprint if it is turned on. Never calls back if there is nothing. */
export const readSession = (onSession: (session: SavedSession) => void) => {
  const take = () => {
    const saved = takeSession();
    if (saved) onSession(saved);
    return Boolean(saved);
  };
  window.onNymSession = take;
  if (!take()) window.NymAndroid?.unlockSession?.();
};

export const dropSession = () => window.NymAndroid?.dropSession?.();

/** Minutes out of sight, minimised or closed, after which the app asks to sign in again; 0 for never. */
export const canAutoLock = () => Boolean(window.NymAndroid?.autoLock);
export const getAutoLock = () => window.NymAndroid?.autoLock?.() ?? 0;
export const setAutoLock = (minutes: number) => window.NymAndroid?.setAutoLock?.(minutes);

/** Whether the phone asks for the fingerprint or its screen lock on the way back to the wallet, see `Gate.kt`. */
export type GateState = 'on' | 'off' | 'no-screen-lock';
export const canGate = () => Boolean(window.NymAndroid?.gate);
export const getGate = (): GateState => {
  const state = window.NymAndroid?.gate?.();
  if (state === 1) return 'on';
  return state === -1 ? 'no-screen-lock' : 'off';
};
export const setGate = (on: boolean) => window.NymAndroid?.setGate?.(on);

/** The choice has been saved. Turning it off takes the fingerprint, so this may never come. */
export const GATE_EVENT = 'rhenym-gate';

/** Signing out closes the chat too. */
export const lockChat = () => window.NymAndroid?.lockChat?.();

/** Drops what the app keeps about a deleted profile outside the wallet file. */
export const forgetProfile = () => window.NymAndroid?.forget?.();

export type ErasedReport = {
  /** Chat databases that are still on the phone */
  left: number;
  /** Directory servers that did not confirm that the chat name is hidden */
  listed: number;
};

/**
 * What the chat says about erasing its part of the profile, once. Nothing if it has not done so: the request to
 * delete the wallet's part may also come from another app. Without the chat there is nothing to wait for.
 */
export const takeErased = (): ErasedReport | undefined => {
  if (!canOpenChat()) return { left: 0, listed: 0 };
  try {
    const { left, listed } = JSON.parse(window.NymAndroid?.takeErased?.() || '');
    return { left: Number(left) || 0, listed: Number(listed) || 0 };
  } catch {
    return undefined;
  }
};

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
